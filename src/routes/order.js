// routes/order.js

import {
  createOrderController, getOrdersController, getOrderController,updateOrderController,
  updateOrderStatusController, cancelOrderController, deleteOrderController
} from "../controllers/order.controller.js";



export default async function (fastify) {
  fastify.post("/",           { preHandler: [fastify.authenticate] }, createOrderController);
  fastify.get("/",            { preHandler: [fastify.authenticate] }, getOrdersController);
  fastify.get("/:id",         { preHandler: [fastify.authenticate] }, getOrderController);
  fastify.put("/:id/status",{ preHandler: [fastify.authenticate] }, updateOrderStatusController);
  fastify.put("/:id",{ preHandler: [fastify.authenticate] }, updateOrderController);
  fastify.put("/:id/cancel",{ preHandler: [fastify.authenticate] }, cancelOrderController);
  fastify.delete("/:id",      { preHandler: [fastify.authenticate] }, deleteOrderController);
}