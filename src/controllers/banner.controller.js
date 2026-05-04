import { createBanner, getBanner, getBanners, updateBanner, deleteBanner } from "../services/banner.service.js";

export async function createBannerController(req, reply) {
  const file = {};
  const data = {};

  // Itérer les parts (fields + files)
  for await (const part of req.parts()) {
    if (part.type === 'file') {
      const buffer = await part.toBuffer();
      file.buffer = buffer;
      file.filename = part.filename;
      file.mimetype = part.mimetype;
    } else {
      data[part.fieldname] = part.value;
    }
  }

  const banner = await createBanner(req.server.prisma, req.server, data, file,req.user);
  reply.code(201).send(banner);
}

export async function getBannersController(req, reply) {

  const banners = await getBanners(req.server.prisma);
  reply.code(200).send(banners);
}

export async function getBannerController(req, reply) {
  const id = req.params.id;
  const banner = await getBanner(req.server.prisma, id);
  if (!banner) {
    return reply.code(404).send({ message: "Banner not found" });
  }
  reply.code(200).send(banner);
}

export async function updateBannerController(req, reply) {
  const bannerId = req.params.id;
  const file = {};
  const data = {};

  for await (const part of req.parts()) {
    if (part.type === 'file') {
      const buffer = await part.toBuffer();
      file.buffer = buffer;
      file.filename = part.filename;
      file.mimetype = part.mimetype;
    } else {
      data[part.fieldname] = part.value;
    }
  }

  const banner = await updateBanner(req.server.prisma, req.server, bannerId, data, file);
  reply.code(200).send(banner);
}

export async function updateBannerStatusController(req, reply) {
  const bannerId = req.params.id;
  const { isActive } = req.body;
  const updatedBanner = await updateBannerStatus(req.server.prisma, bannerId, isActive);
  if (!updatedBanner) {
    return reply.code(404).send({ message: "Banner not found" });
  }
  reply.code(200).send(updatedBanner);
}


export async function deleteBannerController(req, reply) {
  const id = req.params.id;
  const banner = await getBanner(req.server.prisma, id);
  if (!banner) {
    return reply.code(404).send({ message: "Banner not found" });
  }
  await deleteBanner(req.server.prisma, req.server, id);
  reply.code(200).send({ message: "Banner deleted successfully" });
}