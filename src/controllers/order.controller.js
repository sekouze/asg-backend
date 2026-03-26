// controllers/order.controller.js

import {
  createOrder, getOrders, getOrder,updateOrder,
  updateOrderStatus, cancelOrder, deleteOrder
} from "../services/order.service.js";

export async function createOrderController(req, reply) {
  const order = await createOrder(req.server.prisma, req.body,req.user);
  reply.code(201).send(order);
}

export async function getOrdersController(req, reply) {
  const orders = await getOrders(req.server.prisma, req.query);
  reply.send(orders);
}

export async function getOrderController(req, reply) {
  const order = await getOrder(req.server.prisma, req.params.id);
  reply.send(order);
}

export async function updateOrderController(req, reply) {
  const order = await updateOrder(req.server.prisma, req.params.id, req.body);
  reply.send(order);
}

export async function updateOrderStatusController(req, reply) {
  const order = await updateOrderStatus(req.server.prisma, req.params.id, req.body.status);
  reply.send(order);
}

export async function cancelOrderController(req, reply) {
  const order = await cancelOrder(req.server.prisma, req.params.id);
  reply.send(order);
}

export async function deleteOrderController(req, reply) {
  await deleteOrder(req.server.prisma, req.params.id);
  reply.code(204).send();
}