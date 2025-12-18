import { FastifyRequest, FastifyReply } from "fastify";
import { pipelineService, PipelineInput } from "../services/pipeline_service";
import { errorHandler } from "../utils/error";
import logger from "../config/logger";

export async function compressController(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const requestId = (request.id || Math.random().toString(36)).substring(2, 10);

  logger.info(
    {
      requestId,
      method: request.method,
      url: request.url,
      ip: request.ip,
    },
    "Compress request received"
  );

  try {
    const body = request.body as PipelineInput;

    const result = await pipelineService(body);

    logger.info(
      {
        requestId,
        tokensBefore: result.tokens_before,
        tokensAfter: result.tokens_after,
        reductionPercent: result.token_reduction_percent,
      },
      "Compress request completed"
    );

    return reply.status(200).send(result);
  } catch (error: any) {
    logger.error(
      {
        requestId,
        error: error.message,
        stack: error.stack,
      },
      "Compress request failed"
    );

    return errorHandler(error, reply);
  }
}
