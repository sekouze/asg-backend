// routes/client.js

import {
  createClientController, getClientsController, getClientController,
  updateClientController, deleteClientController,loginClientController
} from "../controllers/client.controller.js";

import { authorize } from "../utils/authorize.js";



export default async function (fastify) {
  fastify.post("/register", createClientController); // Public route for client registration
  fastify.post("/login", loginClientController);
  fastify.get("/me", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    reply.send(req.user); // Get current client info
  });
  fastify.post("/",    { preHandler: [fastify.authenticate, authorize("ADMIN")] }, createClientController);
  fastify.get("/",     { preHandler: [fastify.authenticate, authorize("ADMIN")] }, getClientsController);
  fastify.get("/:id",  { preHandler: [fastify.authenticate, authorize("ADMIN")] }, getClientController);
  fastify.put("/:id",  { preHandler: [fastify.authenticate, authorize("ADMIN")] }, updateClientController);
  fastify.delete("/:id",{ preHandler: [fastify.authenticate, authorize("ADMIN")] }, deleteClientController);
}