export async function createBanner(prisma, fastify, data, file, user) {

  const result = await new Promise((resolve, reject) => {
        const stream = fastify.cloudinary.uploader.upload_stream(
          { folder: "ecommerce/banners" },
          (err, result) => err ? reject(err) : resolve(result)
        );
        stream.end(file.buffer); // ✅ buffer déjà extrait
      });

  return prisma.$transaction(async (tx) => {
      const banner = await tx.banner.create({
        data: {
          title: data.title,
          description: data.description,
          btnLink: data.btnLink,
          isActive: data.isActive === "true" || data.isActive === true,
          publicId: result.public_id,
          imageUrl: result.secure_url,
          author: { connect: { id: user.id } }
        }
      });
      return banner;
    },
    {
      timeout: 10000 // 10 secondes pour chaque upload
    }
  );
}



export async function getBanner(prisma, id) {
  return prisma.banner.findUnique({
    where: { id },
    include: {
      author: { select: { id: true, name: true, email: true } }
    }
  });
}


export async function getBanners(prisma) {
  return prisma.banner.findMany({
    include: {
      author: { select: { id: true, name: true, email: true } }
    }
  });
}





export async function updateBanner(prisma, fastify, bannerId, data, file) {
  return prisma.$transaction(async (tx) => {
    // 1. Vérifier que la bannière existe
    const existing = await tx.banner.findUnique({
      where: { id: bannerId },
      include: { author: { select: { id: true, name: true, email: true } } }
    });

    if (!existing) {
      throw new Error("Bannière non trouvée");
    }

    // 2. Si un nouveau fichier est fourni, remplacer l'ancien
    let imgData = {};
    if (file) {
      // Supprimer l'ancienne image de Cloudinary
      if (existing.publicId) {
        await fastify.cloudinary.uploader.destroy(existing.publicId);
      }
      // Télécharger la nouvelle image
      const result = await new Promise((resolve, reject) => {
        const stream = fastify.cloudinary.uploader.upload_stream(
          { folder: "ecommerce/banners" },
          (err, result) => err ? reject(err) : resolve(result)
        );
        stream.end(file.buffer);
      });
      imgData = {
        publicId: result.public_id,
        imageUrl: result.secure_url
      };
    }

    // 3. Mettre à jour la bannière
    return tx.banner.update({
      where: { id: bannerId },
      data: {
        title: data.title,
        description: data.description,
        btnLink: data.btnLink,
        isActive: data.isActive === "true" || data.isActive === true,
        ...imgData
      }
    });
  });
}


export async function deleteBanner(prisma, fastify, bannerId) {
  return prisma.$transaction(async (tx) => {
    // 1. Récupérer la bannière pour supprimer son image de Cloudinary
    const banner = await tx.banner.findUnique({
      where: { id: bannerId }
    });

    if (!banner) {
      throw new Error("Bannière non trouvée");
    }

    // 2. Supprimer l'image de Cloudinary
    if (banner.publicId) {
      await fastify.cloudinary.uploader.destroy(banner.publicId);
    }

    // 3. Supprimer la bannière de la base de données
    return tx.banner.delete({
      where: { id: bannerId }
    });
  });
}
