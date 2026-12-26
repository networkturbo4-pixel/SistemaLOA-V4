#!/usr/bin/env bash
set -euo pipefail

# Actualización segura en producción (VPS / cPanel)
# Actualiza el código desde GitHub SIN borrar server/.env ni datos de PostgreSQL.

BRANCH="${GITHUB_BRANCH:-cpanel-mysql}"

echo "=========================================="
echo " Actualizando SISTEMA LOA V4 (${BRANCH})"
echo "=========================================="

if [ ! -d ".git" ]; then
  echo "ERROR: Este directorio no es un repositorio Git."
  exit 1
fi

echo "[1/5] Descargando últimos cambios desde GitHub..."
git fetch origin "$BRANCH"
git pull --ff-only origin "$BRANCH"

echo "[2/5] Instalando dependencias de servidor y cliente..."
npm ci --prefix server --include=dev
npm ci --prefix client --include=dev

echo "[3/5] Generando cliente Prisma y aplicando cambios de esquema (sin borrar datos)..."
npm run db:generate
npm run db:push

echo "[4/5] Compilando backend y frontend..."
npm run build

echo "[5/5] Listo."
echo "Si usas PM2, reinicia con: pm2 restart sistema-loa-v4"
echo "Si usas cPanel Node.js App, pulsa 'Restart' en el panel."
