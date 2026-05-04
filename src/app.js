import fastify from 'fastify'
import jwtPlugin from './plugins/jwt.js'
import prismaPlugin from './plugins/prisma.js'
import cloudinaryPlugin from './plugins/cloudinary.js'
import cors from '@fastify/cors'
import cronPlugin from "./plugins/cron.js";


//routes
import authRoutes from './routes/auth.js'
import productRoutes from './routes/product.js'
import categoryRoutes from './routes/category.js'
import subCategoryRoutes from './routes/subCategory.js'
import orderRoutes from './routes/order.js'
import clientRoutes from './routes/client.js'
import creditRoutes from './routes/credit.js'
import paymentRoutes from './routes/payment.js'
import userRoutes from './routes/user.js'
import codePromoRoutes from './routes/codePromo.js'
import bannerRoutes from './routes/banner.js'



import multipart from '@fastify/multipart'








export default async function buildApp() {
  const app = fastify(
    // { logger: {
    //   level: 'info',
    //   transport: {
    //     target: 'pino-pretty' // pour dev
    //   } 
    // } }
  )


    // await app.register(cors, {
    //   origin: true
    // })

    await app.register(cors, {
      origin: "*",
      methods: ["GET", "POST", "PUT", "DELETE"],
      allowedHeaders: ["Content-Type", "Authorization"],
    })


    const prefix= '/api/v1'
  // Register plugins here later
  app.register(prismaPlugin)
  app.register(jwtPlugin)
  app.register(multipart, {
  limits: {
    fileSize: 500 * 1024 * 1024,
    files: 10
  }
});
  app.register(cloudinaryPlugin);
  app.register(cronPlugin);



  // Register routes here later
  app.register(authRoutes, { prefix: `${prefix}/auth` })
  app.register(productRoutes, { prefix: `${prefix}/products` })
  app.register(categoryRoutes, { prefix: `${prefix}/categories` })
  app.register(subCategoryRoutes, { prefix: `${prefix}/subCategories` })
  app.register(orderRoutes, { prefix: `${prefix}/orders` })
  app.register(clientRoutes, { prefix: `${prefix}/clients` })
  app.register(creditRoutes, { prefix: `${prefix}/credits` })
  app.register(paymentRoutes, { prefix: `${prefix}/payments` })
  app.register(userRoutes, { prefix: `${prefix}/users` })
  app.register(codePromoRoutes, { prefix: `${prefix}/code-promos` })
  app.register(bannerRoutes, { prefix: `${prefix}/banners` })



  return app
}

