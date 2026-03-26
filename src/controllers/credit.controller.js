// controllers/credit.controller.js

import {
  createCredit, getCredits, getCredit,
  updateCreditStatus, repayCredit, deleteCredit
} from "../services/credit.service.js";

export async function createCreditController(req, reply) {
  const credit = await createCredit(req.server.prisma, req.body,req.user);
  reply.code(201).send(credit);
}

export async function getCreditsController(req, reply) {
  const result = await getCredits(req.server.prisma, req.query);
  reply.send(result);
}

export async function getCreditController(req, reply) {
  const credit = await getCredit(req.server.prisma, parseInt(req.params.id));
  reply.send(credit);
}

export async function updateCreditStatusController(req, reply) {
  const credit = await updateCreditStatus(
    req.server.prisma,
    parseInt(req.params.id),
    req.body.status
  );
  reply.send(credit);
}

export async function repayCreditController(req, reply) {
  const result = await repayCredit(
    req.server.prisma,
    parseInt(req.params.id),
    req.body
  );
  reply.send(result);
}

export async function deleteCreditController(req, reply) {
  await deleteCredit(req.server.prisma, parseInt(req.params.id));
  reply.code(204).send();
}