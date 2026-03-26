// services/credit.service.js

import { notifyCreditCreated } from "../utils/email.notification.js";
import {smsCreditCreated,smsCreditExpiringSoon} from '../utils/sms.notification.js'

// Helper : marque les crédits expirés automatiquement
async function expireOverdueCredits(prisma) {
  await prisma.credit.updateMany({
    where: {
      status: "ACTIVE",
      limitedDate: { lt: new Date() }
    },
    data: { status: "EXPIRED" }
  });
}


export async function createCredit(prisma, data,user) {
  return prisma.$transaction(async (tx) => {

    // 1. Vérifier que le client existe
    const client = await tx.client.findUnique({
      where: { id: data.clientId },
      include: {
        credits: {
          where: { status: "ACTIVE" }
        }
      }
    });

    if (!client) {
      const error = new Error("Client not found");
      error.statusCode = 404;
      throw error;
    }

    // 2. Vérifier que la commande existe et appartient au client
    const order = await tx.order.findUnique({
      where: { id: data.orderId }
    });

    if (!order) {
      const error = new Error("Order not found");
      error.statusCode = 404;
      throw error;
    }

    if (order.clientId !== data.clientId) {
      const error = new Error("Order does not belong to this client");
      error.statusCode = 400;
      throw error;
    }

    // 3. Vérifier que la commande est bien marquée isCredit
    if (!order.isCredit) {
      const error = new Error("This order is not marked as a credit order");
      error.statusCode = 400;
      throw error;
    }

    // 4. Vérifier le creditLimit du client
    const totalActiveCredit = client.credits.reduce((sum, c) => sum + c.amount, 0);
    const newAmount = parseFloat(data.amount);

    if (client.creditLimit > 0 && totalActiveCredit + newAmount > client.creditLimit) {
      const error = new Error(
        `Credit limit exceeded. Available: ${client.creditLimit - totalActiveCredit}, Requested: ${newAmount}`
      );
      error.statusCode = 400;
      throw error;
    }

    // 5. Vérifier que la limitedDate est dans le futur
    const limitedDate = new Date(data.limitedDate);
    if (limitedDate <= new Date()) {
      const error = new Error("limitedDate must be a future date");
      error.statusCode = 400;
      throw error;
    }

    // 6. Créer le crédit
    const newCredit = await tx.credit.create({
      data: {
        clientId:    data.clientId,
        orderId:     data.orderId,
        amount:      newAmount,
        limitedDate,
        status:      "ACTIVE",
        userId: (user.role === "ADMIN" || user.role === "STAFF") ? user.id : null
      },
      include: {
        client: true,
        orders: true
      }
    });

    notifyCreditCreated(newCredit);
    smsCreditCreated(newCredit);
    return newCredit;
  });

}


export async function getCredits(prisma, filters = {}) {
  // Expirer automatiquement les crédits en retard
  await expireOverdueCredits(prisma);

  const where = {};

  if (filters.status)   where.status   = filters.status;
  if (filters.clientId) where.clientId = filters.clientId;
  if (filters.orderId)  where.orderId  = filters.orderId;

  // Filtre crédits expirés bientôt (ex: ?expiringSoon=true → dans les 7 prochains jours)
  if (filters.expiringSoon === "true") {
    const in7days = new Date();
    in7days.setDate(in7days.getDate() + 7);
    where.status      = "ACTIVE";
    where.limitedDate = { lte: in7days, gte: new Date() };
  }

  const credits = await prisma.credit.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      client: true,
      orders: {
        include: {
          items: {
            include: { product: true }
          }
        }
      },
      author:{ select: { id: true, name: true, email: true } }
    }
  });

  // Calculer le montant total des crédits actifs par client si filtré
  const totalAmount = credits.reduce((sum, c) => sum + c.amount, 0);

  return { credits, totalAmount };
}


