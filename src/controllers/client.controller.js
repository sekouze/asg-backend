// controllers/client.controller.js

import {
  createClient, getClients, getClient,
  updateClient, deleteClient
} from "../services/client.service.js";

import bcrypt from "bcrypt";




export async function loginClientController(req, reply) {
  const { email, password } = req.body;
  const client = await req.server.prisma.client.findUnique({ where: { email },include: { orders: true } });
  if (!client || !client.password) {
    return reply.code(401).send({ message: "Invalid credentials" });
  }
  const isMatch = await bcrypt.compare(password, client.password);
  if (!isMatch) {
    return reply.code(401).send({ message: "Invalid credentials" });
  }
  const token = req.server.jwt.sign({ 
    id: client.id,
    name: client.name,
    email: client.email,
    phone: client.phone,
    address: client.address,
    orders: client.orders,
   }, "1h");
  reply.send({ clientId:client.id,token });
}




export async function createClientController(req, reply) {
  const client = await createClient(req.server.prisma, req.body);
  reply.code(201).send(client);
}


export async function updateClientInfosController(req,reply){
  // console.log(...req.body);
  const client = await req.server.prisma.client.update({
    where:{id:req.user.id},
    data:{
      ...req.body
    }
  });

  reply.code(201).send(client);
}



export async function getClientsController(req, reply) {
  const clients = await getClients(req.server.prisma, req.query);
  reply.send(clients);
}

export async function getClientController(req, reply) {
  const client = await getClient(req.server.prisma, req.params.id);
  reply.send(client);
}

export async function updateClientController(req, reply) {
  const client = await updateClient(req.server.prisma, req.params.id, req.body);
  reply.send(client);
}

export async function deleteClientController(req, reply) {
  await deleteClient(req.server.prisma, req.params.id);
  reply.code(204).send();
}