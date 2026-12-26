# Regla Multi-Tenant — SISTEMA LOA V4

Esta regla es obligatoria para cualquier nuevo módulo, tabla, endpoint o consulta que se agregue al sistema.

## 1. Modelo de Aislamiento (Shared Database, Shared Schema)
- Cada empresa / cliente / espacio de trabajo es un **`Tenant`** con un `id` único (`cuid`) y un `slug` único.
- Toda tabla de negocio **debe** incluir:
  ```prisma
  tenantId String
  tenant   Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@index([tenantId])
  ```
- Nunca se crean tablas de dominio sin `tenantId` (la única excepción es `Tenant` mismo).

## 2. Identidad y Contexto en Backend
- El token JWT (`AuthPayload`) y la cookie `HttpOnly` (`loa_token`) **siempre** contienen `{ userId, tenantId, email, role }`.
- El middleware `requireAuth` extrae `req.user.tenantId`.
- **Prohibido** confiar en un `tenantId` enviado desde el body, query string o headers del cliente para operaciones de lectura/escritura. Siempre se toma de `req.user.tenantId`.

## 3. Reglas de Consultas Prisma
- **`findMany` / `findFirst` / `count` / `aggregate`:** siempre incluir `where: { tenantId: req.user!.tenantId, ... }`.
- **`create` / `createMany`:** siempre inyectar `tenantId: req.user!.tenantId`.
- **`update` / `delete`:** usar `updateMany` / `deleteMany` filtrando por `{ id, tenantId }` o verificar primero con `findFirst({ where: { id, tenantId } })` antes de mutar.
- **Unicidad por tenant:** usar `@@unique([tenantId, campo])` en lugar de `@unique` global cuando el dato pueda repetirse entre empresas (ej. códigos, nombres de rol, folios).

## 4. Resolución del Tenant en Frontend / API
- En el login/registro se resuelve el `Tenant` automáticamente:
  - Si es un registro nuevo sin `tenantSlug`, se crea un nuevo `Tenant` con su `WorkspaceSettings` inicial y el usuario nace como `ADMIN` de ese tenant.
  - Si es login, el usuario solo pertenece a su `tenantId` y la sesión queda aislada a ese espacio.
- En el frontend no se mezclan estados de distintos tenants; al cerrar sesión se limpia el estado en memoria.

## 5. Checklist para Nuevos Módulos
- [ ] El modelo en `server/prisma/schema.prisma` tiene `tenantId` + relación a `Tenant` + `@@index([tenantId])`.
- [ ] Todas las rutas Express usan `requireAuth` y filtran/escriben con `req.user!.tenantId`.
- [ ] No se acepta `tenantId` arbitrario desde `req.body` ni `req.query`.
- [ ] Los índices únicos de negocio son compuestos (`@@unique([tenantId, ...])`).
