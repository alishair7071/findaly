/** Runs one real search and saves it as the demo: npm run save-demo -- olostep.com */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { DEMO_ID, demoFile } from '../src/pipeline/demo.js';
import { newRun, startRun } from '../src/pipeline/run.js';
import { cleanWebsite } from '../src/utils/text.js';

const run = newRun({ website: cleanWebsite(process.argv[2] ?? ''), details: null }, null);
await startRun(run);
while (run.status === 'running') await wait(1000);
if (run.status === 'failed') throw new Error(run.error ?? 'The search failed.');

mkdirSync(dirname(demoFile), { recursive: true });
writeFileSync(demoFile, JSON.stringify({ ...run, id: DEMO_ID }, null, 1));
console.log(`Saved ${run.customers.filter((customer) => customer.status === 'kept').length} customers to ${demoFile}`);
process.exit(0);
