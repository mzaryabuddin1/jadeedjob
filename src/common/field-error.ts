import { BadRequestException } from '@nestjs/common';

export type FieldError = { field: string; message: string };

/** 400 whose `errors` array names the field. The exception filter copies it through. */
export function validationFailed(errors: FieldError[]): never {
  throw new BadRequestException({
    message: 'Validation failed',
    errors,
  });
}
