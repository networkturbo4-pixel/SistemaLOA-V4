# SISTEMA LOA V4

Plataforma SaaS **multi-tenant** construida con **TypeScript**, **React 19 + Vite**, **Tailwind CSS v4**, **HeroUI v3**, **Framer Motion**, **Node.js (Express 5)** y **PostgreSQL (Prisma ORM)**.

## Características principales
- **Arquitectura Multi-Tenant estricta** ([.agent/rules/multi-tenant.md](.agent/rules/multi-tenant.md)): aislamiento por `tenantId` en esquema Prisma, JWT/cookie `HttpOnly` y todas las rutas de API.
- **Autenticación y RBAC real:** middleware `requirePermission(...)` en Express, `permissions[]` en `/api/auth/me` y ocultamiento dinámico de pestañas/acciones en el frontend.
- **Administración de tenants:** cambiar entre tenants con un clic, editar nombre/RUC y crear nuevos tenants aislados.
- **Perfil personal:** edición en **off-canvas derecho** (foto de perfil, nombre, correo y cargo).
- **Configuración (6 pestañas aisladas por tenant):**
  1. **Datos empresariales:** Favicon, logo claro y logo oscuro (Drag & Drop), nombre, RUC, dirección, teléfono, WhatsApp y moneda del tenant.
  2. **Personalización:** Paleta independiente **Modo claro / Modo oscuro** con selector **Material Design 3** (botones, texto botón, texto, fondo, fondo cards, borde cards y estilo de borde), tipografía, tamaño, **6 estilos de botones**, **4 estilos de selector de tema**, **4 estilos de selectores globales**, **6 estilos de modales + posición**, **6 estilos de toast + posición**, **6 estilos de tablas responsive en card**, **6 estilos de calendario y fechas global**, **6 estilos de sidebar** y **6 estilos de chat**.
  3. **Usuarios:** Buscador AJAX en vivo, tabla sincronizada con el estilo global, formulario completo de 3 secciones (Personal & Contacto, Cargo/Remuneración/Horario con días interactivos, Expediente Laboral/Pensión) y calendario global.
  4. **Roles y RBAC:** Matriz visual agrupada por módulo con buscador y barra de cobertura.
  5. **Conexiones API:** Gestión de integraciones con prueba de conectividad.
  6. **Actualización y Backup:** Exportar/restaurar backup JSON por tenant e historial.
- **Producción en un solo proceso Node:** Express sirve `client/dist` automáticamente cuando está compilado (ideal para VPS o cPanel).

---

## Instalación local

1. Configura [server/.env](server/.env) copiando `server/.env.example`:
   ```env
   DATABASE_URL="postgresql://postgres:TU_CONTRASENA@localhost:5432/sistema_loa_v4?schema=public"
   ```
2. Crea tablas y datos demo:
   ```powershell
   npm run db:setup
   ```
3. Inicia desarrollo (API + Web):
   ```powershell
   npm run dev
   ```
   - **Web:** http://localhost:5173
   - **API:** http://localhost:4000
   - **Cuenta demo:** `admin@sistemaloa.com` / `Admin123!`

---

## Despliegue en producción (VPS / cPanel)

```bash
npm run db:generate
npm run db:push
npm run build
NODE_ENV=production npm start
```
Un único proceso Node.js sirve tanto la API (`/api/*`) como el frontend compilado (`client/dist`).

### Actualizaciones desde GitHub

El repositorio está configurado en `networkturbo4-pixel/SistemaLOA-V4` (rama `main`). Puedes configurar estas variables opcionales en `server/.env`:

```env
GITHUB_REPO="networkturbo4-pixel/SistemaLOA-V4"
GITHUB_BRANCH="main"
GITHUB_TOKEN="" # Solo si el repositorio pasa a ser privado
```

- **Verificar actualizaciones:** desde **Configuración → Actualización y Backup → Verificar**.
- **Aplicar actualización en producción (sin perder datos ni `.env`):**
  ```bash
  bash scripts/update-production.sh
  ```
