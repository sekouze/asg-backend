// services/client.service.js
import bcrypt from "bcrypt";

export async function createClient(prisma, data) {
  // Vérifier l'unicité de l'email si fourni
  if (data.email) {
    const existing = await prisma.client.findFirst({
      where: { email: data.email }
    });
    if (existing) {
      const error = new Error("A client with this email already exists");
      error.statusCode = 409;
      throw error;
    }
  }

  if (data.password) {
    data.password = await bcrypt.hash(data.password, 10);
  }

  return prisma.client.create({
    data: {
      name:        data.name,
      type:        data.type,         // "INDIVIDUAL" | "COMPANY"
      email:       data.email ?? null,
      phone:       data.phone ?? null,
      address:     data.address ?? null,
      password:    data.password ?? null,     // Hashé côté client ou middleware
      creditLimit: data.creditLimit ? parseFloat(data.creditLimit) : 0
    }
  });
}


export async function getClients(prisma, filters = {}) {
  const where = {};

  if (filters.type)   where.type = filters.type;
  if (filters.search) {
    where.OR = [
      { name:  { contains: filters.search } },
      { email: { contains: filters.search } }
    ];
  }

  return prisma.client.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: { orders: true }
      }
    }
  });
}


export async function getClient(prisma, clientId) {
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      orders: {
        orderBy: { createdAt: "desc" },
        include: {
          items: {
            include: {
              product: {
                include: { images: true }
              }
            }
          },
          payments: true
        }
      }
    }
  });

  if (!client) {
    const error = new Error("Client not found");
    error.statusCode = 404;
    throw error;
  }

  // Calculer des stats utiles
  const totalOrders    = client.orders.length;
  const totalSpent     = client.orders
    .filter(o => o.status !== "CANCELLED")
    .reduce((sum, o) => sum + o.total, 0);
  const pendingOrders  = client.orders.filter(o => o.status === "PENDING").length;
  const cancelledOrders = client.orders.filter(o => o.status === "CANCELLED").length;

  return {
    ...client,
    stats: {
      totalOrders,
      totalSpent,
      pendingOrders,
      cancelledOrders
    }
  };
}


export async function updateClient(prisma, clientId, data) {
  const existing = await prisma.client.findUnique({ where: { id: clientId } });

  if (!existing) {
    const error = new Error("Client not found");
    error.statusCode = 404;
    throw error;
  }

  // Vérifier l'unicité du nouvel email si modifié
  if (data.email && data.email !== existing.email) {
    const emailTaken = await prisma.client.findFirst({
      where: { email: data.email, NOT: { id: clientId } }
    });
    if (emailTaken) {
      const error = new Error("A client with this email already exists");
      error.statusCode = 409;
      throw error;
    }
  }

  return prisma.client.update({
    where: { id: clientId },
    data: {
      ...(data.name        && { name: data.name }),
      ...(data.type        && { type: data.type }),
      ...(data.email       !== undefined && { email: data.email ?? null }),
      ...(data.creditLimit !== undefined && { creditLimit: parseFloat(data.creditLimit) })
    }
  });
}


export async function deleteClient(prisma, clientId) {
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      orders: {
        where: {
          status: { in: ["PENDING", "PAID", "DELIVERED"] }
        }
      }
    }
  });

  if (!client) {
    const error = new Error("Client not found");
    error.statusCode = 404;
    throw error;
  }

  // Bloquer si commandes actives (non annulées)
  if (client.orders.length > 0) {
    const error = new Error(
      `Cannot delete client with active orders (${client.orders.length} order(s) found). Cancel them first.`
    );
    error.statusCode = 400;
    throw error;
  }

  return prisma.client.delete({ where: { id: clientId } });
}