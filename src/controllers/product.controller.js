import { createProduct, getProducts, 
  getProduct,updateProduct,updateProductStatus,deleteProduct} from "../services/product.service.js";

export async function createProductController(req, reply) {
  const filesArray = [];
  const data = {};

  // Itérer les parts (fields + files)
  for await (const part of req.parts()) {
    if (part.type === 'file') {
      const buffer = await part.toBuffer();
      filesArray.push({ buffer, filename: part.filename, mimetype: part.mimetype });

    } else {
      data[part.fieldname] = part.value;
    }
  }

  console.log(filesArray.map(f => f.mimetype));

  const product = await createProduct(req.server.prisma, req.server, data, filesArray,req.user);
  reply.code(201).send(product);
}

export async function getProductsController(req, reply) {

  const products = await getProducts(req.server.prisma);
  reply.code(200).send(products);
}

export async function getProductController(req, reply) {
  const id = req.params.id;
  const product = await getProduct(req.server.prisma, id);
  if (!product) {
    return reply.code(404).send({ message: "Product not found" });
  }
  reply.code(200).send(product);
}

export async function updateProductController(req, reply) {
  const productId = req.params.id;
  const filesArray = [];
  const data = {};

  for await (const part of req.parts()) {
    if (part.type === 'file') {
      const buffer = await part.toBuffer();
      filesArray.push({ buffer, filename: part.filename, mimetype: part.mimetype });
    } else {
      data[part.fieldname] = part.value;
    }
  }

  const product = await updateProduct(req.server.prisma, req.server, productId, data, filesArray);
  reply.code(200).send(product);
}

export async function updateProductStatusController(req, reply) {
  const productId = req.params.id;
  const { isActive } = req.body;
  const updatedProduct = await updateProductStatus(req.server.prisma, productId, isActive);
  if (!updatedProduct) {
    return reply.code(404).send({ message: "Product not found" });
  }
  reply.code(200).send(updatedProduct);
}


export async function deleteProductController(req, reply) {
  const id = req.params.id;
  const product = await getProduct(req.server.prisma, id);
  if (!product) {
    return reply.code(404).send({ message: "Product not found" });
  }
  await deleteProduct(req.server.prisma, req.server, id);
  reply.code(200).send({ message: "Product deleted successfully" });
}