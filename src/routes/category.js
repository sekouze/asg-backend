import { 
    createCategoryController, getCategoriesController, 
    getCategoryController, updateCategoryController, 
    deleteCategoryController } from '../controllers/category.controller.js';

import {authorize} from "../utils/authorize.js"

export default async function (fastify) {
  fastify.post("/", {
    preHandler: [
      fastify.authenticate,
      authorize("ADMIN")
    ]
  }, createCategoryController);

  fastify.get("/", getCategoriesController);

  fastify.get("/:id", getCategoryController);

  fastify.put("/:id",updateCategoryController);

    fastify.delete("/:id", deleteCategoryController);

}