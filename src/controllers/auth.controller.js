import { registerUser, loginUser } from "../services/auth.service.js"

export async function register(req, reply) {
  const user = await registerUser(
    req.server.prisma,
    req.server,
    req.body
  )

  reply.code(201).send(user)
}

export async function login(req, reply) {
  const result = await loginUser(
    req.server.prisma,
    req.server,
    req.body
  )

  reply.send(result)
}