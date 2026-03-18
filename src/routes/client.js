// routes/client.js

import {
  createClientController, getClientsController, getClientController,
  updateClientController, deleteClientController,loginClientController,
  updateClientInfosController
} from "../controllers/client.controller.js";

import { authorize } from "../utils/authorize.js";



export default async function (fastify) {
  fastify.post("/register", createClientController); // Public route for client registration
  fastify.post("/login", loginClientController);


  fastify.get("/me", { preHandler: [fastify.authenticate] }, async (req, reply) => {
    const me=await req.server.prisma.client.findUnique({
    where: { id: req.user.id },
    include:{
      orders:true
    }
  });

    reply.send({...me}); // Get current client info
  });
  fastify.put("/updateClientInfos",  { preHandler: [fastify.authenticate] }, updateClientInfosController);
  
  fastify.post("/",    { preHandler: [fastify.authenticate, authorize("ADMIN")] }, createClientController);
  fastify.get("/",     { preHandler: [fastify.authenticate, authorize("ADMIN")] }, getClientsController);
  fastify.get("/:id",  { preHandler: [fastify.authenticate, authorize("ADMIN")] }, getClientController);
  fastify.put("/:id",  { preHandler: [fastify.authenticate, authorize("ADMIN")] }, updateClientController);
  fastify.delete("/:id",{ preHandler: [fastify.authenticate, authorize("ADMIN")] }, deleteClientController);
}