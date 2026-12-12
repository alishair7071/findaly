import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { BadInput } from '../utils/text.js';

/** An error whose message is safe to show to the user. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Turns every error into a short message. Unexpected ones are logged and never shown. */
export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
  } else if (error instanceof BadInput) {
    res.status(400).json({ error: error.message });
  } else if (error instanceof z.ZodError || (error as { type?: string }).type?.startsWith('entity.')) {
    res.status(400).json({ error: 'Some of the information sent was not valid.' });
  } else {
    console.error(error);
    res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
  }
}
