import fp from 'fastify-plugin'
import fastifyJwt from '@fastify/jwt'

async function jwtPlugin(fastify, options) {
  fastify.register(fastifyJwt, {
    secret: process.env.JWT_SECRET
  })

  fastify.decorate("authenticate", async function(request, reply) {
    try {
      await request.jwtVerify()
    } catch (err) {
      reply.code(401).send({ message: "Unauthorized" })
    }
  })
}

export default fp(jwtPlugin)