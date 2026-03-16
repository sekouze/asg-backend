export   function authorize(requiredRole) {
  return async function (request, reply) {

    if (request.user.role !== requiredRole) {
      return reply.code(403).send({ message: "Forbidden" })
    }

  }
}
