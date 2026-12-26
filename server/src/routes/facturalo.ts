import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission, type AuthRequest } from '../middleware/auth.js';

const router = Router();

/**
 * Proxy seguro en backend hacia Facturalo.pe API v3 (https://docs.facturalo.pe/)
 * Consulta DNI (8 dígitos) o RUC (11 dígitos) usando el token guardado en ApiConnection del tenant.
 * Nunca expone el token al frontend.
 */
router.get(
  '/lookup',
  requireAuth,
  requirePermission('clientes.crear', 'clientes.editar', 'clientes.ver', 'actas.crear', 'actas.editar'),
  async (req: AuthRequest, res) => {
    const tenantId = req.user!.tenantId;
    const rawDoc = String(req.query.doc ?? '').replace(/\D/g, '');

    if (rawDoc.length !== 8 && rawDoc.length !== 11) {
      res.status(400).json({ error: 'Ingresa un DNI válido de 8 dígitos o un RUC de 11 dígitos.' });
      return;
    }

    const docType = rawDoc.length === 8 ? 'DNI' : 'RUC';

    // Buscar conexión activa de facturalo.pe para este tenant
    const conn = await prisma.apiConnection.findFirst({
      where: {
        tenantId,
        isActive: true,
        OR: [
          { provider: { contains: 'facturalo', mode: 'insensitive' } },
          { name: { contains: 'facturalo', mode: 'insensitive' } },
          { baseUrl: { contains: 'facturalo.pe', mode: 'insensitive' } },
        ],
      },
      orderBy: { updatedAt: 'desc' },
    });

    if (!conn || !conn.apiKey) {
      res.status(400).json({
        error:
          'No hay una conexión activa de Facturalo.pe con API Token configurado. Ve a Configuración → Conexiones API y agrega tu token de facturalo.pe.',
        code: 'MISSING_FACTURALO_CONFIG',
      });
      return;
    }

    const baseUrl = (conn.baseUrl || 'https://api.facturalo.pe/api/v3').replace(/\/+$/, '');
    const endpoint =
      docType === 'DNI'
        ? `${baseUrl}/consulta/dni/${rawDoc}`
        : `${baseUrl}/consulta/ruc/${rawDoc}`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      // Facturalo.pe API v3 acepta el token en Authorization (si el usuario no puso Bearer, probar directo primero)
      const token = conn.apiKey.trim();
      const response = await fetch(endpoint, {
        method: 'GET',
        headers: {
          Authorization: token.startsWith('Bearer ') ? token : `Bearer ${token}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const json = (await response.json().catch(() => ({}))) as any;

      if (!response.ok || json?.success === false) {
        res.status(response.status === 404 ? 404 : 502).json({
          error:
            json?.message ||
            `Facturalo.pe respondió con error (${response.status}). Verifica tu token y el número de documento.`,
        });
        return;
      }

      const d = json?.data ?? json;

      if (docType === 'DNI') {
        const fullName =
          d.nombre_completo ||
          [d.nombres, d.apellido_paterno, d.apellido_materno].filter(Boolean).join(' ').trim();
        const address = d.direccion || '';
        const fullAddress = d.direccion_completa || address;
        const district = d.distrito || '';
        const city = [d.departamento, d.provincia].filter(Boolean).join(' - ') || d.provincia || d.departamento || '';

        res.json({
          ok: true,
          docType: 'DNI',
          clientType: 'Persona Natural',
          docNumber: rawDoc,
          name: fullName,
          address: address || fullAddress,
          fullAddress,
          city,
          neighborhood: district,
          department: d.departamento || '',
          province: d.provincia || '',
          district,
          ubigeo: d.ubigeo_reniec || d.ubigeo_sunat || '',
          status: 'ACTIVO',
          raw: d,
        });
        return;
      }

      // RUC
      const fullName = d.nombre_o_razon_social || d.razon_social || '';
      const address = d.direccion || '';
      const fullAddress = d.direccion_completa || address;
      const district = d.distrito || '';
      const city = [d.departamento, d.provincia].filter(Boolean).join(' - ') || d.provincia || d.departamento || '';

      res.json({
        ok: true,
        docType: 'RUC',
        clientType: 'Empresa',
        docNumber: rawDoc,
        name: fullName,
        address: address || fullAddress,
        fullAddress,
        city,
        neighborhood: district,
        department: d.departamento || '',
        province: d.provincia || '',
        district,
        ubigeo: d.ubigeo_sunat || '',
        status: d.estado || 'ACTIVO',
        condition: d.condicion || '',
        raw: d,
      });
    } catch (err) {
      res.status(504).json({
        error:
          err instanceof Error && err.name === 'AbortError'
            ? 'Tiempo de espera agotado al consultar Facturalo.pe.'
            : 'No se pudo conectar con Facturalo.pe. Revisa la URL base o tu conexión a internet.',
      });
    }
  },
);

export default router;
