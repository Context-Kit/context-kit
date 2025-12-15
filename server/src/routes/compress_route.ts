import { FastifyInstance } from "fastify";
import { compressController } from "../controllers/compress_controller";
import { compressSchema } from "../schemas/compress_schema";

export default async function (app: FastifyInstance) {
  app.post("/api/v1/compress", { schema: compressSchema }, compressController);
}
