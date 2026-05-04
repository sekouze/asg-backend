import { 
  createBannerController,getBannersController,
  getBannerController,updateBannerController,
  updateBannerStatusController,deleteBannerController } from '../controllers/banner.controller.js';
// import {authorize} from '../utils/authorize.js'

export default async function (fastify) {
  fastify.post("/", {
    preHandler: [
      fastify.authenticate,
      // authorize(["ADMIN", "STAFF"])
    ]
  }, createBannerController);



  fastify.get("/", getBannersController);

  fastify.get("/:id", getBannerController);

  fastify.put("/:id", {
    preHandler: [
      fastify.authenticate,
      // authorize(["ADMIN", "STAFF"])
    ]
  }, updateBannerController);  


  fastify.delete("/:id", {
    preHandler: [
      fastify.authenticate,
      // authorize(["ADMIN"])
    ]
  }, 
  deleteBannerController);
    
}
