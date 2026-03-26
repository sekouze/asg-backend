// services/codePromo.service.js

// ─── Helper : vérifier expiration ───────────────────────────────────────────

function checkExpired(codePromo) {
  if (new Date(codePromo.expiresAt) < new Date()) {
    const error = new Error("This promo code has expired");
    error.statusCode = 400;
    throw error;
  }
}

// ─── 1. Créer un code promo ──────────────────────────────────────────────────

export async function createCodePromo(prisma, data, userId) {

  // Vérifier unicité du code
  const existing = await prisma.codePromo.findUnique({
    where: { code: data.code.toUpperCase() }
  });

  if (existing) {
    const error = new Error(`Promo code "${data.code.toUpperCase()}" already exists`);
    error.statusCode = 409;
    throw error;
  }

  // Valider la remise
  if (data.discount < 1 || data.discount > 100) {
    const error = new Error("Discount must be between 1 and 100");
    error.statusCode = 400;
    throw error;
  }

  // Valider la date d'expiration
  if (new Date(data.expiresAt) <= new Date()) {
    const error = new Error("expiresAt must be a future date");
    error.statusCode = 400;
    throw error;
  }

  return prisma.codePromo.create({
    data: {
      code:                data.code.toUpperCase(),
      discount:            parseInt(data.discount),
      minimumOrderAmount:  data.minimumOrderAmount ? parseFloat(data.minimumOrderAmount) : null,
      expiresAt:           new Date(data.expiresAt),
      counter:             0,
      userId:              userId ?? null
    },
    include: { author: { select: { id: true, name: true, email: true } } }
  });
}

// ─── 2. Lister les codes promo ───────────────────────────────────────────────

export async function getCodePromos(prisma, filters = {}) {
  const where = {};

  if (filters.expired === "true") {
    where.expiresAt = { lt: new Date() };
  } else if (filters.expired === "false") {
    where.expiresAt = { gte: new Date() };
  }

  if (filters.search) {
    where.code = { contains: filters.search.toUpperCase() };
  }

  return prisma.codePromo.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      author: { select: { id: true, name: true, email: true } },
      _count: { select: { orders: true } }
    }
  });
}

// ─── 3. Récupérer un code promo ──────────────────────────────────────────────

export async function getCodePromo(prisma, codePromoId) {
  const codePromo = await prisma.codePromo.findUnique({
    where: { id: codePromoId },
    include: {
      author: { select: { id: true, name: true, email: true } },
      orders: {
        select: {
          id:        true,
          total:     true,
          status:    true,
          createdAt: true,
          client:    { select: { id: true, name: true } }
        }
      },
      _count: { select: { orders: true } }
    }
  });

  if (!codePromo) {
    const error = new Error("Promo code not found");
    error.statusCode = 404;
    throw error;
  }

  // Stats
  const totalDiscount = codePromo.orders
    .filter(o => o.status !== "CANCELLED")
    .reduce((sum, o) => sum + (o.total * codePromo.discount / 100), 0);

  return {
    ...codePromo,
    isExpired: new Date(codePromo.expiresAt) < new Date(),
    stats: {
      totalUsages:    codePromo._count.orders,
      totalDiscount:  parseFloat(totalDiscount.toFixed(2))
    }
  };
}

// ─── 4. Mettre à jour un code promo ─────────────────────────────────────────

export async function updateCodePromo(prisma, codePromoId, data) {
  const existing = await prisma.codePromo.findUnique({
    where: { id: codePromoId }
  });

  if (!existing) {
    const error = new Error("Promo code not found");
    error.statusCode = 404;
    throw error;
  }

  // Vérifier unicité si le code change
  if (data.code && data.code.toUpperCase() !== existing.code) {
    const duplicate = await prisma.codePromo.findUnique({
      where: { code: data.code.toUpperCase() }
    });
    if (duplicate) {
      const error = new Error(`Promo code "${data.code.toUpperCase()}" already exists`);
      error.statusCode = 409;
      throw error;
    }
  }

  if (data.discount && (data.discount < 1 || data.discount > 100)) {
    const error = new Error("Discount must be between 1 and 100");
    error.statusCode = 400;
    throw error;
  }

  if (data.expiresAt && new Date(data.expiresAt) <= new Date()) {
    const error = new Error("expiresAt must be a future date");
    error.statusCode = 400;
    throw error;
  }

  return prisma.codePromo.update({
    where: { id: codePromoId },
    data: {
      ...(data.code               && { code: data.code.toUpperCase() }),
      ...(data.discount           && { discount: parseInt(data.discount) }),
      ...(data.minimumOrderAmount !== undefined && {
        minimumOrderAmount: data.minimumOrderAmount ? parseFloat(data.minimumOrderAmount) : null
      }),
      ...(data.expiresAt          && { expiresAt: new Date(data.expiresAt) })
    },
    include: { author: { select: { id: true, name: true, email: true } } }
  });
}

// ─── 5. Supprimer un code promo ──────────────────────────────────────────────

export async function deleteCodePromo(prisma, codePromoId) {
  const codePromo = await prisma.codePromo.findUnique({
    where: { id: codePromoId },
    include: { _count: { select: { orders: true } } }
  });

  if (!codePromo) {
    const error = new Error("Promo code not found");
    error.statusCode = 404;
    throw error;
  }

  // Bloquer si déjà utilisé sur des commandes
  if (codePromo._count.orders > 0) {
    const error = new Error(
      `Cannot delete a promo code used in ${codePromo._count.orders} order(s)`
    );
    error.statusCode = 400;
    throw error;
  }

  await prisma.codePromo.delete({ where: { id: codePromoId } });
  return { deleted: true, codePromoId };
}

// ─── 6. Valider et appliquer un code promo ───────────────────────────────────
// Fonction utilitaire appelée dans order.service.js

export async function validateAndApplyCodePromo(prisma, code, orderAmount) {
  const codePromo = await prisma.codePromo.findUnique({
    where: { code: code.toUpperCase() }
  });

  if (!codePromo) {
    const error = new Error(`Promo code "${code.toUpperCase()}" not found`);
    error.statusCode = 404;
    throw error;
  }

  checkExpired(codePromo);

  if (codePromo.minimumOrderAmount && orderAmount < codePromo.minimumOrderAmount) {
    const error = new Error(
      `Minimum order amount is ${codePromo.minimumOrderAmount.toLocaleString()} GNF for this promo code`
    );
    error.statusCode = 400;
    throw error;
  }

  // Incrémenter le counter à chaque utilisation
  await prisma.codePromo.update({
    where: { id: codePromo.id },
    data:  { counter: { increment: 1 } }
  });

  const discountAmount = parseFloat((orderAmount * codePromo.discount / 100).toFixed(2));
  const finalAmount    = parseFloat((orderAmount - discountAmount).toFixed(2));

  return {
    codePromoId:    codePromo.id,
    code:           codePromo.code,
    discount:       codePromo.discount,
    discountAmount,
    originalAmount: orderAmount,
    finalAmount,
    counter:        codePromo.counter + 1
  };
}