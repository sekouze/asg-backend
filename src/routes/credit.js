// routes/credit.js

import {
  createCreditController, getCreditsController, getCreditController,
  updateCreditStatusController, repayCreditController, deleteCreditController
} from "../controllers/credit.controller.js";

export default async function (fastify) {
  fastify.post("/",             { preHandler: [fastify.authenticate] }, createCreditController);
  fastify.get("/",              { preHandler: [fastify.authenticate] }, getCreditsController);
  fastify.get("/:id",           { preHandler: [fastify.authenticate] }, getCreditController);
  fastify.put("/:id/status",  { preHandler: [fastify.authenticate] }, updateCreditStatusController);
  fastify.patch("/:id/repay",   { preHandler: [fastify.authenticate] }, repayCreditController);
  fastify.delete("/:id",        { preHandler: [fastify.authenticate] }, deleteCreditController);
}