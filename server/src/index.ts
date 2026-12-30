import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prisma } from './lib/prisma.js';
import { httpCompression } from './middleware/compress.js';
import { securityHeaders } from './middleware/security.js';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import settingsRoutes from './routes/settings.js';
import userRoutes from './routes/users.js';
import roleRoutes from './routes/roles.js';
import connectionRoutes from './routes/connections.js';
import backupRoutes from './routes/backups.js';
import tenantRoutes from './routes/tenants.js';
import serviceRoutes from './routes/services.js';
import clientRoutes from './routes/clients.js';
import installationRoutes from './routes/installations.js';
import inventoryRoutes from './routes/inventory.js';
import inventoryRequestsRoutes from './routes/inventoryRequests.js';
import facturaloRoutes from './routes/facturalo.js';
import octuviaRoutes from './routes/octuvia.js';
import publicDocsRoutes from './routes/publicDocs.js';
import portalRoutes from './routes/portal.js';
import networkRoutes from './routes/network.js';
import mapsRoutes from './routes/maps.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 4000;
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

app.use(securityHeaders);
app.use(
  cors({
    origin: CORS_ORIGIN,
    credentials: true,
  }),
);
app.use(
  express.json({
    limit: '5mb',
    verify: (req: express.Request & { rawBody?: string }, _res, buf) => {
      // Solo copiar rawBody en el webhook de Octuvia (ahorra memoria en el resto de peticiones)
      if (req.originalUrl && req.originalUrl.startsWith('/api/octuvia/webhook')) {
        req.rawBody = buf.toString('utf8');
      }
    },
  }),
);
app.use(cookieParser());
app.use(httpCompression);

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      ok: true,
      service: 'SISTEMA LOA V4 API',
      database: 'Base de datos conectada',
      multiTenant: true,
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      ok: false,
      service: 'SISTEMA LOA V4 API',
      database: 'Error de conexión a la base de datos.',
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/users', userRoutes);
app.use('/api/roles', roleRoutes);
app.use('/api/connections', connectionRoutes);
app.use('/api/backups', backupRoutes);
app.use('/api/tenants', tenantRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/installations', installationRoutes);
app.use('/api/inventory/requests', inventoryRequestsRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/facturalo', facturaloRoutes);
app.use('/api/octuvia', octuviaRoutes);
app.use('/api/public', publicDocsRoutes);
app.use('/api/portal', portalRoutes);
app.use('/api/network', networkRoutes);
app.use('/api/maps', mapsRoutes);

// En producción (VPS / cPanel), servir client/dist desde el mismo proceso Node.js
const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (process.env.NODE_ENV === 'production' || fs.existsSync(clientDistPath)) {
  if (fs.existsSync(clientDistPath)) {
    app.use(
      '/assets',
      express.static(path.join(clientDistPath, 'assets'), {
        maxAge: '1y',
        immutable: true,
        fallthrough: false,
      }),
    );
    app.use('/assets', (_err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      res.status(404).end();
    });
    app.use(
      express.static(clientDistPath, {
        maxAge: '1h',
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[API ERROR]', err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

app.listen(PORT, () => {
  console.log(`\n🚀 SISTEMA LOA V4 API (Multi-Tenant) corriendo en http://localhost:${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/api/health\n`);
});
