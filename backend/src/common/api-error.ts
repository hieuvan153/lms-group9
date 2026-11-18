import { HttpException } from '@nestjs/common';

export class ApiError extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    message: string,
  ) {
    super(message, status);
  }
}

export const notAllowed = () => new ApiError(403, 'not_allowed', 'Not allowed');
export const notFound = () => new ApiError(404, 'not_found', 'Not found');
export const ruleRefused = (code: string, message: string) => new ApiError(409, code, message);
export const unprocessable = (code: string, message: string) => new ApiError(422, code, message);
