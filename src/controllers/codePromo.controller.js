// controllers/codePromo.controller.js

import {
  createCodePromo, getCodePromos, getCodePromo,
  updateCodePromo, deleteCodePromo, validateAndApplyCodePromo
} from "../services/codePromo.service.js";

export async function createCodePromoController(req, reply) {
  const codePromo = await createCodePromo(req.server.prisma, req.body, req.user.id);
  reply.code(201).send(codePromo);
}

export async function getCodePromosController(req, reply) {
  const codePromos = await getCodePromos(req.server.prisma, req.query);
  reply.send(codePromos);
}

export async function getCodePromoController(req, reply) {
  const codePromo = await getCodePromo(req.server.prisma, req.params.id);
  reply.send(codePromo);
}

export async function updateCodePromoController(req, reply) {
  const codePromo = await updateCodePromo(req.server.prisma, req.params.id, req.body);
  reply.send(codePromo);
}

export async function deleteCodePromoController(req, reply) {
  const result = await deleteCodePromo(req.server.prisma, req.params.id);
  reply.send(result);
}

export async function validateCodePromoController(req, reply) {
  const result = await validateAndApplyCodePromo(
    req.server.prisma,
    req.body.code,
    parseFloat(req.body.orderAmount)
  );
  reply.send(result);
}