
export async function createSubCategory(prisma, data) {
  return prisma.subCategory.create({
    data
  });
}

     

export async function getSubCategory(prisma, id) {
  return prisma.subCategory.findUnique({
    where: { id },
    include: {
      category: true,
      products: {
        include: {
          images: true
        }

      }
    }
  });
}


export async function getSubCategories(prisma) {
  return prisma.subCategory.findMany({ 
    include: {
      category: true,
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