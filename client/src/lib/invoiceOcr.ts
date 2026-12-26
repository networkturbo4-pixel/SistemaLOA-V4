import { createWorker } from 'tesseract.js';

export interface ParsedInvoiceOcr {
  rawText: string;
  supplier: string;
  invoiceNo: string;
  date: string; // YYYY-MM-DD
  quantity: number | null;
  unitCost: number | null;
  total: number | null;
  ruc: string;
  confidence: number;
}

function parseAmount(raw: string): number | null {
  if (!raw) return null;
  // Normalizar separadores de miles y decimal (ej. 1,250.50 o 1.250,50 o 125.00)
  let clean = raw.replace(/[^\d.,]/g, '').trim();
  if (!clean) return null;

  const lastComma = clean.lastIndexOf(',');
  const lastDot = clean.lastIndexOf('.');

  if (lastComma > lastDot) {
    // Formato 1.250,50
    clean = clean.replace(/\./g, '').replace(',', '.');
  } else {
    // Formato 1,250.50
    clean = clean.replace(/,/g, '');
  }

  const num = Number.parseFloat(clean);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export function parseInvoiceText(text: string): Omit<ParsedInvoiceOcr, 'rawText' | 'confidence'> {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  // 1. RUC (11 dígitos en Perú, usualmente empieza con 10 o 20)
  const rucMatch = text.match(/\b((?:10|20)\d{9})\b/);
  const ruc = rucMatch?.[1] || '';

  // 2. N° Factura / Boleta / Recibo (ej. F001-002891, B001-123, E001-45, EB01-12)
  const invMatch =
    text.match(/\b([FBE][A-Z0-9]{2,3}\s*[-–]\s*\d{1,10})\b/i) ||
    text.match(/(?:FACTURA|BOLETA|RECIBO|COMPROBANTE|N[°º\.])\s*[:#]?\s*([A-Z0-9]{1,6}\s*[-–]\s*\d{1,10})/i);
  const invoiceNo = invMatch?.[1]?.replace(/\s+/g, '').toUpperCase() || '';

  // 3. Fecha (DD/MM/YYYY, DD-MM-YYYY o YYYY-MM-DD)
  let date = '';
  const isoDate = text.match(/\b(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/);
  const latamDate = text.match(/\b(0?[1-9]|[12]\d|3[01])[-/](0?[1-9]|1[0-2])[-/](20\d{2})\b/);
  if (isoDate) {
    const [, y, m, d] = isoDate;
    date = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  } else if (latamDate) {
    const [, d, m, y] = latamDate;
    date = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // 4. Proveedor (priorizar línea con razón social, si no primera línea alfabética larga)
  let supplier = '';
  const corpLine = lines.find((l) =>
    /\b(S\.?A\.?C\.?|S\.?R\.?L\.?|E\.?I\.?R\.?L\.?|S\.?A\.?|INC\.?|LTDA\.?|CORP\.?)\b/i.test(l) &&
    !/cliente|adquiriente|se[ñn]or/i.test(l),
  );
  if (corpLine) {
    supplier = corpLine.replace(/^(RAZ[OÓ]N\s*SOCIAL|PROVEEDOR|EMISOR)\s*[:\-]?\s*/i, '').trim();
  } else {
    const rsLine = lines.find((l) => /^(RAZ[OÓ]N\s*SOCIAL|PROVEEDOR|EMISOR)\s*[:\-]/i.test(l));
    if (rsLine) {
      supplier = rsLine.replace(/^(RAZ[OÓ]N\s*SOCIAL|PROVEEDOR|EMISOR)\s*[:\-]?\s*/i, '').trim();
    } else {
      const candidate = lines.find(
        (l) =>
          l.length >= 4 &&
          l.length <= 60 &&
          /[A-Za-zÁÉÍÓÚÑáéíóúñ]{3,}/.test(l) &&
          !/^(FACTURA|BOLETA|RECIBO|R\.?U\.?C\.?|FECHA|DIRECCI|TELEF|ELECTR)/i.test(l),
      );
      supplier = candidate || '';
    }
  }

  // 5. Total (buscar línea de Importe Total / Total a Pagar / Total)
  let total: number | null = null;
  const totalRegex =
    /(?:IMPORTE\s*TOTAL|TOTAL\s*A\s*PAGAR|TOTAL\s*GENERAL|TOTAL)\s*[:\-]?\s*(?:S\/\.?|US\$|\$|€|PEN|USD)?\s*([\d.,]+)/gi;
  const totalMatches = [...text.matchAll(totalRegex)];
  if (totalMatches.length > 0) {
    const last = totalMatches[totalMatches.length - 1];
    total = parseAmount(last[1]);
  }

  // 6. Cantidad
  let quantity: number | null = null;
  const qtyMatch = text.match(/(?:CANT(?:IDAD)?\.?|QTY)\s*[:\-]?\s*(\d+(?:[.,]\d{1,2})?)/i);
  if (qtyMatch) {
    const q = parseAmount(qtyMatch[1]);
    if (q && q > 0 && q < 100000) quantity = q;
  }

  // 7. Costo unitario (P. Unit / V. Unit / Precio Unitario)
  let unitCost: number | null = null;
  const unitMatch = text.match(
    /(?:P\.?\s*UNIT(?:ARIO)?\.?|V\.?\s*UNIT(?:ARIO)?\.?|PRECIO\s*UNIT(?:ARIO)?)\s*[:\-]?\s*(?:S\/\.?|US\$|\$|€)?\s*([\d.,]+)/i,
  );
  if (unitMatch) {
    unitCost = parseAmount(unitMatch[1]);
  } else if (total !== null && quantity && quantity > 0) {
    unitCost = Number((total / quantity).toFixed(2));
  } else if (total !== null) {
    unitCost = total;
  }

  return { supplier, invoiceNo, date, quantity, unitCost, total, ruc };
}

export async function runInvoiceOcr(
  file: File,
  onProgress?: (pct: number, status: string) => void,
): Promise<ParsedInvoiceOcr> {
  onProgress?.(5, 'Iniciando motor OCR...');
  const worker = await createWorker(['spa', 'eng'], 1, {
    logger: (msg) => {
      if (msg.status === 'recognizing text') {
        const pct = Math.min(99, Math.max(10, Math.round(msg.progress * 100)));
        onProgress?.(pct, 'Leyendo comprobante...');
      } else if (msg.status === 'loading language traineddata') {
        onProgress?.(15, 'Cargando idioma español...');
      }
    },
  });

  try {
    const result = await worker.recognize(file);
    const rawText = result.data.text || '';
    const confidence = Math.round(result.data.confidence || 0);
    const parsed = parseInvoiceText(rawText);
    onProgress?.(100, 'Lectura completada');
    return {
      rawText,
      confidence,
      ...parsed,
    };
  } finally {
    await worker.terminate();
  }
}
