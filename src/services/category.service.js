
export async function createCategory(prisma, data) {
  return prisma.category.create({
    data
  });
}

     

export async function getCategory(prisma, id) {
  return prisma.category.findUnique({
    where: { id },
    include: {
      subCategories: true,
      products: {
        include: {
          images: true
        }
      }
    }
  });
}


export async function getCategories(prisma) {
  return prisma.category.findMany({
    include: {
      subCategories: true,
      products: {
        where: {
          isActive: true
        },
        include: {
          images: true,
        }
      }
    }
  });
}