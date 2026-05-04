export async function createProduct(prisma, fastify, data, files, user) {
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.create({
      data: {
        name: data.name,
        description: data.description,
        price: parseFloat(data.price),
        companyPrice: data.companyPrice ? parseFloat(data.companyPrice) : null,
        stock: parseInt(data.stock),
        sku: data.sku,
        size: data.size? data.size : null,
        color: data.color? data.color : null,
        isPromotional: data.isPromotional === "true" || data.isPromotional === true,
        promotionalPrice: data.promotionalPrice ? parseFloat(data.promotionalPrice) : null,
        deliveryPrice: data.deliveryPrice ? parseFloat(data.deliveryPrice) : null,
        isActive: data.isActive === "true" || data.isActive === true,
        category: { connect: { id: data.categoryId } },
        subCategory: { connect: { id: data.subCategoryId } },
        author: { connect: { id: user.id } }
      }
    });

    for (const file of files) {
      const isVideo = file.mimetype.startsWith('video/');

      const result = await new Promise((resolve, reject) => {
        const stream = fastify.cloudinary.uploader.upload_stream(
          {
            folder: "ecommerce/products",
            resource_type: isVideo ? "video" : "image", // ✅ IMPORTANT
          },
          (err, result) => (err ? reject(err) : resolve(result))
        );

        stream.end(file.buffer);
      });

      await tx.productImage.create({
        data: {
          url: result.secure_url,
          publicId: result.public_id,
          productId: product.id
        }
      });
    }

    return product;
  },
  {
    timeout: 10000 // 10 secondes pour chaque upload
  }
);
}


export async function getProduct(prisma, id) {
  return prisma.product.findUnique({
    where: { id },
    include: {
      images: true,
      subCategory: true,
      author: { select: { id: true, name: true, email: true } }
    }
  });
}


export async function getProducts(prisma) {
  return prisma.product.findMany({
    where:{
      isActive:true
    },
    include: {
      images: true,
      category: true,
      subCategory: true,
      author: { select: { id: true, name: true, email: true } }
    }
  });
}





export async function updateProduct(prisma, fastify, productId, data, files) {
  return prisma.$transaction(async (tx) => {

    // 1. Vérifier que le produit existe
    const existing = await tx.product.findUnique({
      where: { id: productId },
      include: { images: true, author: { select: { id: true, name: true, email: true } } }
    });

    if (!existing) {
      const error = new Error("Product not found");
      error.statusCode = 404;
      throw error;
    }

    // 2. Mettre à jour les champs du produit
    const product = await tx.product.update({
      where: { id: productId },
      data: {
        ...(data.name        && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.price       && { price: parseFloat(data.price) }),
        ...(data.companyPrice !== undefined && { companyPrice: data.companyPrice ? parseFloat(data.companyPrice) : null }),
        ...(data.stock       && { stock: parseInt(data.stock) }),
        ...(data.sku         && { sku: data.sku }),
        ...(data.size        && { size: data.size }),
        ...(data.color       && { color: data.color }),
        ...(data.isPromotional !== undefined && { isPromotional: data.isPromotional === "true" || data.isPromotional === true }),
        ...(data.promotionalPrice !== undefined && { promotionalPrice: data.promotionalPrice ? parseFloat(data.promotionalPrice) : null }),
        ...(data.deliveryPrice !== undefined && { deliveryPrice: data.deliveryPrice ? parseFloat(data.deliveryPrice) : null }),
        ...(data.categoryId   && { category: { connect: { id: data.categoryId } } }),
        ...(data.subCategoryId && { subCategory: { connect: { id: data.subCategoryId } } }),
        ...(data.isActive    !== undefined && { isActive: data.isActive === "true" || data.isActive === true }),
        
      },
      include: {
        images: true,
        subCategory: true,
        category: true
      }
    });

    // 3. Supprimer les images demandées (IDs envoyés en JSON string ou array)
    if (data.deleteImageIds) {
      const idsToDelete = JSON.parse(data.deleteImageIds); // ex: "[1, 2, 3]"

      // Récupérer les publicIds Cloudinary avant suppression
      const imagesToDelete = await tx.productImage.findMany({
        where: { id: { in: idsToDelete }, productId }
      });

      // Supprimer sur Cloudinary
      for (const img of imagesToDelete) {
        await fastify.cloudinary.uploader.destroy(img.publicId);
      }

      // Supprimer en base
      await tx.productImage.deleteMany({
        where: { id: { in: idsToDelete }, productId }
      });
    }

    // 4. Uploader les nouvelles images si présentes
    if (files && files.length > 0) {
      for (const file of files) {
        const result = await new Promise((resolve, reject) => {
          const stream = fastify.cloudinary.uploader.upload_stream(
            { folder: "ecommerce/products" },
            (err, result) => err ? reject(err) : resolve(result)
          );
          stream.end(file.buffer);
        });

        await tx.productImage.create({
          data: {
            url: result.secure_url,
            publicId: result.public_id,
            productId: product.id
          }
        });
      }
    }

    // 5. Retourner le produit final avec toutes ses images à jour
    return tx.product.findUnique({
      where: { id: productId },
      include: {
        images: true,
        subCategory: true,
        category: true
      }
    });
  });
}


export async function updateProductStatus(prisma, productId, isActive) {
  return prisma.product.update({
    where: { id: productId },
    data: { isActive }
  });
}


export async function deleteProduct(prisma, fastify, productId) {
  return prisma.$transaction(async (tx) => {
    // 1. Récupérer les images du produit pour supprimer de Cloudinary
    const images = await tx.productImage.findMany({
      where: { productId }
    });

    // 2. Supprimer les images de Cloudinary
    for (const img of images) {
      await fastify.cloudinary.uploader.destroy(img.publicId);
    } 

    // 3. Supprimer les images de la base de données
    await tx.productImage.deleteMany({
      where: { productId }
    });

    // 4. Supprimer le produit
    return tx.product.delete({
      where: { id: productId }
    });
  });
}