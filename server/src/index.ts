import { createApp } from "./app";

const app = await createApp();

try {
  await app.listen({ port: 3000 });
  app.log.info("Server listening on port 3000");
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
