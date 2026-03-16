import { register, login } from "../controllers/auth.controller.js";
import { registerSchema } from "../schemas/auth.schema.js";

export default async function (fastify) {

  fastify.post("/register", {
    schema: registerSchema
  }, register);

  fastify.post("/login", login);

  fastify.get("/me", {
    preHandler: fastify.authenticate
  }, async (req, reply) => {
    reply.send(req.user);
  });

  fastify.get("/users", {
    preHandler: [
      fastify.authenticate,
      // authorize(["ADMIN"])
    ]
  }, async (req, reply) => {
    const users = await req.server.prisma.user.findMany();
    reply.send(users);
  });
}