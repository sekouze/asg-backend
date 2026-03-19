// routes/payment.js

import {
  createPaymentController, getPaymentsController,djomyCallbackController,
  getPaymentController, deletePaymentController,getPaymentLinkController
} from "../controllers/payment.controller.js";

export default async function (fastify) {
  fastify.post("/",    { preHandler: [fastify.authenticate] }, createPaymentController);
  fastify.post("/generatePaymentLink",    { preHandler: [fastify.authenticate] }, getPaymentLinkController);
  fastify.post("/djomyCallback", djomyCallbackController);
  fastify.get("/",     { preHandler: [fastify.authenticate] }, getPaymentsController);
  fastify.get("/:id",  { preHandler: [fastify.authenticate] }, getPaymentController);
  fastify.delete("/:id",{ preHandler: [fastify.authenticate] }, deletePaymentController);
}