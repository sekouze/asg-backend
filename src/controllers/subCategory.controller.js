import { createSubCategory, getSubCategories,getSubCategory} from "../services/subCategory.service.js";

export async function createSubCategoryController(req, reply) {
    const data = req.body;
    const category = await createSubCategory(req.server.prisma, data);
    reply.code(201).send(category);
}

export async function getSubCategoryController(req, reply) {
    const subCategories = await getSubCategories(req.server.prisma);
    reply.code(200).send(subCategories);
}

export async function getsubCategoryController(req, reply) {
    const id = req.params.id;
    const category = await getSubCategory(req.server.prisma, id);
    if (!category) {
        return reply.code(404).send({ message: "Category not found" });
    }
    reply.code(200).send(category);
}


export async function updateSubCategoryController(req, reply) {
    const id = req.params.id;
    const data = req.body;
    const category = await getSubCategory(req.server.prisma, id);
    if (!category) {
        return reply.code(404).send({ message: "Category not found" });
    }
    const updatedCategory = await req.server.prisma.subCategory.update({
        where: { id },
        data
    });
    reply.code(200).send(updatedCategory);
}

export async function deleteSubCategoryController(req, reply) {
    const id = req.params.id;
    const category = await getSubCategory(req.server.prisma, id);
    if (!category) {
        return reply.code(404).send({ message: "Category not found" });
    }
    await req.server.prisma.subCategory.delete({
        where: { id }
    });
    reply.code(200).send({ message: "Category deleted successfully" });
}
