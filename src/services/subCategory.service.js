
export async function createSubCategory(prisma, data) {
  return prisma.subCategory.create({
    data
  });
}

     

export async function getSubCategory(prisma, id) {
  return prisma.subCategory.findUnique({
    where: { id }, 
  });
}


export async function getSubCategories(prisma) {
  return prisma.subCategory.findMany({ 
  });
}