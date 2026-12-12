import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Run } from '../types.js';

/** A real finished search that opens at once, without using any credits. Made by `npm run save-demo`. */
export const DEMO_ID = 'demo';
export const demoFile = fileURLToPath(new URL('../../demo/search.json', import.meta.url));

const saved: Run | null = existsSync(demoFile) ? JSON.parse(readFileSync(demoFile, 'utf8')) : null;

/** A fresh copy every time, so one visitor can never change it for another. */
export const demoRun = (): Run | null => structuredClone(saved);
export const isDemo = (run: Run) => run.id === DEMO_ID;
