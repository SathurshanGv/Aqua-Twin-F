import { Request, Response, NextFunction } from 'express';

export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export function formatDate(date: Date): string {
  return date.toISOString();
}

export function parseTimestamp(ts: string | number | Date): Date {
  return new Date(ts);
}
