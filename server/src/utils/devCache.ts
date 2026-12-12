import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';

const folder = fileURLToPath(new URL('../../.cache/', import.meta.url));
const isOn = !env.production && !process.env.VITEST;
const fileFor = (key: string) => `${folder}${createHash('sha256').update(key).digest('hex').slice(0, 32)}.json`;

/** While developing, repeated requests come from disk, so testing does not use up credits or free LLM limits. */
export async function readCache<T>(key: string): Promise<T | undefined> {
  if (!isOn) return undefined;
  try {
    return JSON.parse(await readFile(fileFor(key), 'utf8')) as T;
  } catch {
    return undefined;
  }
}

export async function writeCache(key: string, value: unknown): Promise<void> {
  if (!isOn) return;
  await mkdir(folder, { recursive: true });
  await writeFile(fileFor(key), JSON.stringify(value));
}
