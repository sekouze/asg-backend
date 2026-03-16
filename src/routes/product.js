import { 
  createProductController,getProductsController,
  getProductController,updateProductController,
  updateProductStatusController,deleteProductController } from '../controllers/product.controller.js';
// import {authorize} from '../utils/authorize.js'

export default async function (fastify) {
  fastify.post("/", {
    preHandler: [
      fastify.authenticate,
      // authorize(["ADMIN", "STAFF"])
    ]
  }, createProductController);



  fastify.get("/", getProductsController);

  fastify.get("/:id", getProductController);

  fastify.put("/:id", {
    preHandler: [
      fastify.authenticate,
      // authorize(["ADMIN", "STAFF"])
    ]
  }, updateProductController);  


  fastify.put("/updateProductStatus/:id", {
    preHandler: [
      fastify.authenticate,
      // authorize(["ADMIN", "STAFF"])
    ]
  }, updateProductStatusController);  

  fastify.delete("/:id", {
    preHandler: [
      fastify.authenticate,
      // authorize(["ADMIN"])
    ]
  }, 
  deleteProductController);
    
}
