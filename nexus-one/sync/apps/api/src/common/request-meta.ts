import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';

export interface RequestMeta {
  ip: string;
  userAgent: string;
}

export function requestMeta(request: FastifyRequest): RequestMeta {
  return { ip: request.ip, userAgent: String(request.headers['user-agent'] ?? '').slice(0, 512) };
}

export const Meta = createParamDecorator((_: unknown, context: ExecutionContext) =>
  requestMeta(context.switchToHttp().getRequest<FastifyRequest>()),
);
