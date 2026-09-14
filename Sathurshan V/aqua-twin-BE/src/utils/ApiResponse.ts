import { Response } from 'express';

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: string;
  details?: unknown;
}

export function success<T>(res: Response, data: T, message?: string, statusCode = 200): void {
  res.status(statusCode).json({
    success: true,
    data,
    message,
  } as ApiSuccessResponse<T>);
}

export function error(res: Response, message: string, statusCode = 500, details?: unknown): void {
  res.status(statusCode).json({
    success: false,
    error: message,
    details,
  } as ApiErrorResponse);
}
