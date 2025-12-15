export async function apiKeyAuth(req: any, reply: any) {
  if (!req.headers["x-api-key"]) {
    return reply.status(401).send({ error: "Unauthorized" });
  }
}
