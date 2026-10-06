import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { ApiBody, ApiQuery } from '@nestjs/swagger';
import { z } from 'zod';
import type { ServiceRequest } from './service-auth.js';

/** Validates untrusted input; a failure becomes a 400 Problem Details response with field pointers. */
export function parse<Schema extends z.ZodType>(schema: Schema, value: unknown): z.output<Schema> {
  return schema.parse(value);
}

type JsonSchema = Record<string, unknown>;

export function jsonSchema(schema: z.ZodType): JsonSchema {
  return z.toJSONSchema(schema, { target: 'draft-2020-12', io: 'input', unrepresentable: 'any' });
}

/** Documents a request body with the same zod schema that validates it. */
export function BodySchema(schema: z.ZodType): MethodDecorator {
  return ApiBody({ schema: jsonSchema(schema) as never });
}

export function QuerySchema(schema: z.ZodObject): MethodDecorator {
  const decorators = Object.entries(schema.shape).map(([name, field]) =>
    ApiQuery({
      name,
      required: !(field as z.ZodType).safeParse(undefined).success,
      schema: jsonSchema(field as z.ZodType) as never,
    }),
  );
  return (target, key, descriptor) => {
    for (const decorator of decorators) decorator(target, key, descriptor);
  };
}

/** The person on whose behalf the calling service acts, as accepted by ServiceTokenGuard. */
export const Actor = createParamDecorator((_data: unknown, context: ExecutionContext): string =>
  String(context.switchToHttp().getRequest<ServiceRequest>().actor),
);
