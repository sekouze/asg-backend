// services/order.service.js

import { notifyOrderCancelled, notifyOrderCreated, notifyOrderStatusChanged} from '../utils/email.notification.js'
import {smsOrderCancelled,smsOrderCreated,smsOrderStatusChanged} from '../utils/sms.notification.js'




export async function createOrder(prisma, data, user) {

  const order = await prisma.$transaction(async (tx) => {

    // 1. Vérifier que le client existe
    const client = await tx.client.findUnique({
      where: { id: data.clientId }
    });
    if (!client) {
      const error = new Error("Client not found");
      error.statusCode = 404;
      throw error;
    }

    const items      = data.items;
    const productIds = items.map(i => i.productId);
    const products   = await tx.product.findMany({
      where: { id: { in: productIds }, isActive: true }
    });

    if (products.length !== items.length) {
      const error = new Error("One or more products not found or inactive");
      error.statusCode = 400;
      throw error;
    }

    for (const item of items) {
      const product = products.find(p => p.id === item.productId);
      if (product.stock < parseInt(item.quantity)) {
        const error = new Error(`Insufficient stock for product: ${product.name}`);
        error.statusCode = 400;
        throw error;
      }
    }

    let total = 0;
    for (const item of items) {
      const product   = products.find(p => p.id === item.productId);
      const unitPrice = client.type === "COMPANY" && product.companyPrice
        ? product.companyPrice
        : product.price;
      total += unitPrice * parseInt(item.quantity);
    }

    const order = await tx.order.create({
      data: {
        clientId: data.clientId,
        total,
        isCredit: data.isCredit === "true" || data.isCredit === true,
        status:   "PENDING",
        items: {
          create: items.map(item => {
            const product   = products.find(p => p.id === item.productId);
            const unitPrice = client.type === "COMPANY" && product.companyPrice
              ? product.companyPrice
              : product.price;
            return {
              productId: item.productId,
              quantity:  parseInt(item.quantity),
              price:     unitPrice,
              color:     item.color || null,
              size:      item.size  || null
            };
          })
        },
        userId: (user.role === "ADMIN" || user.role === "STAFF") ? user.id : null
      },
      include: {
        client: true,
        items: { include: { product: true } }
      }
    });

    // ✅ Optimisation : un seul updateMany par produit au lieu d'une boucle
    await Promise.all(
      items.map(item =>
        tx.product.update({
          where: { id: item.productId },
          data:  { stock: { decrement: parseInt(item.quantity) } }
        })
      )
    );

    return order;

  }, {
    timeout: 15000, // ✅ 15 secondes au lieu de 5 par défaut
    maxWait: 5000   // ✅ attente max avant d'obtenir la transaction
  });

  

  if(user.role === "ADMIN" || user.role === "STAFF"){
    await notifyOrderCreated(order);
    await smsOrderCreated(order);
  }

  return order;
}

export async function getOrders(prisma, filters = {}) {
  const where = {};

  if (filters.status)   where.status   = filters.status;
  if (filters.clientId) where.clientId = parseInt(filters.clientId);
  if (filters.isCredit !== undefined) where.isCredit = filters.isCredit === "true";

  return prisma.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      client: true,
      items: {
        include: {
          product: {
            include: { images: true }
          },
        }
      },
      author:{ select: { id: true, name: true, email: true } }
    }
  });
}


export async function getOrder(prisma, orderId) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      client: true,
      items: {
        include: {
          product: {
            include: { images: true }
          }
        }
      },
      payments: true,
      author:{ select: { id: true, name: true, email: true } }
    }
  });

  if (!order) {
    const error = new Error("Order not found");
    error.statusCode = 404;
    throw error;
  }

  return order;
}


export async function updateOrderStatus(prisma, orderId, status) {
  const validStatuses = ["PENDING", "PAID", "CANCELLED", "DELIVERED"];

  if (!validStatuses.includes(status)) {
    const error = new Error(`Invalid status. Must be one of: ${validStatuses.join(", ")}`);
    error.statusCode = 400;
    throw error;
  }

  const existing = await prisma.order.findUnique({ where: { id: orderId } });
  if (!existing) {
    const error = new Error("Order not found");
    error.statusCode = 404;
    throw error;
  }

  // Empêcher la modification d'une commande déjà annulée
  if (existing.status === "CANCELLED") {
    const error = new Error("Cannot update a cancelled order");
    error.statusCode = 400;
    throw error;
  }

  const updated = await prisma.order.update({
    where: { id: orderId },
    data: { status },
    include: {
      client: true,
      items: { include: { product: true } }
    }
  });
  // console.log(`Order ${orderId} status updated to ${status}`);
  notifyOrderStatusChanged(updated, existing.status);
  smsOrderStatusChanged(updated);

  return updated;
}


