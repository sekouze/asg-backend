import { 
    createSubCategoryController,getSubCategoryController, 
    updateSubCategoryController, 
    deleteSubCategoryController } from '../controllers/subCategory.controller.js';

import {authorize} from "../utils/authorize.js"

export default async function (fastify) {
  fastify.post("/", {
    preHandler: [
      fastify.authenticate,      authorize("ADMIN")
    ]
  }, createSubCategoryController);

  fastify.get("/", getSubCategoryController);

  fastify.get("/:id", getSubCategoryController);

  fastify.put("/:id",updateSubCategoryController);

    fastify.delete("/:id", deleteSubCategoryController);

}