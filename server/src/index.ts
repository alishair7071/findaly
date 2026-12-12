import { app } from './app.js';
import { env } from './config/env.js';
import { providers } from './services/llm.js';
import { loginEnabled } from './database/client.js';

app.listen(env.port, () => {
  console.log(`Findaly API on http://localhost:${env.port}`);
  console.log(`  Olostep: ${env.olostepKey ? 'ready' : 'key missing'}`);
  console.log(`  LLMs:    ${providers.map((p) => `${p.name} (${p.modelId})`).join(', ') || 'no key yet'}`);
  console.log(`  Login:   ${loginEnabled ? 'ready' : 'off, guest mode only'}`);
});
