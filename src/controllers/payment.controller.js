// controllers/payment.controller.js

import {
  createPayment, getPayments, getPayment, deletePayment, generatePaymentLink,handleDjomyCallback
} from "../services/payment.service.js";

export async function createPaymentController(req, reply) {
  const payment = await createPayment(req.server.prisma, req.body,req.user);
  reply.code(201).send(payment);
}

export async function getPaymentsController(req, reply) {
  const result = await getPayments(req.server.prisma, req.query);
  reply.send(result);
}

export async function getPaymentController(req, reply) {
  const payment = await getPayment(req.server.prisma, req.params.id);
  reply.send(payment);
}

export async function deletePaymentController(req, reply) {
  const result = await deletePayment(req.server.prisma, req.params.id);
  reply.send(result);
}


export async function getPaymentLinkController(req, reply) {
  const result = await generatePaymentLink(
    req.server.prisma,
    req.body.orderId,
    req.body.promoCode
  );
  reply.send(result);
}

export async function djomyCallbackController(req, reply) {
  // Le body peut arriver comme un tableau ou un objet direct
  const payload = Array.isArray(req.body) ? req.body[0] : req.body;
  const body    = payload.body ?? payload;

  const result = await handleDjomyCallback(req.server.prisma, body);
  reply.code(200).send(result);
}