export async function updateOrder(prisma, orderId, datas) {
  const { items,...otherDatas } = datas; 

  console.log("Updating order with data:", otherDatas);


  
  const existing = await prisma.order.findUnique({ 
    where: { id: orderId },
    include: {
      client: true,
      }
    });
  if (!existing) {
    const error = new Error("Order not found");
    error.statusCode = 404;
    throw error;
  }
  
  // Empêcher la modification d'une commande déjà annulée
  if (existing.status === "CANCELLED") {
    const error = new Error("Cannot update a cancelled order");
    error.statusCode = 400;
    throw error;
  }
  
  
  // 2. Vérifier les produits et le stock
  const productIds = items.map(i => i.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, isActive: true }
  });
  
  
  
  if (products.length !== items.length) {
    const error = new Error("One or more products not found or inactive");
    error.statusCode = 400;
    throw error;
  }
  
  
  // 3. Vérifier le stock de chaque produit
  for (const item of items) {
    const product = products.find(p => p.id === item.productId);
    if (product.stock < parseInt(item.quantity)) {
      const error = new Error(`Insufficient stock for product: ${product.name}`);
      error.statusCode = 400;
      throw error;
    }
  }
  
  
  // 4. Calculer le total (prix selon type de client)
  let total = 0;
  for (const item of items) {
    const product = products.find(p => p.id === item.productId);
    const unitPrice = existing.client.type === "COMPANY" && product.companyPrice
    ? product.companyPrice
    : product.price;
    total += unitPrice * parseInt(item.quantity);
  }
  
  
  //suppression des items de la commande
  await prisma.orderItem.deleteMany({ where: { orderId } });
  //création des nouveaux items
  const newItems = await prisma.orderItem.createMany({
    data: items.map(item => {
      const product = products.find(p => p.id === item.productId);
      const unitPrice = existing.client.type === "COMPANY" && product.companyPrice
      ? product.companyPrice
      : product.price;
      return {
        orderId,
        productId: item.productId,
        quantity: parseInt(item.quantity),
        price: unitPrice,
        color: item.color || null,
        size: item.size || null
      };
    })
  });
  
  // console.log("Updated order items:", newItems);
  // Mise à jour du total et des autres données de la commande


  
  return prisma.order.update({
    where: { id: orderId },
    data: { total, ...otherDatas },
    include: {
      client: true,
      items: {
        include: { product: true }
      }
    }
  });
}



export async function cancelOrder(prisma, orderId) {
  return prisma.$transaction(async (tx) => {

    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true , client: true}
    });

    if (!order) {
      const error = new Error("Order not found");
      error.statusCode = 404;
      throw error;
    }

    if (order.status === "CANCELLED") {
      const error = new Error("Order is already cancelled");
      error.statusCode = 400;
      throw error;
    }

    if (order.status === "DELIVERED" || order.status === "PAID") {
      const error = new Error("Cannot cancel a delivered or paid order");
      error.statusCode = 400;
      throw error;
    }

    // Restaurer le stock
    for (const item of order.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: {
          stock: {
            increment: item.quantity
          }
        }
      });
    }


    notifyOrderCancelled(order);
    smsOrderCancelled(order);

    return tx.order.update({
      where: { id: orderId },
      data: { status: "CANCELLED" },
      include: {
        client: true,
        items: { include: { product: true } }
      }
    });
  }, {
    timeout: 15000, // ✅ 15 secondes au lieu de 5 par défaut
    maxWait: 5000   // ✅ attente max avant d'obtenir la transaction
  });
}


export async function deleteOrder(prisma, orderId) {
  const order = await prisma.order.findUnique({ where: { id: orderId },include: { client: true } });


  if (!order) {
    const error = new Error("Order not found");
    error.statusCode = 404;
    throw error;
  }

  if (order.status !== "CANCELLED") {
    const error = new Error("Only cancelled orders can be deleted");
    error.statusCode = 400;
    throw error;
  }

  return prisma.order.delete({ where: { id: order.id } });
}