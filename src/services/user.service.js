// services/user.service.js
import bcrypt from "bcrypt";

const SALT_ROUNDS = 10;


export async function createUser(prisma, data) {

  // 1. Vérifier l'unicité de l'email
  const existing = await prisma.user.findUnique({
    where: { email: data.email }
  });

  if (existing) {
    const error = new Error("A user with this email already exists");
    error.statusCode = 409;
    throw error;
  }

  // 2. Valider le rôle
  const validRoles = ["ADMIN", "STAFF"];
  if (data.role && !validRoles.includes(data.role)) {
    const error = new Error(`Invalid role. Must be one of: ${validRoles.join(", ")}`);
    error.statusCode = 400;
    throw error;
  }

  // 3. Hasher le mot de passe
  const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);

  // 4. Créer l'utilisateur
  const user = await prisma.user.create({
    data: {
      name:     data.name     ?? null,
      email:    data.email,
      password: hashedPassword,
      role:     data.role     ?? "STAFF"
    }
  });

  // Ne jamais retourner le mot de passe
  const { password, ...userWithoutPassword } = user;
  return userWithoutPassword;
}


export async function getUsers(prisma, filters = {}) {
  const where = {};

  if (filters.role) where.role = filters.role;

  if (filters.search) {
    where.OR = [
      { name:  { contains: filters.search } },
      { email: { contains: filters.search } }
    ];
  }

  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id:        true,
      name:      true,
      email:     true,
      role:      true,
      createdAt: true,
      status:    true
      // password exclu
    }
  });

  return users;
}


export async function getUser(prisma, userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id:        true,
      name:      true,
      email:     true,
      role:      true,
      createdAt: true,
      status:    true
    }
  });

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  return user;
}


export async function updateUser(prisma, userId, data) {
  const existing = await prisma.user.findUnique({ where: { id: userId } });

  if (!existing) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  // Vérifier l'unicité du nouvel email si modifié
  if (data.email && data.email !== existing.email) {
    const emailTaken = await prisma.user.findUnique({
      where: { email: data.email }
    });
    if (emailTaken) {
      const error = new Error("A user with this email already exists");
      error.statusCode = 409;
      throw error;
    }
  }

  // Valider le rôle si fourni
  const validRoles = ["ADMIN", "STAFF"];
  if (data.role && !validRoles.includes(data.role)) {
    const error = new Error(`Invalid role. Must be one of: ${validRoles.join(", ")}`);
    error.statusCode = 400;
    throw error;
  }

  // Hasher le nouveau mot de passe si fourni
  let hashedPassword;
  if (data.password) {
    hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(data.name     !== undefined && { name: data.name }),
      ...(data.email    && { email: data.email }),
      ...(data.role     && { role: data.role }),
      ...(hashedPassword && { password: hashedPassword })
    },
    select: {
      id:        true,
      name:      true,
      email:     true,
      role:      true,
      createdAt: true
    }
  });

  return user;
}


export async function updatePassword(prisma, userId, data) {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  // Vérifier l'ancien mot de passe
  const isValid = await bcrypt.compare(data.currentPassword, user.password);
  if (!isValid) {
    const error = new Error("Current password is incorrect");
    error.statusCode = 401;
    throw error;
  }

  // Vérifier que le nouveau mot de passe est différent
  const isSame = await bcrypt.compare(data.newPassword, user.password);
  if (isSame) {
    const error = new Error("New password must be different from current password");
    error.statusCode = 400;
    throw error;
  }

  const hashedPassword = await bcrypt.hash(data.newPassword, SALT_ROUNDS);

  await prisma.user.update({
    where: { id: userId },
    data:  { password: hashedPassword }
  });

  return { message: "Password updated successfully" };
}


export async function deleteUser(prisma, userId, requesterId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  // Empêcher l'auto-suppression
  if (userId === requesterId) {
    const error = new Error("You cannot delete your own account");
    error.statusCode = 403;
    throw error;
  }

  await prisma.user.delete({ where: { id: userId } });

  return { deleted: true, userId };
}