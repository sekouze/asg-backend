// routes/payment.js

import {
  createPaymentController, getPaymentsController,
  getPaymentController, deletePaymentController
} from "../controllers/payment.controller.js";

export default async function (fastify) {
  fastify.post("/",    { preHandler: [fastify.authenticate] }, createPaymentController);
  fastify.get("/",     { preHandler: [fastify.authenticate] }, getPaymentsController);
  fastify.get("/:id",  { preHandler: [fastify.authenticate] }, getPaymentController);
  fastify.delete("/:id",{ preHandler: [fastify.authenticate] }, deletePaymentController);
}