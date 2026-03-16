// controllers/user.controller.js

import {
  createUser, getUsers, getUser,
  updateUser, updatePassword, deleteUser
} from "../services/user.service.js";

export async function createUserController(req, reply) {
  const user = await createUser(req.server.prisma, req.body);
  reply.code(201).send(user);
}

export async function getUsersController(req, reply) {
  const users = await getUsers(req.server.prisma, req.query);
  reply.send(users);
}

export async function getUserController(req, reply) {
  const user = await getUser(req.server.prisma, parseInt(req.params.id));
  reply.send(user);
}

export async function updateUserController(req, reply) {
  const user = await updateUser(
    req.server.prisma,
    parseInt(req.params.id),
    req.body
  );
  reply.send(user);
}

export async function updatePasswordController(req, reply) {
  const result = await updatePassword(
    req.server.prisma,
    parseInt(req.params.id),
    req.body
  );
  reply.send(result);
}

export async function deleteUserController(req, reply) {
  const result = await deleteUser(
    req.server.prisma,
    parseInt(req.params.id),
    req.user.id  // id du user connecté via JWT
  );
  reply.send(result);
}