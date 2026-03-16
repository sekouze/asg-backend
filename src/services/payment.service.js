// services/payment.service.js

import { notifyPaymentReceived } from "../utils/email.notification.js";

// Helper : calcule le total déjà payé sur une commande
function getTotalPaid(payments) {
  return payments.reduce((sum, p) => sum + p.amount, 0);
}


export async function createPayment(prisma, data) {
  // console.log(data)
  return prisma.$transaction(async (tx) => {

    // 1. Vérifier que la commande existe
    const order = await tx.order.findUnique({
      where: { id: data.orderId },
      include: { payments: true }
    });

    if (!order) {
      const error = new Error("Order not found");
      error.statusCode = 404;
      throw error;
    }

    // 2. Bloquer si commande annulée
    if (order.status === "CANCELLED") {
      const error = new Error("Cannot add payment to a cancelled order");
      error.statusCode = 400;
      throw error;
    }

    // 3. Bloquer si commande déjà entièrement payée
    if (order.status === "PAID") {
      const error = new Error("This order is already fully paid");
      error.statusCode = 400;
      throw error;
    }

    const paymentAmount = parseFloat(data.amount);

    if (paymentAmount <= 0) {
      const error = new Error("Payment amount must be greater than 0");
      error.statusCode = 400;
      throw error;
    }

    // 4. Vérifier que le montant ne dépasse pas le restant dû
    const alreadyPaid = getTotalPaid(order.payments);
    const remaining   = parseFloat((order.total - alreadyPaid).toFixed(2));

    if (paymentAmount > remaining) {
      const error = new Error(
        `Payment amount (${paymentAmount}) exceeds remaining balance (${remaining})`
      );
      error.statusCode = 400;
      throw error;
    }

    // 5. Vérifier unicité du txnId si fourni
    if (data.txnId) {
      const duplicate = await tx.payment.findUnique({
        where: { txnId: data.txnId }
      });
      if (duplicate) {
        const error = new Error(`Transaction ID already exists: ${data.txnId}`);
        error.statusCode = 409;
        throw error;
      }
    }

    // 6. Créer le paiement
    const payment = await tx.payment.create({
      data: {
        orderId:   data.orderId,
        amount:    paymentAmount,
        method:    data.method,
        reference: data.reference ?? null,
        txnId:     data.txnId     ?? null,
        type:      data.type      ?? "CASH",
        createdAt: data.createdAt ? new Date(data.createdAt) : new Date()
      },
      include: {
        order: {
          include: {
            client: true,
          }
        }
      }
    });

    // 7. Mettre à jour le statut de la commande si totalement réglée
    const newTotalPaid = alreadyPaid + paymentAmount;
    const isFullyPaid  = parseFloat(newTotalPaid.toFixed(2)) >= order.total;

    if (isFullyPaid) {
      await tx.order.update({
        where: { id: order.id },
        data:  { status: "PAID" }
      });
    }

    

    notifyPaymentReceived(payment,payment.order);

    return {
      ...payment,
      balance: {
        orderTotal:  order.total,
        totalPaid:   parseFloat(newTotalPaid.toFixed(2)),
        remaining:   parseFloat((order.total - newTotalPaid).toFixed(2)),
        fullyPaid:   isFullyPaid
      }
    };
  });
}


export async function getPayments(prisma, filters = {}) {
  const where = {};

  if (filters.orderId)  where.orderId = parseInt(filters.orderId);
  if (filters.method)   where.method  = filters.method;
  if (filters.type)     where.type    = filters.type;

  // Filtre par période
  if (filters.from || filters.to) {
    where.createdAt = {};
    if (filters.from) where.createdAt.gte = new Date(filters.from);
    if (filters.to)   where.createdAt.lte = new Date(filters.to);
  }

  const payments = await prisma.payment.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      order: {
        include: {
          client: true,
          items: {
            include: { product: true }
          }
        }
      }
    }
  });

  const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);

  return { payments, totalAmount };
}


