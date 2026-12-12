import type { Request } from 'express';
import { founderFromToken } from '../database/founders.js';
import { HttpError } from './errors.js';

/** Who is asking. A missing token means guest; a wrong one is an error. */
export async function founderOf(req: Request): Promise<string | null> {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const id = await founderFromToken(token);
  if (!id) throw new HttpError(401, 'Your login has expired. Please log in again.');
  return id;
}

export async function requireFounder(req: Request): Promise<string> {
  const id = await founderOf(req);
  if (!id) throw new HttpError(401, 'Please log in first.');
  return id;
}
