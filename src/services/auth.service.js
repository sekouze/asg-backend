import bcrypt from "bcrypt";

export async function registerUser(prisma, fastify, data) {
  const hashed = await bcrypt.hash(data.password, 10)

  return prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      password: hashed,
      role: data.role || "STAFF"
    }
  });
}

export async function loginUser(prisma, fastify, data) {
  const user = await prisma.user.findUnique({
    where: { email: data.email }
  });

  if (!user) throw new Error("Invalid credentials");

  const isMatch = await bcrypt.compare(data.password, user.password);

  if (!isMatch) throw new Error("Invalid credentials");

  const token = fastify.jwt.sign({
    id: user.id,
    role: user.role,
    email: user.email,
    name: user.name
  }); 

  return { token };
}

