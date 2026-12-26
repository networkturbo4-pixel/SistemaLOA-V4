// Punto de entrada compatible con cPanel (Phusion Passenger / Setup Node.js App)
// Carga variables de entorno de server/.env y arranca el servidor ESM compilado.
const fs = require('node:fs');
const path = require('node:path');

const serverEnvPath = path.resolve(__dirname, 'server', '.env');
if (fs.existsSync(serverEnvPath)) {
  const lines = fs.readFileSync(serverEnvPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

import('./server/dist/index.js').catch((err) => {
  console.error('[cPanel Startup Error]', err);
  process.exit(1);
});
