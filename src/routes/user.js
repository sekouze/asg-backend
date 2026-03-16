// routes/user.js
import { authorize } from "../utils/authorize.js";

import {
  createUserController, getUsersController, getUserController,
  updateUserController, updatePasswordController, deleteUserController
} from "../controllers/user.controller.js";

export default async function (fastify) {
  // ADMIN seulement
  fastify.post("/",    { preHandler: [fastify.authenticate, authorize("ADMIN")] }, createUserController);
  fastify.get("/",     { preHandler: [fastify.authenticate, authorize("ADMIN")] }, getUsersController);
  fastify.delete("/:id",{ preHandler: [fastify.authenticate, authorize("ADMIN")] }, deleteUserController);
  fastify.put("/:id",          { preHandler: [fastify.authenticate, authorize("ADMIN")] }, updateUserController);

  // ADMIN ou le user lui-même
  fastify.get("/:id",          { preHandler: [fastify.authenticate, authorize("ADMIN")] }, getUserController);
  fastify.patch("/:id/password",{ preHandler: [fastify.authenticate, authorize("ADMIN")] }, updatePasswordController);
}