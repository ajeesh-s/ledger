// apps/api/src/plugins/error-handler.ts
import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";

export function errorHandler(
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply,
): void {
  const statusCode = error.statusCode ?? 500;

  console.error(`❌ API Error [${request.method} ${request.url}] Status ${statusCode}:`, error);

  reply.status(statusCode).send({
    error: {
      code: error.code ?? "INTERNAL_ERROR",
      message: error.message || "An unexpected error occurred.",
    },
  });
}
