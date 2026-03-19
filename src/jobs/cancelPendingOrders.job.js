// jobs/cancelPendingOrders.job.js

export async function cancelExpiredPendingOrders(prisma) {
  console.log(`[JOB] cancelExpiredPendingOrders — started at ${new Date().toISOString()}`);

  try {
    const cutoff = new Date();
    cutoff.setHours(cutoff.getHours() - 24);

    // 1. Trouver toutes les commandes PENDING de plus de 24h
    const expiredOrders = await prisma.order.findMany({
      where: {
        status:    "PENDING",
        createdAt: { lt: cutoff }
      },
      include: {
        items:    true,
        payments: { where: { type: "SYSTEM" } },
        credit:   true
      }
    });

    if (expiredOrders.length === 0) {
      console.log("[JOB] No expired pending orders found.");
      return { cancelled: 0 };
    }

    console.log(`[JOB] Found ${expiredOrders.length} expired pending order(s) to cancel.`);

    let cancelledCount = 0;
    const errors       = [];

    for (const order of expiredOrders) {
      try {
        await prisma.$transaction(async (tx) => {

          // 2. Restaurer le stock de chaque produit
          for (const item of order.items) {
            await tx.product.update({
              where: { id: item.productId },
              data:  { stock: { increment: item.quantity } }
            });
          }

          // 3. Supprimer les paiements SYSTEM en attente liés
          if (order.payments.length > 0) {
            await tx.payment.deleteMany({
              where: {
                orderId: order.id,
                type:    "SYSTEM"
              }
            });
          }

          // 4. Annuler les crédits ACTIVE liés
          if (order.credit.length > 0) {
            await tx.credit.updateMany({
              where: {
                orderId: order.id,
                status:  "ACTIVE"
              },
              data: { status: "CANCELED" }
            });
          }

          // 5. Passer la commande à CANCELLED
          await tx.order.update({
            where: { id: order.id },
            data:  { status: "CANCELLED" }
          });
        });

        cancelledCount++;
        console.log(`[JOB] ✅ Order ${order.id.slice(0, 8).toUpperCase()} cancelled.`);

      } catch (err) {
        errors.push({ orderId: order.id, error: err.message });
        console.error(`[JOB] ❌ Failed to cancel order ${order.id}: ${err.message}`);
      }
    }

    console.log(`[JOB] Done — ${cancelledCount}/${expiredOrders.length} cancelled.`);

    return {
      cancelled: cancelledCount,
      total:     expiredOrders.length,
      errors:    errors.length > 0 ? errors : undefined
    };

  } catch (err) {
    console.error(`[JOB] Fatal error: ${err.message}`);
    throw err;
  }
}