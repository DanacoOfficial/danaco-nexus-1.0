import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/** Network origin of a request as seen after trusted proxies (Express `trust proxy`). */
export interface RequestContext {
  ip: string;
  userAgent: string;
}

export function contextOf(request: Pick<Request, 'ip' | 'headers'>): RequestContext {
  const agent = request.headers['user-agent'];
  return {
    ip: request.ip ?? 'unknown',
    userAgent: (typeof agent === 'string' ? agent : 'unknown').slice(0, 512),
  };
}

export const Context = createParamDecorator((_data: unknown, execution: ExecutionContext): RequestContext =>
  contextOf(execution.switchToHttp().getRequest<Request>()),
);
