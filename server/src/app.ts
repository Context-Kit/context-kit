import Fastify from "fastify";
import compressRoute from "./routes/compress_route";
import { apiKeyAuth } from "./middleware/apiKeyAuth";

export async function createApp() {
  const app = Fastify();

  app.addHook("preHandler", apiKeyAuth);
  app.register(compressRoute);

  return app;
}
