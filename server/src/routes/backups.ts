import { Router } from 'express';
import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prisma } from '../lib/prisma.js';
import { isPlatformSuperAdmin, requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';

let updateInProgress = false;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../..');

const router = Router();
const APP_VERSION = '4.2.23';
const DEFAULT_GITHUB_REPO = 'networkturbo4-pixel/SistemaLOA-V4';
const DEFAULT_GITHUB_BRANCH = 'cpanel-mysql';

function getUpdateConfig() {
  const repo = (process.env.GITHUB_REPO || DEFAULT_GITHUB_REPO).trim();
  const branch = (process.env.GITHUB_BRANCH || DEFAULT_GITHUB_BRANCH).trim();
  const token = (process.env.GITHUB_TOKEN || '').trim();
  return { repo, branch, token };
}

function getLocalCommit(): string | null {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

function getLocalCommitMeta(): { message: string; author: string; date: string | null } {
  try {
    const out = execFileSync('git', ['log', '-1', '--pretty=%s|||%an|||%aI'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const [message, author, date] = out.split('|||');
    return { message: message || '', author: author || '', date: date || null };
  } catch {
    return { message: '', author: '', date: null };
  }
}

router.get('/', requireAuth, requirePermission('backups.gestionar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const { repo, branch } = getUpdateConfig();
  const localMeta = getLocalCommitMeta();
  const logs = await prisma.backupLog.findMany({
    where: { tenantId },
    orderBy: { createdAt: 'desc' },
    take: 25,
  });

  res.json({
    version: APP_VERSION,
    channel: 'Stable',
    repo,
    branch,
    localCommit: getLocalCommit(),
    localMessage: localMeta.message,
    localAuthor: localMeta.author,
    localDate: localMeta.date,
    lastCheckedAt: new Date().toISOString(),
    updateAvailable: false,
    logs,
  });
});

router.post('/check-update', requireAuth, requirePermission('backups.gestionar'), async (req: AuthRequest, res) => {
  if (!(await isPlatformSuperAdmin(req))) {
    res.status(403).json({ error: 'Solo el Super Administrador de la plataforma puede consultar actualizaciones del servidor.' });
    return;
  }
  const { repo, branch, token } = getUpdateConfig();
  const localCommit = getLocalCommit();

  try {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'SISTEMA-LOA-V4-Updater',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(
      `https://api.github.com/repos/${repo}/commits/${encodeURIComponent(branch)}`,
      { headers, signal: AbortSignal.timeout(10000) },
    );

    if (!response.ok) {
      res.status(502).json({
        error: `No se pudo consultar GitHub (${response.status}). Verifica GITHUB_REPO, GITHUB_BRANCH y GITHUB_TOKEN si el repo es privado.`,
      });
      return;
    }

    const data = (await response.json()) as {
      sha?: string;
      html_url?: string;
      commit?: {
        message?: string;
        author?: { date?: string; name?: string };
      };
    };

    const remoteCommit = data.sha || null;
    const updateAvailable = Boolean(localCommit && remoteCommit && localCommit !== remoteCommit);
    const compareUrl =
      localCommit && remoteCommit && localCommit !== remoteCommit
        ? `https://github.com/${repo}/compare/${localCommit.slice(0, 7)}...${remoteCommit.slice(0, 7)}`
        : `https://github.com/${repo}/commits/${branch}`;

    res.json({
      version: APP_VERSION,
      repo,
      branch,
      localCommit,
      remoteCommit,
      remoteMessage: data.commit?.message?.split('\n')[0] || '',
      remoteDate: data.commit?.author?.date || null,
      remoteAuthor: data.commit?.author?.name || '',
      updateAvailable,
      compareUrl,
      commitUrl: data.html_url || `https://github.com/${repo}`,
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    res.status(502).json({
      error:
        err instanceof Error
          ? `Error al verificar actualizaciones en GitHub: ${err.message}`
          : 'Error al verificar actualizaciones en GitHub.',
    });
  }
});

router.post('/apply-update', requireAuth, requirePermission('backups.gestionar'), async (req: AuthRequest, res) => {
  if (!(await isPlatformSuperAdmin(req))) {
    res.status(403).json({ error: 'Solo el Super Administrador de la plataforma puede actualizar el servidor.' });
    return;
  }
  if (updateInProgress) {
    res.status(409).json({ error: 'Ya hay una actualización en curso. Espera a que termine.' });
    return;
  }

  const { branch } = getUpdateConfig();
  const scriptPath = path.join(REPO_ROOT, 'scripts', 'update-production.sh');

  if (!fs.existsSync(scriptPath)) {
    res.status(404).json({ error: 'No se encontró scripts/update-production.sh en el servidor.' });
    return;
  }

  updateInProgress = true;
  execFile(
    'bash',
    [scriptPath],
    {
      cwd: REPO_ROOT,
      env: { ...process.env, GITHUB_BRANCH: branch },
      timeout: 5 * 60 * 1000,
      maxBuffer: 4 * 1024 * 1024,
    },
    (err, stdout, stderr) => {
      updateInProgress = false;
      if (err) {
        res.status(500).json({
          error: 'Error al aplicar la actualización en el servidor.',
          output: `${stdout}\n${stderr}`.trim().slice(-2000),
        });
        return;
      }

      // Asegurar archivo tmp/restart.txt para Phusion Passenger (cPanel)
      try {
        const tmpDir = path.join(REPO_ROOT, 'tmp');
        fs.mkdirSync(tmpDir, { recursive: true });
        fs.writeFileSync(path.join(tmpDir, 'restart.txt'), `${new Date().toISOString()}\n`, 'utf8');
      } catch {
        // Ignorar si no tiene permisos sobre tmp
      }

      res.json({
        ok: true,
        message: 'Actualización aplicada. El servidor Node.js se está reiniciando automáticamente.',
        output: `${stdout}\n${stderr}`.trim().slice(-2000),
      });
    },
  );
});

router.post('/export', requireAuth, requirePermission('backups.gestionar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const [tenant, settings, roles, users, apiConnections] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId } }),
    prisma.workspaceSettings.findUnique({ where: { tenantId } }),
    prisma.roleDefinition.findMany({ where: { tenantId } }),
    prisma.user.findMany({
      where: { tenantId },
      select: { id: true, name: true, email: true, title: true, role: true, isActive: true },
    }),
    prisma.apiConnection.findMany({
      where: { tenantId },
      select: { name: true, provider: true, baseUrl: true, isActive: true },
    }),
  ]);

  const payload = {
    meta: {
      system: 'SISTEMA LOA V4',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      tenantSlug: tenant?.slug,
    },
    tenant: tenant
      ? {
          name: tenant.name,
          ruc: tenant.ruc,
          address: tenant.address,
          phone: tenant.phone,
          whatsapp: tenant.whatsapp,
          currency: tenant.currency,
          planName: tenant.planName,
        }
      : null,
    settings: settings
      ? {
          name: settings.name,
          tagline: settings.tagline,
          theme: settings.theme,
          accentColor: settings.accentColor,
          pauseNotifications: settings.pauseNotifications,
        }
      : null,
    roles: roles.map((r) => ({
      name: r.name,
      description: r.description,
      permissions: r.permissions,
      isSystem: r.isSystem,
    })),
    users,
    apiConnections,
  };

  const json = JSON.stringify(payload, null, 2);
  const filename = `backup-${tenant?.slug || 'tenant'}-${new Date().toISOString().slice(0, 10)}.json`;

  await prisma.backupLog.create({
    data: {
      tenantId,
      filename,
      type: 'EXPORT',
      sizeBytes: Buffer.byteLength(json, 'utf8'),
      createdBy: req.user!.email,
    },
  });

  res.json({ filename, payload });
});

router.post('/restore', requireAuth, requirePermission('backups.gestionar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const { filename, payload } = req.body as { filename?: string; payload?: any };

  if (!payload || typeof payload !== 'object') {
    res.status(400).json({ error: 'Archivo de backup inválido.' });
    return;
  }

  if (payload.tenant?.name) {
    await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        name: String(payload.tenant.name),
        ruc: payload.tenant.ruc ?? '',
        address: payload.tenant.address ?? '',
        phone: payload.tenant.phone ?? '',
        whatsapp: payload.tenant.whatsapp ?? '',
        currency: payload.tenant.currency ?? 'USD',
      },
    });
  }

  if (payload.settings) {
    await prisma.workspaceSettings.upsert({
      where: { tenantId },
      update: {
        name: payload.settings.name ?? payload.tenant?.name ?? 'LOA Workspace',
        tagline: payload.settings.tagline ?? '',
        theme: payload.settings.theme ?? 'light',
        accentColor: payload.settings.accentColor ?? '#2563EB',
        pauseNotifications: Boolean(payload.settings.pauseNotifications),
      },
      create: {
        tenantId,
        name: payload.settings.name ?? 'LOA Workspace',
        tagline: payload.settings.tagline ?? '',
        theme: payload.settings.theme ?? 'light',
        accentColor: payload.settings.accentColor ?? '#2563EB',
      },
    });
  }

  if (Array.isArray(payload.roles)) {
    for (const r of payload.roles) {
      if (!r?.name) continue;
      await prisma.roleDefinition.upsert({
        where: { tenantId_name: { tenantId, name: String(r.name) } },
        update: {
          description: String(r.description ?? ''),
          permissions: Array.isArray(r.permissions) ? r.permissions : [],
        },
        create: {
          tenantId,
          name: String(r.name),
          description: String(r.description ?? ''),
          permissions: Array.isArray(r.permissions) ? r.permissions : [],
          isSystem: Boolean(r.isSystem),
        },
      });
    }
  }

  const sizeBytes = Buffer.byteLength(JSON.stringify(payload), 'utf8');
  await prisma.backupLog.create({
    data: {
      tenantId,
      filename: filename || 'restore-manual.json',
      type: 'RESTORE',
      sizeBytes,
      createdBy: req.user!.email,
    },
  });

  res.json({ ok: true, message: 'Backup restaurado correctamente en este tenant.' });
});

router.delete('/:id', requireAuth, requirePermission('backups.gestionar'), async (req: AuthRequest, res) => {
  const tenantId = req.user!.tenantId;
  const id = String(req.params.id);
  const deleted = await prisma.backupLog.deleteMany({ where: { id, tenantId } });
  if (deleted.count === 0) {
    res.status(404).json({ error: 'Backup no encontrado.' });
    return;
  }
  res.json({ ok: true });
});

router.get('/changelog', requireAuth, requirePermission('backups.gestionar'), async (_req: AuthRequest, res) => {
  const { branch, repo } = getUpdateConfig();
  try {
    const out = execFileSync('git', ['log', '-n', '30', '--pretty=%h|||%H|||%s|||%an|||%aI'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();

    const commits = out
      ? out.split('\n').map((line) => {
          const [shortHash, hash, message, author, date] = line.split('|||');
          return {
            shortHash: shortHash || '',
            hash: hash || '',
            message: message || '',
            author: author || '',
            date: date || null,
            url: hash ? `https://github.com/${repo}/commit/${hash}` : '',
          };
        })
      : [];

    res.json({ version: APP_VERSION, branch, repo, commits });
  } catch {
    res.json({ version: APP_VERSION, branch, repo, commits: [] });
  }
});

export default router;
