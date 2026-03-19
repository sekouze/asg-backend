// plugins/cron.js
import fp        from "fastify-plugin";
import cron      from "node-cron";
import { cancelExpiredPendingOrders } from "../jobs/cancelPendingOrders.job.js";

export default fp(async function (fastify) {

  // Toutes les heures
  cron.schedule("*/15 * * * *", async () => {
    await cancelExpiredPendingOrders(fastify.prisma);
  });

  console.log("[CRON] cancelExpiredPendingOrders scheduled — 15 minutes");
});