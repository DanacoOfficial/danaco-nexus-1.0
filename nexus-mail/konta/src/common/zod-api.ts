import { applyDecorators, type PipeTransform } from '@nestjs/common';
import { ApiBody, ApiResponse } from '@nestjs/swagger';
import { z, type ZodType } from 'zod';

/** Validates a request part with a zod schema; failures become RFC 9457 `validation_failed`. */
export class ZodPipe<T extends ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    return this.schema.parse(value);
  }
}

function jsonSchema(schema: ZodType): Record<string, unknown> {
  return z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' });
}

/** Documents the request body in OpenAPI from the same zod schema that validates it. */
export const ZodBody = (schema: ZodType) => ApiBody({ schema: jsonSchema(schema) });

export const ZodResponse = (status: number, description: string, schema?: ZodType) =>
  applyDecorators(ApiResponse({ status, description, ...(schema ? { schema: jsonSchema(schema) } : {}) }));
