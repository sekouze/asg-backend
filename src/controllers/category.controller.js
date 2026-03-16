import { createCategory, getCategories, getCategory} from "../services/category.service.js";

export async function createCategoryController(req, reply) {
    const data = req.body;
    const category = await createCategory(req.server.prisma, data);
    reply.code(201).send(category);
}

export async function getCategoriesController(req, reply) {
    const categories = await getCategories(req.server.prisma);
    reply.code(200).send(categories);
}

export async function getCategoryController(req, reply) {
    const id = req.params.id;
    const category = await getCategory(req.server.prisma, id);
    if (!category) {
        return reply.code(404).send({ message: "Category not found" });
    }
    reply.code(200).send(category);
}


export async function updateCategoryController(req, reply) {
    const id = req.params.id;
    const data = req.body;
    const category = await getCategory(req.server.prisma, id);
    if (!category) {
        return reply.code(404).send({ message: "Category not found" });
    }
    const updatedCategory = await req.server.prisma.category.update({
        where: { id },
        data
    });
    reply.code(200).send(updatedCategory);
}

export async function deleteCategoryController(req, reply) {
    const id = req.params.id;
    const category = await getCategory(req.server.prisma, id);
    if (!category) {
        return reply.code(404).send({ message: "Category not found" });
    }
    await req.server.prisma.category.delete({
        where: { id }
    });
    reply.code(200).send({ message: "Category deleted successfully" });
}
