import { pipelineService } from "../services/pipeline_service";

export async function compressController(req: any, reply: any) {
  const result = await pipelineService(req.body);
  return reply.status(200).send(result);
}