export async function getPayment(prisma, paymentId) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      order: {
        include: {
          client:   true,
          payments: true,
          items: {
            include: { product: { include: { images: true } } }
          }
        }
      }
    }
  });

  if (!payment) {
    const error = new Error("Payment not found");
    error.statusCode = 404;
    throw error;
  }

  const totalPaid = getTotalPaid(payment.order.payments);

  return {
    ...payment,
    balance: {
      orderTotal: payment.order.total,
      totalPaid:  parseFloat(totalPaid.toFixed(2)),
      remaining:  parseFloat((payment.order.total - totalPaid).toFixed(2)),
      fullyPaid:  parseFloat(totalPaid.toFixed(2)) >= payment.order.total
    }
  };
}


export async function deletePayment(prisma, paymentId) {
  return prisma.$transaction(async (tx) => {

    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: {
        order: {
          include: { payments: true }
        }
      }
    });

    if (!payment) {
      const error = new Error("Payment not found");
      error.statusCode = 404;
      throw error;
    }

    // Bloquer la suppression d'un paiement SYSTEM (généré automatiquement)
    if (payment.type === "SYSTEM") {
      const error = new Error("Cannot delete a system-generated payment");
      error.statusCode = 403;
      throw error;
    }

    // Supprimer le paiement
    await tx.payment.delete({ where: { id: paymentId } });

    // Recalculer le total payé après suppression
    const remainingPayments = payment.order.payments.filter(p => p.id !== paymentId);
    const newTotalPaid       = getTotalPaid(remainingPayments);
    const wasFullyPaid       = payment.order.status === "PAID";

    // Si la commande était PAID, la repasser à PENDING
    if (wasFullyPaid) {
      await tx.order.update({
        where: { id: payment.orderId },
        data:  { status: "PENDING" }
      });
    }

    return {
      deleted: true,
      paymentId,
      balance: {
        orderTotal:    payment.order.total,
        totalPaid:     parseFloat(newTotalPaid.toFixed(2)),
        remaining:     parseFloat((payment.order.total - newTotalPaid).toFixed(2)),
        orderReverted: wasFullyPaid
      }
    };
  });
}




const DJOMY_API_URL = process.env.DJOMY_API_URL;
const DJOMY_API_KEY = process.env.DJOMY_API_KEY;

async function getDjomyToken() {
  const res = await fetch(`${DJOMY_API_URL}/auth`, {
    method: "POST",
    headers: { "X-API-KEY": DJOMY_API_KEY }
  });

  const json = await res.json();

  if (!json.success) {
    const error = new Error("Djomy authentication failed");
    error.statusCode = 502;
    throw error;
  }

  return json.data.accessToken;
}


export async function getPaymentLink(prisma, data) {
  

  

  // 1. Obtenir le token Djomy
  const accessToken = await getDjomyToken();

  // 2. Calculer le montant restant à payer
  const totalPaid = payment.order.payments.reduce((sum, p) => sum + p.amount, 0);
  const remaining = parseFloat((payment.order.total - totalPaid).toFixed(2));

  // Expiration : 10 minutes à partir de maintenant
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  // 4. Générer le lien de paiement
  const res = await fetch(`${DJOMY_API_URL}/links`, {
    method: "POST",
    headers: {
      "X-API-KEY":     DJOMY_API_KEY,
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type":  "application/json"
    },
    body: JSON.stringify({
      amountToPay:       data.amount    ?? remaining,
      linkName:          data.linkName  ?? `Payment - Order #${payment.orderId}`,
      phoneNumber:       data.phoneNumber,
      description:       data.description ?? `Paiement commande #${payment.orderId}`,
      countryCode:       data.countryCode  ?? "GN",
      usageType:         "UNIQUE",
      expiresAt:         expiresAt,
      merchantReference: payment.txnId ?? `CMD-${payment.orderId}`,
      usageLimit:        1,
      returnUrl:         data.returnUrl,
      cancelUrl:         data.cancelUrl,
      metaDatas: [
        {
          customerName: payment.order.client.name,
          orderId:      payment.orderId,
          paymentId:    payment.id
        }
      ]
    })
  });

  const json = await res.json();

  if (!json.success) {
    const error = new Error(`Djomy error: ${json.message}`);
    error.statusCode = 502;
    throw error;
  }

  return {
    paymentId:      payment.id,
    orderId:        payment.orderId,
    amountToPay:    json.data.amountToPay,
    remaining,
    paymentPageUrl: json.data.paymentPageUrl,
    reference:      json.data.reference,
    expiresAt:      json.data.expiresAt,
    status:         json.data.status
  };
}