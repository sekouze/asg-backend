import fp from "fastify-plugin";

export default fp(async (fastify) => {

  fastify.decorate("authenticate", async function (request, reply) {
    try {
      await request.jwtVerify();
    } catch (err) {
      reply.code(401).send({ message: "Unauthorized" });
    }
  });

  fastify.decorate("authorize", function (roles) {
    return async function (request, reply) {
      if (!roles.includes(request.user.role)) {
        reply.code(403).send({ message: "Forbidden" });
      }
    };
  });

});