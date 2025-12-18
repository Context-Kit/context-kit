import { FastifyInstance } from "fastify";
import { compressController } from "../controllers/compress_controller";
import { compressSchema } from "../schemas/compress_schema";
import { rateLimit } from "../middleware/rateLimit";

export default async function compressRoute(app: FastifyInstance) {
  app.post(
    "/api/v1/compress",
    {
      schema: compressSchema,
      preHandler: [rateLimit],
    },
    compressController
  );
}