export async function getCredit(prisma, creditId) {
  // Expirer automatiquement si besoin
  await expireOverdueCredits(prisma);

  const credit = await prisma.credit.findUnique({
    where: { id: creditId },
    include: {
      client: {
        include: {
          credits: {
            where: { status: "ACTIVE" },
            select: { id: true, amount: true, limitedDate: true }
          }
        }
      },
      orders: {
        include: {
          items: {
            include: { product: { include: { images: true } } }
          },
          payments: true
        }
      },
      author:{ select: { id: true, name: true, email: true } }
    }
  });

  if (!credit) {
    const error = new Error("Credit not found");
    error.statusCode = 404;
    throw error;
  }

  // Stats utiles
  const totalActiveDebt = credit.client.credits.reduce((sum, c) => sum + c.amount, 0);
  const availableCredit = credit.client.creditLimit - totalActiveDebt;
  const isOverdue       = credit.limitedDate < new Date() && credit.status === "ACTIVE";

  return {
    ...credit,
    stats: {
      totalActiveDebt,
      availableCredit: Math.max(availableCredit, 0),
      isOverdue
    }
  };
}


export async function updateCreditStatus(prisma, creditId, status) {
  const validStatuses = ["ACTIVE", "PAID", "EXPIRED", "CANCELED"];

  if (!validStatuses.includes(status)) {
    const error = new Error(`Invalid status. Must be one of: ${validStatuses.join(", ")}`);
    error.statusCode = 400;
    throw error;
  }

  const credit = await prisma.credit.findUnique({ where: { id: creditId } });

  if (!credit) {
    const error = new Error("Credit not found");
    error.statusCode = 404;
    throw error;
  }

  // Empêcher la réactivation d'un crédit annulé ou payé
  if (["PAID", "CANCELED"].includes(credit.status) && status === "ACTIVE") {
    const error = new Error(`Cannot reactivate a ${credit.status.toLowerCase()} credit`);
    error.statusCode = 400;
    throw error;
  }

  return prisma.credit.update({
    where: { id: creditId },
    data: { status },
    include: { client: true, orders: true }
  });
}


export async function repayCredit(prisma, creditId, data) {
  return prisma.$transaction(async (tx) => {

    // Expirer si besoin avant tout
    await expireOverdueCredits(tx);

    const credit = await tx.credit.findUnique({
      where: { id: creditId },
      include: { orders: true }
    });

    if (!credit) {
      const error = new Error("Credit not found");
      error.statusCode = 404;
      throw error;
    }

    if (credit.status !== "ACTIVE") {
      const error = new Error(`Cannot repay a credit with status: ${credit.status}`);
      error.statusCode = 400;
      throw error;
    }

    const repayAmount = parseFloat(data.amount);

    if (repayAmount <= 0) {
      const error = new Error("Repayment amount must be greater than 0");
      error.statusCode = 400;
      throw error;
    }

    if (repayAmount > credit.amount) {
      const error = new Error(
        `Repayment amount (${repayAmount}) exceeds remaining credit (${credit.amount})`
      );
      error.statusCode = 400;
      throw error;
    }

    // Enregistrer le paiement sur la commande liée
    await tx.payment.create({
      data: {
        orderId:   credit.orderId,
        amount:    repayAmount,
        method:    data.method ?? "CASH",
        reference: data.reference ?? null
      }
    });

    const remaining = parseFloat((credit.amount - repayAmount).toFixed(2));
    const isFullyPaid = remaining === 0;

    // Mettre à jour le crédit (montant restant ou statut PAID)
    const updated = await tx.credit.update({
      where: { id: creditId },
      data: {
        amount: remaining,
        status: isFullyPaid ? "PAID" : "ACTIVE"
      },
      include: {
        client: true,
        orders: {
          include: { payments: true }
        }
      }
    });

    return {
      ...updated,
      repayment: {
        paid:      repayAmount,
        remaining,
        fullyPaid: isFullyPaid
      }
    };
  });
}


export async function deleteCredit(prisma, creditId) {
  const credit = await prisma.credit.findUnique({ where: { id: creditId } });

  if (!credit) {
    const error = new Error("Credit not found");
    error.statusCode = 404;
    throw error;
  }

  if (credit.status === "ACTIVE") {
    const error = new Error("Cannot delete an active credit. Cancel it first.");
    error.statusCode = 400;
    throw error;
  }

  return prisma.credit.delete({ where: { id: creditId } });
}