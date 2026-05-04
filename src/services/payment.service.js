// services/payment.service.js

import { notifyOrderCreated, notifyPaymentReceived } from "../utils/email.notification.js";
import { smsOrderCreated } from "../utils/sms.notification.js";



// ─── Helper : vérifier expiration ───────────────────────────────────────────

function checkExpired(codePromo) {
  if (new Date(codePromo.expiresAt) < new Date()) {
    const error = new Error("This promo code has expired");
    error.statusCode = 400;
    throw error;
  }
}

// Helper : calcule le total déjà payé sur une commande
function getTotalPaid(payments) {
  return payments.reduce((sum, p) => sum + p.amount, 0);
}


export async function createPayment(prisma, data,user) {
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
        createdAt: data.createdAt ? new Date(data.createdAt) : new Date(),
        userId: (user.role === "ADMIN" || user.role === "STAFF") ? user.id : null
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
      },
      author:{ select: { id: true, name: true, email: true } }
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
        },
      },
      author:{ select: { id: true, name: true, email: true } }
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







// ─── Helper : générer le token Djomy ────────────────────────────────────────

async function getDjomyToken() {
  const response = await fetch(`${process.env.DJOMY_API_URL}/v1/auth`, {
    method:  "POST",
    headers: { "X-API-KEY": process.env.DJOMY_API_KEY }
  });

  if (!response.ok) {
    const error = new Error("Failed to authenticate with Djomy");
    console.error("Djomy auth error:", await response.text());
    error.statusCode = 502;
    throw error;
  }

  const data = await response.json();

  // Le token est dans data.access_token (à adapter selon la vraie réponse de l'API)
  if (!data.data.accessToken) {
    const error = new Error("Djomy token not found in response");
    error.statusCode = 502;
    throw error;
  }


  return data.data.accessToken;
}

// ─── Générer le lien de paiement Djomy ──────────────────────────────────────

export async function generatePaymentLink(prisma, orderId,promoCode=null) {

  // console.log(orderId)
  // 1. Récupérer la commande avec le client
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      client:   true,
      payments: true,
      items: {
        include: { product: true }
      }
    }
  });

  // console.log(order);

  if (!order) {
    const error = new Error("Order not found");
    error.statusCode = 404;
    throw error;
  }

  if (order.status === "CANCELLED") {
    const error = new Error("Cannot generate a payment link for a cancelled order");
    error.statusCode = 400;
    throw error;
  }

  if (order.status === "PAID") {
    const error = new Error("This order is already fully paid");
    error.statusCode = 400;
    throw error;
  }

  // 2. Calculer le montant restant à payer
  const alreadyPaid = order.payments.reduce((sum, p) => sum + p.amount, 0);
  let remaining   = parseFloat((order.total - alreadyPaid).toFixed(2));

  if (remaining <= 0) {
    const error = new Error("No remaining balance for this order");
    error.statusCode = 400;
    throw error;
  }

  // 3. Obtenir le token Djomy
  const token = await getDjomyToken();


  // 4. Définir la date d'expiration du lien (24h par défaut)
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + 24);

  // 5. Enregistrer le paiement SYSTEM en attente dans la base
  const payment=await prisma.payment.create({
    data: {
      orderId:   order.id,
      amount:    remaining,
      method:    "DJOMY",
      status: "INITIATED",
      type:      "SYSTEM"
    }
  });

  // 6. Appliquer le code promo si fourni
  if(promoCode){
    const promo = await prisma.codePromo.findFirst({
      where: { code: promoCode }
    });


    
    if (promo) {
      checkExpired(promo);
      // Appliquer la réduction
      const discount = (promo.discount / 100) * remaining;
      remaining -= discount;
      
      // console.log('promo trouvé:', discount);
      await prisma.payment.update({
        where: { id: payment.id },
        data: { amount: remaining }
      });
    }

  }


  // 7. Générer le lien de paiement
  const response = await fetch(`${process.env.DJOMY_API_URL}/v1/links`, {
    method: "POST",
    headers: {
      "X-API-KEY":    process.env.DJOMY_API_KEY,
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      amountToPay:       remaining,
      linkName:          `Commande #${order.id.slice(0, 8).toUpperCase()}`,
      phoneNumber:       order.client.phone ?? "",
      description:       `Paiement commande #${order.id.slice(0, 8).toUpperCase()} — ${order.client.name}`,
      countryCode:       "GN",
      usageType:         "UNIQUE",
      expiresAt:         expiresAt.toISOString(),
      merchantReference: `${payment.id}`,
      usageLimit:        1,
      returnUrl:         process.env.DJOMY_RETURN_URL,
      cancelUrl:         process.env.DJOMY_CANCEL_URL,
      metaDatas: [
        {
          customerName:  order.client.name
        }
      ]
    })
  });

  if (!response.ok) {
    const err = await response.text();
    const error = new Error(`Djomy link generation failed: ${err}`);
    error.statusCode = 502;
    throw error;
  }

  const result = await response.json();



  return {
    orderId:     order.id,
    paymentId: payment.id,
    amountToPay: remaining,
    expiresAt:   result.data.expiresAt,
    linkUrl:     result.data.paymentPageUrl,
    reference:   result.reference,
    client: {
      name:  order.client.name,
      phone: order.client.phone,
      email: order.client.email
    }
  };
}



export async function handleDjomyCallback(prisma, body) {
  const { eventType, eventId, data, paymentLinkReference } = body;

  const {
    transactionId,
    status,
    paidAmount,
    receivedAmount,
    fees,
    paymentMethod,
    payerIdentifier,
    merchantPaymentReference,
    currency
  } = data;

  console.log('1-ici')
  if(status=='PENDING') 
    return {
      ignored: true,
      reason:  `Payment is pending`
    };



  if(status=="SUCCESS"){
     const payment = await prisma.payment.update({
      where: {
        id:merchantPaymentReference
      },
      data: {
        status: "SUCCESS",
        reference:paymentLinkReference,
        method:paymentMethod,
        txnId:transactionId
      }
    });


    

    // modifier le statut de la commande associée à PAID
    const updatedOrder = await prisma.order.update({
      where: { id: payment.orderId },
      data: { status: "PAID" },
      include: {
        client:   true,
      }
    });

    await notifyOrderCreated(updatedOrder);
    await smsOrderCreated(updatedOrder);

  }
  else if(status!="PENDING") {
    await prisma.payment.update({
    where: {
        id:merchantPaymentReference
      },
      data: {
        status: "FAILED",
        reference:paymentLinkReference,
        method:paymentMethod,
        txnId:transactionId
      }
    });
  }
 console.log('2-ici')
  return {
    status,
    paymentMethod,
    msg:'Payment successful updated'
  };
}
