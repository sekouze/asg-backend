// controllers/payment.controller.js

import {
  createPayment, getPayments, getPayment, deletePayment, generatePaymentLink
} from "../services/payment.service.js";

export async function createPaymentController(req, reply) {
  const payment = await createPayment(req.server.prisma, req.body);
  reply.code(201).send(payment);
}

export async function getPaymentsController(req, reply) {
  const result = await getPayments(req.server.prisma, req.query);
  reply.send(result);
}

export async function getPaymentController(req, reply) {
  const payment = await getPayment(req.server.prisma, parseInt(req.params.id));
  reply.send(payment);
}

export async function deletePaymentController(req, reply) {
  const result = await deletePayment(req.server.prisma, parseInt(req.params.id));
  reply.send(result);
}


export async function getPaymentLinkController(req, reply) {
  const result = await generatePaymentLink(
    req.server.prisma,
    req.body.orderId
  );
  reply.send(result);
}