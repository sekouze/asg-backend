// routes/codePromo.js

import {
  createCodePromoController, getCodePromosController, getCodePromoController,
  updateCodePromoController, deleteCodePromoController, validateCodePromoController
} from "../controllers/codePromo.controller.js";

import { authorize } from "../utils/authorize.js";

export default async function (fastify) {
  fastify.post("/",          { preHandler: [fastify.authenticate, authorize("ADMIN")] }, createCodePromoController);
  fastify.get("/",           { preHandler: [fastify.authenticate] },                               getCodePromosController);
  fastify.get("/:id",        { preHandler: [fastify.authenticate] },                               getCodePromoController);
  fastify.put("/:id",        { preHandler: [fastify.authenticate, authorize("ADMIN")] }, updateCodePromoController);
  fastify.delete("/:id",     { preHandler: [fastify.authenticate, authorize("ADMIN")] }, deleteCodePromoController);
  fastify.post("/validate",  { preHandler: [fastify.authenticate] },                               validateCodePromoController);
}