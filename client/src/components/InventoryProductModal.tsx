import { useState, useEffect, useRef, type FormEvent, type ChangeEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Box,
  Scale,
  ShieldCheck,
  X,
  RefreshCw,
  Plus,
  Trash2,
  Hourglass,
  Calendar,
  Repeat,
  ImagePlus,
  Star,
  Check,
  Loader2,
  GitBranch,
  Infinity as InfinityIcon,
  ChevronDown,
  Barcode,
  ScanLine,
  PanelRightOpen,
  PanelRightClose,
  Sparkles,
} from 'lucide-react';
import { useDesign, getModalStyleClass } from '../context/DesignContext';
import { apiRequest } from '../lib/api';
import type {
  InventoryCategoryItem,
  InventoryProductItem,
  InventoryProductType,
  InventoryVariantItem,
} from '../types';
import { CustomSelect } from './CustomSelect';
import { GlobalCheckbox } from './GlobalCheckbox';

const CATEGORIES = [
  'Equipos ONT',
  'Routers',
  'Cables',
  'Fibra Óptica',
  'Accesorios',
  'Herramientas',
  'Activos Fijos',
  'General',
  'Otros',
];

const BULK_UNITS = [
  'Unidad (ud)',
  'Metro (m)',
  'Kilogramo (kg)',
  'Litro (L)',
  'Rollo',
  'Caja',
  'Par',
  'Kit',
];

const SIMPLE_UNITS = ['Unidad', 'Par', 'Kit', 'Caja', 'Rollo', 'Metro'];
const LIFESPAN_UNITS = ['Meses de uso', 'Días de uso', 'Años de uso'];
const STATUSES: InventoryProductItem['status'][] = ['Activo', 'Bajo stock', 'Agotado', 'Inactivo'];
const CURRENCY_SYMBOLS: Record<string, string> = { PEN: 'S/', USD: '$', EUR: '€' };

function generateSku(prefix = 'SKU') {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${out}`;
}

function makeId() {
  return `var-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

interface InventoryProductModalProps {
  open: boolean;
  editingItem: InventoryProductItem | null;
  categories?: InventoryCategoryItem[];
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

export function InventoryProductModal({
  open,
  editingItem,
  categories = [],
  onClose,
  onSaved,
}: InventoryProductModalProps) {
  const { design, showToast, getButtonClasses } = useDesign();
  const primaryBtn = getButtonClasses();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bulkScanRef = useRef<HTMLInputElement>(null);

  const [productType, setProductType] = useState<InventoryProductType>('SIMPLE');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('General');
  const [aliases, setAliases] = useState<string[]>([]);
  const [aliasInput, setAliasInput] = useState('');
  const [aliasesOpen, setAliasesOpen] = useState(false);

  const [code, setCode] = useState('');
  const [skuInfinite, setSkuInfinite] = useState(false);
  const [barcode, setBarcode] = useState('');
  const [barcodePanelOpen, setBarcodePanelOpen] = useState(false);
  const [unitBarcodes, setUnitBarcodes] = useState<string[]>([]);
  const [bulkScanInput, setBulkScanInput] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('0.00');
  const [salePrice, setSalePrice] = useState('0.00');
  const [currency, setCurrency] = useState<'PEN' | 'USD' | 'EUR'>('PEN');

  const [stock, setStock] = useState('1');
  const [minStock, setMinStock] = useState('5');
  const [criticalStock, setCriticalStock] = useState('2');

  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [unit, setUnit] = useState('Unidad');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [isFixedAsset, setIsFixedAsset] = useState(false);
  const [status, setStatus] = useState<InventoryProductItem['status']>('Activo');

  // Bulk config
  const [bulkUnit, setBulkUnit] = useState('Unidad (ud)');
  const [bulkUnitSku, setBulkUnitSku] = useState('');
  const [allowDecimals, setAllowDecimals] = useState(false);

  // EPP Variants
  const [distinctVariantCost, setDistinctVariantCost] = useState(false);
  const [variants, setVariants] = useState<InventoryVariantItem[]>([]);

  // Expiry / Lifespan control
  const [expiryControlEnabled, setExpiryControlEnabled] = useState(false);
  const [expiryMode, setExpiryMode] = useState<'expiry' | 'lifespan' | 'both'>('lifespan');
  const [expiryDate, setExpiryDate] = useState('');
  const [lifespanValue, setLifespanValue] = useState('12');
  const [lifespanUnit, setLifespanUnit] = useState('Meses de uso');
  const [inspectionDays, setInspectionDays] = useState('30');
  const [requiresInspection, setRequiresInspection] = useState(true);
  const [discardCriteria, setDiscardCriteria] = useState(
    'Revisar estado de costuras, fisuras, deformación por impacto o fin de ciclo',
  );

  // Photos
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [importingUrl, setImportingUrl] = useState(false);

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setProductType(editingItem.productType || 'SIMPLE');
      setName(editingItem.name || '');
      setCategory(editingItem.category || 'General');
      const nextAliases = Array.isArray(editingItem.aliases) ? editingItem.aliases : [];
      setAliases(nextAliases);
      setAliasesOpen(nextAliases.length > 0);
      setAliasInput('');
      setCode(editingItem.code || generateSku());
      setSkuInfinite(Boolean(editingItem.skuInfinite));
      const existingBarcodes = Array.isArray(editingItem.bulkConfig?.barcodes)
        ? editingItem.bulkConfig!.barcodes.filter((b): b is string => typeof b === 'string')
        : [];
      const seededBarcodes =
        existingBarcodes.length > 0
          ? existingBarcodes
          : editingItem.barcode
          ? [editingItem.barcode]
          : [];
      setBarcode(editingItem.barcode || '');
      setUnitBarcodes(seededBarcodes);
      setBarcodePanelOpen(existingBarcodes.length > 1);
      setBulkScanInput('');
      setPurchasePrice(String(editingItem.purchasePrice ?? 0));
      setSalePrice(String(editingItem.salePrice ?? 0));
      setCurrency(editingItem.currency || 'PEN');
      setStock(String(editingItem.stock ?? 0));
      setMinStock(String(editingItem.minStock ?? 5));
      setCriticalStock(String(editingItem.criticalStock ?? 2));
      setBrand(editingItem.brand || '');
      setModel(editingItem.model || '');
      setUnit(editingItem.unit || 'Unidad');
      setLocation(editingItem.location || '');
      setDescription(editingItem.description || '');
      setIsFixedAsset(Boolean(editingItem.isFixedAsset));
      setStatus(editingItem.status || 'Activo');

      setBulkUnit(editingItem.unit || 'Unidad (ud)');
      setBulkUnitSku(editingItem.bulkConfig?.unitSku || '');
      setAllowDecimals(Boolean(editingItem.bulkConfig?.allowDecimals));

      setDistinctVariantCost(Boolean(editingItem.distinctVariantCost));
      setVariants(
        Array.isArray(editingItem.variants) && editingItem.variants.length > 0
          ? editingItem.variants
          : [{ id: makeId(), name: 'Talla Estándar', sku: `${editingItem.code || 'SKU'}-STD`, qty: Number(editingItem.stock) || 1, cost: null }],
      );

      setExpiryControlEnabled(Boolean(editingItem.expiryControlEnabled));
      setExpiryMode(editingItem.expiryConfig?.mode || 'lifespan');
      setExpiryDate(editingItem.expiryConfig?.expiryDate || '');
      setLifespanValue(String(editingItem.expiryConfig?.lifespanValue ?? 12));
      setLifespanUnit(editingItem.expiryConfig?.lifespanUnit || 'Meses de uso');
      setInspectionDays(String(editingItem.expiryConfig?.inspectionDays ?? 30));
      setRequiresInspection(editingItem.expiryConfig?.requiresInspection ?? true);
      setDiscardCriteria(
        editingItem.expiryConfig?.discardCriteria ??
          'Revisar estado de costuras, fisuras, deformación por impacto o fin de ciclo',
      );
      setPhotos(Array.isArray(editingItem.photos) ? editingItem.photos : []);
      setPhotoUrlInput('');
    } else {
      const freshSku = generateSku();
      setProductType('SIMPLE');
      setName('');
      setCategory('General');
      setAliases([]);
      setAliasesOpen(false);
      setAliasInput('');
      setCode(freshSku);
      setSkuInfinite(false);
      setBarcode('');
      setUnitBarcodes([]);
      setBarcodePanelOpen(false);
      setBulkScanInput('');
      setPurchasePrice('0.00');
      setSalePrice('0.00');
      setCurrency('PEN');
      setStock('1');
      setMinStock('5');
      setCriticalStock('2');
      setBrand('');
      setModel('');
      setUnit('Unidad');
      setLocation('');
      setDescription('');
      setIsFixedAsset(false);
      setStatus('Activo');
      setBulkUnit('Unidad (ud)');
      setBulkUnitSku('');
      setAllowDecimals(false);
      setDistinctVariantCost(false);
      setVariants([{ id: makeId(), name: 'Talla Estándar', sku: `${freshSku}-STD`, qty: 1, cost: null }]);
      setExpiryControlEnabled(false);
      setExpiryMode('lifespan');
      setExpiryDate('');
      setLifespanValue('12');
      setLifespanUnit('Meses de uso');
      setInspectionDays('30');
      setRequiresInspection(true);
      setDiscardCriteria(
        'Revisar estado de costuras, fisuras, deformación por impacto o fin de ciclo',
      );
      setPhotos([]);
      setPhotoUrlInput('');
    }
  }, [open, editingItem]);

  const eppTotalStock = variants.reduce((acc, v) => acc + (Number(v.qty) || 0), 0);
  const effectiveUnitCount = Math.max(
    1,
    Math.min(500, Math.floor(productType === 'EPP' ? eppTotalStock : Number(stock) || 1)),
  );
  const displayUnitBarcodes = Array.from(
    { length: effectiveUnitCount },
    (_, i) => unitBarcodes[i] ?? '',
  );
  const assignedBarcodesCount = displayUnitBarcodes.filter((b) => b.trim().length > 0).length;
  const barcodeCounts = displayUnitBarcodes.reduce<Record<string, number>>((acc, raw) => {
    const k = raw.trim().toLowerCase();
    if (k) acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
  const symbol = CURRENCY_SYMBOLS[currency] || currency;

  const updateUnitBarcode = (index: number, value: string) => {
    setUnitBarcodes((prev) => {
      const next = [...prev];
      while (next.length < effectiveUnitCount) next.push('');
      next[index] = value;
      return next;
    });
  };

  const applyBulkScanCodes = (rawText: string) => {
    const tokens = rawText
      .split(/[\r\n,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    setUnitBarcodes((prev) => {
      const next = Array.from({ length: effectiveUnitCount }, (_, i) => prev[i] ?? '');
      const existing = new Set(next.map((c) => c.trim().toLowerCase()).filter(Boolean));
      let added = 0;
      let duplicates = 0;
      let overflow = 0;

      for (const token of tokens) {
        const key = token.toLowerCase();
        if (existing.has(key)) {
          duplicates++;
          continue;
        }
        const emptyIdx = next.findIndex((c) => !c.trim());
        if (emptyIdx === -1) {
          overflow++;
          continue;
        }
        next[emptyIdx] = token;
        existing.add(key);
        added++;
      }

      if (added > 0 && tokens.length > 1) {
        showToast(`${added} código${added === 1 ? '' : 's'} asignado${added === 1 ? '' : 's'}`, 'success');
      }
      if (duplicates > 0) {
        showToast(
          `${duplicates} código${duplicates === 1 ? '' : 's'} duplicado${duplicates === 1 ? '' : 's'} omitido${duplicates === 1 ? '' : 's'}`,
          'warning',
        );
      }
      if (overflow > 0) {
        showToast(
          `Stock lleno (${effectiveUnitCount}). Aumenta Stock Inicial para agregar más códigos`,
          'warning',
        );
      }
      return next;
    });
    setBulkScanInput('');
    bulkScanRef.current?.focus();
  };

  const inputCls =
    'w-full h-10 px-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)] placeholder:text-[var(--loa-text-muted)] transition-colors';
  const labelCls = 'block text-[12px] font-semibold text-[var(--loa-text)] mb-1.5';

  const handleAddAlias = () => {
    const val = aliasInput.trim();
    if (!val) return;
    if (!aliases.includes(val)) setAliases((prev) => [...prev, val]);
    setAliasInput('');
  };

  const handleAddVariant = () => {
    const baseSku = code.trim().toUpperCase() || 'SKU';
    const nextIdx = variants.length + 1;
    setVariants((prev) => [
      ...prev,
      { id: makeId(), name: '', sku: `${baseSku}-V${nextIdx}`, qty: 1, cost: null },
    ]);
  };

  const updateVariant = (id: string, patch: Partial<InventoryVariantItem>) => {
    setVariants((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  };

  const removeVariant = (id: string) => {
    setVariants((prev) => (prev.length > 1 ? prev.filter((v) => v.id !== id) : prev));
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    files.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        showToast(`"${file.name}" no es una imagen válida`, 'warning');
        return;
      }
      if (file.size > 1.5 * 1024 * 1024) {
        showToast(`"${file.name}" supera el límite de 1.5 MB`, 'warning');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result);
        setPhotos((prev) => [...prev, result]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleAddPhotoUrl = async (overrideUrl?: string) => {
    const url = (overrideUrl ?? photoUrlInput).trim();
    if (!url) return;

    if (!/^https?:\/\//i.test(url) && !url.startsWith('data:image/')) {
      showToast('Pega una URL válida que empiece con https://', 'warning');
      return;
    }

    const isDirectImage =
      url.startsWith('data:image/') ||
      /\.(jpe?g|png|webp|gif|avif|svg)(\?.*)?$/i.test(url);

    if (isDirectImage) {
      setPhotos((prev) => (prev.includes(url) ? prev : [...prev, url]));
      setPhotoUrlInput('');
      return;
    }

    // Es una URL de página de producto: importar datos y foto desde el backend
    setImportingUrl(true);
    try {
      const res = await apiRequest<{
        kind: 'image' | 'product';
        url: string;
        sourceDomain: string;
        name?: string;
        description?: string;
        brand?: string;
        model?: string;
        sku?: string;
        price?: number | null;
        currency?: 'PEN' | 'USD' | 'EUR';
        images: string[];
      }>('/inventory/fetch-url', {
        method: 'POST',
        body: JSON.stringify({ url }),
      });

      if (res.kind === 'image') {
        setPhotos((prev) => (prev.includes(res.url) ? prev : [...prev, res.url]));
        setPhotoUrlInput('');
        showToast('Imagen agregada desde URL', 'success');
        return;
      }

      const filled: string[] = [];
      if (res.name && !name.trim()) {
        setName(res.name);
        filled.push('nombre');
      }
      if (res.description && !description.trim()) {
        setDescription(res.description);
        filled.push('descripción');
      }
      if (res.brand && !brand.trim()) {
        setBrand(res.brand);
        filled.push('marca');
      }
      if (res.model && !model.trim()) {
        setModel(res.model);
        filled.push('modelo');
      }
      if (res.price && (!Number(purchasePrice) || Number(purchasePrice) === 0)) {
        setPurchasePrice(res.price.toFixed(2));
        filled.push('costo');
      }
      if (res.currency) {
        setCurrency(res.currency);
      }
      if (Array.isArray(res.images) && res.images.length > 0) {
        setPhotos((prev) => {
          const next = [...prev];
          for (const img of res.images) {
            if (!next.includes(img)) next.push(img);
          }
          return next;
        });
        filled.push(`${res.images.length} foto${res.images.length === 1 ? '' : 's'}`);
      }

      setPhotoUrlInput('');
      if (filled.length > 0) {
        showToast(`Importado desde ${res.sourceDomain}: ${filled.join(', ')}`, 'success');
      } else {
        showToast(`No se encontraron nuevos datos en ${res.sourceDomain}`, 'warning');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'No se pudo importar información desde la URL',
        'error',
      );
    } finally {
      setImportingUrl(false);
    }
  };

  const handleSetMainPhoto = (idx: number) => {
    if (idx === 0) return;
    setPhotos((prev) => {
      const next = [...prev];
      const [picked] = next.splice(idx, 1);
      next.unshift(picked);
      return next;
    });
  };

  // Permitir pegar imágenes directamente desde el portapapeles (Ctrl + V)
  useEffect(() => {
    if (!open) return;

    const readAndAppendImage = (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const rawDataUrl = String(reader.result || '');
        if (!rawDataUrl) return;

        // Si pesa <= 1.2 MB, agregar directo
        if (file.size <= 1.2 * 1024 * 1024) {
          setPhotos((prev) => [...prev, rawDataUrl]);
          showToast('Imagen pegada desde el portapapeles', 'success');
          return;
        }

        // Si es grande (ej. captura/foto PNG de tienda), redimensionar a máx 1400px JPG
        const img = new Image();
        img.onload = () => {
          const maxSide = 1400;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setPhotos((prev) => [...prev, rawDataUrl]);
            showToast('Imagen pegada desde el portapapeles', 'success');
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', 0.85);
          setPhotos((prev) => [...prev, compressed]);
          showToast('Imagen pegada y optimizada desde el portapapeles', 'success');
        };
        img.onerror = () => {
          showToast('No se pudo leer la imagen del portapapeles', 'error');
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    };

    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items || items.length === 0) return;

      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) imageFiles.push(file);
        }
      }

      if (imageFiles.length === 0) return;
      e.preventDefault();
      imageFiles.forEach(readAndAppendImage);
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [open, showToast]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) {
      showToast('Completa el nombre y SKU principal del producto', 'warning');
      return;
    }

    setSaving(true);
    try {
      const effectiveUnit = productType === 'BULK' ? bulkUnit : unit;
      const effectiveStock = productType === 'EPP' ? eppTotalStock : Number(stock) || 0;
      const savedBarcodes = displayUnitBarcodes.map((b) => b.trim()).filter(Boolean);
      const primaryBarcode = savedBarcodes[0] || barcode.trim();

      const payload = {
        productType,
        code: code.trim().toUpperCase(),
        skuInfinite,
        barcode: primaryBarcode,
        name: name.trim(),
        aliases,
        category,
        brand: brand.trim(),
        model: model.trim(),
        unit: effectiveUnit,
        stock: effectiveStock,
        minStock: Number(minStock) || 0,
        criticalStock: Number(criticalStock) || 0,
        purchasePrice: Number(purchasePrice) || 0,
        salePrice: Number(salePrice) || 0,
        currency,
        location: location.trim() || 'Almacén Principal',
        isFixedAsset,
        status,
        description: description.trim(),
        bulkConfig:
          productType === 'BULK'
            ? { unitSku: bulkUnitSku.trim(), allowDecimals, barcodes: savedBarcodes }
            : { barcodes: savedBarcodes },
        variants:
          productType === 'EPP'
            ? variants.map((v) => ({
                ...v,
                name: v.name.trim() || 'Estándar',
                sku: v.sku.trim().toUpperCase(),
                qty: Number(v.qty) || 0,
                cost: distinctVariantCost && v.cost !== null && v.cost !== undefined ? Number(v.cost) : null,
              }))
            : [],
        distinctVariantCost: productType === 'EPP' ? distinctVariantCost : false,
        expiryControlEnabled,
        expiryConfig: expiryControlEnabled
          ? {
              mode: expiryMode,
              expiryDate,
              lifespanValue: Number(lifespanValue) || 0,
              lifespanUnit,
              inspectionDays: Number(inspectionDays) || 0,
              requiresInspection,
              discardCriteria: discardCriteria.trim(),
            }
          : {},
        photos,
      };

      if (editingItem) {
        await apiRequest(`/inventory/products/${editingItem.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('Producto actualizado correctamente', 'success');
      } else {
        await apiRequest('/inventory/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Producto registrado correctamente', 'success');
      }

      await onSaved();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar producto', 'error');
    } finally {
      setSaving(false);
    }
  };

  const TYPE_CARDS: {
    id: InventoryProductType;
    title: string;
    subtitle: string;
    icon: typeof Box;
    activeClass: string;
    iconClass: string;
  }[] = [
    {
      id: 'SIMPLE',
      title: 'Simple',
      subtitle: 'Routers, ONUs, switches unitarios',
      icon: Box,
      activeClass: 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-blue-500/30',
      iconClass: 'text-blue-600 dark:text-blue-400',
    },
    {
      id: 'BULK',
      title: 'A Granel',
      subtitle: 'Unidades, metros, kg, litros, rollos',
      icon: Scale,
      activeClass: 'border-violet-500 bg-violet-50/70 dark:bg-violet-950/30 ring-1 ring-violet-500/30',
      iconClass: 'text-violet-600 dark:text-violet-400',
    },
    {
      id: 'EPP',
      title: 'EPP / Seg.',
      subtitle: 'Variantes y costo diferenciado',
      icon: ShieldCheck,
      activeClass: 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/30 ring-1 ring-amber-500/30',
      iconClass: 'text-amber-600 dark:text-amber-400',
    },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-5 bg-black/45 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className={`w-full ${
              barcodePanelOpen ? 'max-w-[1440px]' : 'max-w-[1160px]'
            } h-[90vh] max-h-[90vh] flex flex-col overflow-hidden transition-[max-width] duration-200 ${getModalStyleClass(design.modalStyle)}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header fijo */}
            <div className="shrink-0 flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[var(--loa-border)]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-500/12 text-rose-500 flex items-center justify-center shrink-0">
                  <Box size={18} strokeWidth={2} />
                </div>
                <h2 className="text-[16px] sm:text-[17px] font-semibold text-[var(--loa-text)]">
                  {editingItem ? 'Editar Producto' : 'Registrar Nuevo Producto'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-[var(--loa-surface-muted)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)] flex items-center justify-center cursor-pointer transition-colors"
                aria-label="Cerrar modal"
              >
                <X size={16} />
              </button>
            </div>

            {/* Cuerpo scrollable de 2 o 3 columnas */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5">
              <div
                className={`grid grid-cols-1 gap-5 items-start ${
                  barcodePanelOpen
                    ? 'lg:grid-cols-[1fr_290px_330px]'
                    : 'lg:grid-cols-[1fr_310px]'
                }`}
              >
                {/* Columna Izquierda */}
                <div className="space-y-4 min-w-0">
                  {/* Cards: Tipo de Producto */}
                  <div>
                    <label className={labelCls}>
                      Tipo de Producto <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                      {TYPE_CARDS.map((card) => {
                        const Icon = card.icon;
                        const active = productType === card.id;
                        return (
                          <button
                            key={card.id}
                            type="button"
                            onClick={() => setProductType(card.id)}
                            className={`text-center sm:text-left p-2.5 sm:p-3.5 rounded-2xl border transition-all cursor-pointer ${
                              active
                                ? card.activeClass
                                : 'border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)]/60'
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row items-center sm:items-center justify-center sm:justify-start gap-1 sm:gap-2">
                              <Icon size={16} className={`${card.iconClass} shrink-0`} strokeWidth={2} />
                              <span className="text-[12px] sm:text-[13.5px] font-semibold text-[var(--loa-text)] leading-tight truncate max-w-full">
                                {card.title}
                              </span>
                            </div>
                            <p className="hidden sm:block text-[11.5px] text-[var(--loa-text-muted)] mt-1 leading-snug">
                              {card.subtitle}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Nombre y Categoría */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className={labelCls}>
                        Nombre del Producto <span className="text-rose-500">*</span>
                      </label>
                      <input
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ej: Router Wi-Fi 6 AX1800 Gigabit"
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>
                        Categoría <span className="text-rose-500">*</span>
                      </label>
                      <CustomSelect
                        value={category}
                        onChange={setCategory}
                        options={(categories.length > 0
                          ? categories.map((c) => c.name)
                          : CATEGORIES
                        ).map((c) => ({ value: c, label: c }))}
                      />
                    </div>
                  </div>

                  {/* Nombres Alternativos (Sinónimos / Alias) - Card colapsable */}
                  <div className="rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/30 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setAliasesOpen((v) => !v)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[var(--loa-surface-hover)]/40 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-[var(--loa-text)]">
                          Nombres Alternativos (Sinónimos / Alias)
                        </p>
                        <p className="text-[11.5px] text-[var(--loa-text-muted)] truncate">
                          Facilita encontrar el producto en búsquedas rápidas del catálogo.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[11px] font-medium text-[var(--loa-text-muted)]">
                          {aliases.length} alias
                        </span>
                        <ChevronDown
                          size={15}
                          className={`text-[var(--loa-text-muted)] transition-transform duration-200 ${
                            aliasesOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </div>
                    </button>

                    <AnimatePresence initial={false}>
                      {aliasesOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.18 }}
                          className="overflow-hidden"
                        >
                          <div className="px-4 pb-4 pt-1 border-t border-[var(--loa-border)]/70 space-y-2.5">
                            <div className="flex gap-2 pt-2">
                              <input
                                value={aliasInput}
                                onChange={(e) => setAliasInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddAlias();
                                  }
                                }}
                                placeholder="Ej: 'Módem Residencial', 'AP Dual Band'..."
                                className={inputCls}
                              />
                              <button
                                type="button"
                                onClick={handleAddAlias}
                                className="shrink-0 inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-medium cursor-pointer transition-colors"
                              >
                                <Plus size={14} />
                                Agregar
                              </button>
                            </div>

                            {aliases.length === 0 ? (
                              <p className="text-[11.5px] italic text-[var(--loa-text-muted)]">
                                No hay nombres alternativos agregados aún.
                              </p>
                            ) : (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {aliases.map((a, idx) => (
                                  <span
                                    key={`${a}-${idx}`}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[12px] text-[var(--loa-text)]"
                                  >
                                    {a}
                                    <button
                                      type="button"
                                      onClick={() => setAliases((prev) => prev.filter((_, i) => i !== idx))}
                                      className="text-[var(--loa-text-muted)] hover:text-rose-500 cursor-pointer"
                                    >
                                      <X size={12} />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* SKU Principal, Costo Base, Precio Venta */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1.5 gap-1">
                        <label className="text-[12px] font-semibold text-[var(--loa-text)] truncate">
                          SKU Principal
                        </label>
                        <button
                          type="button"
                          onClick={() => setSkuInfinite((v) => !v)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border transition-colors cursor-pointer shrink-0 ${
                            skuInfinite
                              ? 'bg-blue-500/15 border-blue-500 text-blue-600 dark:text-blue-400'
                              : 'bg-[var(--loa-surface-muted)] border-[var(--loa-border)] text-[var(--loa-text-muted)]'
                          }`}
                        >
                          <InfinityIcon size={11} />
                          SKU Infinito
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          required
                          value={code}
                          onChange={(e) => setCode(e.target.value.toUpperCase())}
                          className={`${inputCls} font-mono font-semibold pr-9`}
                        />
                        <button
                          type="button"
                          onClick={() => setCode(generateSku())}
                          title="Generar SKU aleatorio"
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[var(--loa-text-muted)] hover:text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                        >
                          <RefreshCw size={13} />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className={labelCls}>
                        Costo Base ({symbol}) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={purchasePrice}
                        onChange={(e) => setPurchasePrice(e.target.value)}
                        className={inputCls}
                      />
                    </div>

                    <div>
                      <label className={labelCls}>Precio Venta ({symbol})</label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={salePrice}
                        onChange={(e) => setSalePrice(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                  </div>

                  {/* Stock Inicial, Stock Mínimo, Stock Crítico */}
                  <div>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className={labelCls}>
                          Stock Inicial <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={productType === 'BULK' && allowDecimals ? '0.01' : '1'}
                          value={productType === 'EPP' ? String(eppTotalStock) : stock}
                          readOnly={productType === 'EPP'}
                          onChange={(e) => setStock(e.target.value)}
                          className={`${inputCls} ${productType === 'EPP' ? 'bg-[var(--loa-surface-muted)]/60 font-semibold' : ''}`}
                        />
                        {productType === 'EPP' && (
                          <p className="text-[10.5px] font-medium text-amber-600 dark:text-amber-400 mt-1">
                            Suma de variantes
                          </p>
                        )}
                      </div>

                      <div>
                        <label className={labelCls}>
                          Stock Mínimo <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={productType === 'BULK' && allowDecimals ? '0.01' : '1'}
                          value={minStock}
                          onChange={(e) => setMinStock(e.target.value)}
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className={labelCls}>
                          Stock Crítico <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={productType === 'BULK' && allowDecimals ? '0.01' : '1'}
                          value={criticalStock}
                          onChange={(e) => setCriticalStock(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                    </div>

                    {skuInfinite && (
                      <p className="text-[11px] font-medium text-violet-600 dark:text-violet-400 mt-1.5 flex items-center gap-1.5">
                        <InfinityIcon size={12} />
                        Cada unidad recibirá un SKU infinito propio
                      </p>
                    )}
                  </div>

                  {/* Sección Condicional: A GRANEL */}
                  <AnimatePresence initial={false}>
                    {productType === 'BULK' && (
                      <motion.div
                        key="bulk-panel"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16 }}
                        className="p-4 rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/20 space-y-3"
                      >
                        <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
                          <Scale size={15} strokeWidth={2} />
                          <span className="text-[13px] font-semibold">
                            Parámetros de Medición a Granel
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                          <div>
                            <label className={labelCls}>
                              Unidad de Medida <span className="text-rose-500">*</span>
                            </label>
                            <CustomSelect
                              value={bulkUnit}
                              onChange={setBulkUnit}
                              options={BULK_UNITS.map((u) => ({ value: u, label: u }))}
                            />
                          </div>
                          <div>
                            <label className={labelCls}>
                              SKU Unidad de Medida <span className="text-rose-500">*</span>
                            </label>
                            <input
                              value={bulkUnitSku}
                              onChange={(e) => setBulkUnitSku(e.target.value)}
                              placeholder="Ej: UND-CINTA / MTR-01"
                              className={inputCls}
                            />
                          </div>
                          <label className="flex items-center gap-2 h-10 px-1 cursor-pointer select-none">
                            <GlobalCheckbox
                              checked={allowDecimals}
                              onChange={setAllowDecimals}
                            />
                            <span className="text-[12px] text-[var(--loa-text)]">
                              Permitir decimales (ej. 25.5 m)
                            </span>
                          </label>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Sección Condicional: EPP / SEGURIDAD */}
                  <AnimatePresence initial={false}>
                    {productType === 'EPP' && (
                      <motion.div
                        key="epp-panel"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16 }}
                        className="p-4 rounded-2xl border border-amber-300 dark:border-amber-800/70 bg-amber-50/55 dark:bg-amber-950/20 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="flex items-start gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                              <GitBranch size={14} />
                            </div>
                            <div>
                              <p className="text-[13px] font-semibold text-amber-800 dark:text-amber-300">
                                Variantes de EPP (Tallas / Modelos)
                              </p>
                              <p className="text-[11.5px] text-[var(--loa-text-muted)]">
                                Cada variante mantiene su propio stock
                              </p>
                            </div>
                          </div>

                          <label className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[var(--loa-surface)] border border-amber-300/70 dark:border-amber-800/60 cursor-pointer select-none shrink-0">
                            <span className="text-[11.5px] font-medium text-[var(--loa-text)]">
                              Costo Distinto por Variante:
                            </span>
                            <button
                              type="button"
                              onClick={() => setDistinctVariantCost((v) => !v)}
                              className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer ${
                                distinctVariantCost ? 'bg-amber-500' : 'bg-[var(--loa-border-strong)]'
                              }`}
                            >
                              <span
                                className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                                  distinctVariantCost ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </label>
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[12px] font-semibold text-[var(--loa-text)]">
                            Padrón de Variantes:
                          </span>
                          <button
                            type="button"
                            onClick={handleAddVariant}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[12px] font-semibold cursor-pointer transition-colors"
                          >
                            <Plus size={13} />
                            Añadir Variante
                          </button>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="text-[11.5px] font-semibold text-[var(--loa-text-secondary)] border-b border-amber-200 dark:border-amber-900/50">
                                <th className="pb-2 pr-2">Nombre / Talla *</th>
                                <th className="pb-2 pr-2">SKU Variante *</th>
                                <th className="pb-2 pr-2 w-24">Cantidad *</th>
                                <th className="pb-2 pr-2 w-28">Costo ({symbol})</th>
                                <th className="pb-2 w-12 text-center">Quitar</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-amber-200/60 dark:divide-amber-900/40">
                              {variants.map((v) => (
                                <tr key={v.id}>
                                  <td className="py-2 pr-2">
                                    <input
                                      value={v.name}
                                      onChange={(e) => updateVariant(v.id, { name: e.target.value })}
                                      placeholder="Ej: Talla M"
                                      className="w-full h-9 px-2.5 rounded-lg bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[12.5px] text-[var(--loa-text)] outline-none focus:border-amber-500"
                                    />
                                  </td>
                                  <td className="py-2 pr-2">
                                    <input
                                      value={v.sku}
                                      onChange={(e) => updateVariant(v.id, { sku: e.target.value.toUpperCase() })}
                                      placeholder="SKU-VAR"
                                      className="w-full h-9 px-2.5 rounded-lg bg-[var(--loa-surface)] border border-[var(--loa-border)] font-mono text-[12px] text-[var(--loa-text)] outline-none focus:border-amber-500"
                                    />
                                  </td>
                                  <td className="py-2 pr-2">
                                    <input
                                      type="number"
                                      min={0}
                                      value={v.qty}
                                      onChange={(e) => updateVariant(v.id, { qty: Number(e.target.value) || 0 })}
                                      className="w-full h-9 px-2.5 rounded-lg bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[12.5px] text-[var(--loa-text)] outline-none focus:border-amber-500"
                                    />
                                  </td>
                                  <td className="py-2 pr-2">
                                    {distinctVariantCost ? (
                                      <input
                                        type="number"
                                        min={0}
                                        step="0.01"
                                        value={v.cost ?? ''}
                                        placeholder={Number(purchasePrice || 0).toFixed(2)}
                                        onChange={(e) =>
                                          updateVariant(v.id, {
                                            cost: e.target.value === '' ? null : Number(e.target.value),
                                          })
                                        }
                                        className="w-full h-9 px-2.5 rounded-lg bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[12.5px] text-[var(--loa-text)] outline-none focus:border-amber-500"
                                      />
                                    ) : (
                                      <span className="text-[11.5px] italic text-[var(--loa-text-muted)]">
                                        Base ({symbol} {Number(purchasePrice || 0).toFixed(2)})
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2 text-center">
                                    <button
                                      type="button"
                                      onClick={() => removeVariant(v.id)}
                                      disabled={variants.length <= 1}
                                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Control de Caducidad / Vida Útil */}
                  <div className="p-4 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/25 space-y-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <Hourglass size={16} className="text-[var(--loa-text-secondary)] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-[13px] font-semibold text-[var(--loa-text)]">
                            Control de Caducidad / Vida Útil
                          </p>
                          <p className="text-[11.5px] text-[var(--loa-text-muted)]">
                            Para insumos perecibles, herramientas o EPP con tiempo de uso y recambio
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpiryControlEnabled((v) => !v)}
                        className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                          expiryControlEnabled ? 'bg-blue-600' : 'bg-[var(--loa-border-strong)]'
                        }`}
                        aria-label="Activar control de caducidad o vida útil"
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                            expiryControlEnabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    <AnimatePresence initial={false}>
                      {expiryControlEnabled && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden space-y-3 pt-1"
                        >
                          <div>
                            <label className={labelCls}>
                              Modalidad de Control <span className="text-rose-500">*</span>
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              {(
                                [
                                  {
                                    id: 'expiry',
                                    title: 'Caducidad Puntual',
                                    sub: 'Fecha de vencimiento fija',
                                    icon: Calendar,
                                  },
                                  {
                                    id: 'lifespan',
                                    title: 'Vida Útil / EPP',
                                    sub: 'Herramientas y protección',
                                    icon: ShieldCheck,
                                  },
                                  {
                                    id: 'both',
                                    title: 'Ambos Controles',
                                    sub: 'Fecha y ciclo de uso',
                                    icon: Repeat,
                                  },
                                ] as const
                              ).map((m) => {
                                const MIcon = m.icon;
                                const active = expiryMode === m.id;
                                return (
                                  <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => setExpiryMode(m.id)}
                                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                      active
                                        ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 text-[var(--loa-text)]'
                                        : 'border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)]/60'
                                    }`}
                                  >
                                    <MIcon size={15} className="text-[var(--loa-text-secondary)] shrink-0" />
                                    <div className="min-w-0">
                                      <p className="text-[12px] font-semibold text-[var(--loa-text)] truncate">
                                        {m.title}
                                      </p>
                                      <p className="text-[10.5px] text-[var(--loa-text-muted)] truncate">
                                        {m.sub}
                                      </p>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {(expiryMode === 'expiry' || expiryMode === 'both') && (
                            <div>
                              <label className={labelCls}>Fecha de Vencimiento</label>
                              <input
                                type="date"
                                value={expiryDate}
                                onChange={(e) => setExpiryDate(e.target.value)}
                                className={inputCls}
                              />
                            </div>
                          )}

                          {(expiryMode === 'lifespan' || expiryMode === 'both') && (
                            <div className="p-3.5 rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/20 space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className={labelCls}>
                                    Tiempo de Vida Útil Operativa <span className="text-rose-500">*</span>
                                  </label>
                                  <div className="flex gap-2">
                                    <input
                                      type="number"
                                      min={1}
                                      value={lifespanValue}
                                      onChange={(e) => setLifespanValue(e.target.value)}
                                      className={`${inputCls} w-20 shrink-0`}
                                    />
                                    <div className="flex-1 min-w-0">
                                      <CustomSelect
                                        value={lifespanUnit}
                                        onChange={setLifespanUnit}
                                        options={LIFESPAN_UNITS.map((u) => ({ value: u, label: u }))}
                                      />
                                    </div>
                                  </div>
                                </div>
                                <div>
                                  <label className={labelCls}>Frecuencia de Inspección Visual</label>
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="number"
                                      min={1}
                                      value={inspectionDays}
                                      onChange={(e) => setInspectionDays(e.target.value)}
                                      className={`${inputCls} w-24 shrink-0`}
                                    />
                                    <span className="text-[12px] text-[var(--loa-text-muted)]">
                                      días entre revisiones
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <label className="flex items-start gap-2.5 pt-2 border-t border-amber-200/70 dark:border-amber-900/50 cursor-pointer select-none">
                                <GlobalCheckbox
                                  checked={requiresInspection}
                                  onChange={setRequiresInspection}
                                />
                                <div>
                                  <p className="text-[12.5px] font-semibold text-[var(--loa-text)]">
                                    Requiere inspección periódica de estado físico
                                  </p>
                                  <p className="text-[11px] text-[var(--loa-text-muted)]">
                                    Permite evaluar si el ítem está en buen estado (desgaste, fisuras, impactos) o si debe realizarse el recambio de inmediato.
                                  </p>
                                </div>
                              </label>

                              <div>
                                <label className={labelCls}>Criterios de Cambio / Descarte</label>
                                <input
                                  value={discardCriteria}
                                  onChange={(e) => setDiscardCriteria(e.target.value)}
                                  placeholder="Ej: Revisar estado de costuras, fisuras..."
                                  className={inputCls}
                                />
                              </div>
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Columna Derecha */}
                <div className="space-y-4 min-w-0">
                  <div>
                    <label className={labelCls}>Ubicación en Almacén</label>
                    <div className="flex items-center gap-2">
                      <input
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="Ej: Estante A-02 / Nivel 3"
                        className={`${inputCls} flex-1 min-w-0`}
                      />
                      <button
                        type="button"
                        onClick={() => setBarcodePanelOpen((v) => !v)}
                        title={
                          barcodePanelOpen
                            ? 'Ocultar columna de códigos de barras'
                            : 'Mostrar columna de códigos de barras y escaneo masivo'
                        }
                        className={`shrink-0 h-10 px-2.5 rounded-xl border inline-flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer transition-colors ${
                          barcodePanelOpen
                            ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)]'
                            : 'border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text-secondary)]'
                        }`}
                      >
                        <Barcode size={15} />
                        <span className="tabular-nums">
                          {assignedBarcodesCount}/{effectiveUnitCount}
                        </span>
                        {barcodePanelOpen ? (
                          <PanelRightClose size={14} />
                        ) : (
                          <PanelRightOpen size={14} />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Fotos del Producto */}
                  <div className="p-4 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/25 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[13px] font-semibold text-[var(--loa-text)]">
                          Fotos del Producto
                        </p>
                        <p className="text-[11px] text-[var(--loa-text-muted)]">
                          La primera foto será la portada principal (★)
                        </p>
                      </div>
                      <span className="text-[11.5px] font-medium text-[var(--loa-text-muted)] shrink-0">
                        {photos.length} foto{photos.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full h-10 rounded-xl border border-dashed border-[var(--loa-border-strong)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-semibold text-[var(--loa-text)] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <ImagePlus size={15} />
                      Subir Imágenes Locales
                    </button>

                    <div className="space-y-1.5">
                      <div className="flex gap-1.5">
                        <input
                          value={photoUrlInput}
                          onChange={(e) => setPhotoUrlInput(e.target.value)}
                          onPaste={(e) => {
                            const pasted = e.clipboardData.getData('text').trim();
                            if (/^https?:\/\//i.test(pasted) && !/\.(jpe?g|png|webp|gif|avif|svg)(\?.*)?$/i.test(pasted)) {
                              setPhotoUrlInput(pasted);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddPhotoUrl();
                            }
                          }}
                          placeholder="URL imagen o web del producto..."
                          disabled={importingUrl}
                          className={`${inputCls} min-w-0 flex-1`}
                        />
                        <button
                          type="button"
                          disabled={importingUrl || !photoUrlInput.trim()}
                          onClick={() => handleAddPhotoUrl()}
                          title="Agregar imagen o auto-rellenar datos desde la web del producto"
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 h-10 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[11.5px] font-semibold text-[var(--loa-text)] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {importingUrl ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Sparkles size={13} className="text-[var(--loa-accent)]" />
                          )}
                          <span>{importingUrl ? 'Leyendo' : 'Importar'}</span>
                        </button>
                      </div>
                      <p className="text-[10.5px] text-[var(--loa-text-muted)]">
                        Pega un link de tienda (ej. Promelsa) o una imagen copiada con <strong>Ctrl + V</strong>.
                      </p>
                    </div>

                    {photos.length === 0 ? (
                      <p className="text-[11.5px] italic text-[var(--loa-text-muted)]">
                        No se han subido fotos todavía.
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        {photos.map((src, idx) => (
                          <div
                            key={`${idx}-${src.slice(0, 18)}`}
                            className="group relative aspect-square rounded-xl overflow-hidden border border-[var(--loa-border)] bg-[var(--loa-surface)]"
                          >
                            <img src={src} alt={`Foto ${idx + 1}`} className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => handleSetMainPhoto(idx)}
                              title={idx === 0 ? 'Foto portada' : 'Establecer como portada'}
                              className={`absolute top-1 left-1 w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                                idx === 0
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-black/50 text-white/80 opacity-0 group-hover:opacity-100'
                              }`}
                            >
                              <Star size={11} fill={idx === 0 ? 'currentColor' : 'none'} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                              title="Eliminar foto"
                              className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/55 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <X size={11} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Descripción / Ficha Técnica */}
                  <div>
                    <label className={labelCls}>Descripción / Ficha Técnica</label>
                    <textarea
                      rows={4}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Detalles de puertos, homologaciones, especificaciones o notas de uso..."
                      className="w-full p-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)] placeholder:text-[var(--loa-text-muted)] resize-y transition-colors"
                    />
                  </div>

                  {/* Datos complementarios */}
                  <div className="p-4 rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/20 space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className={labelCls}>Marca</label>
                        <input
                          value={brand}
                          onChange={(e) => setBrand(e.target.value)}
                          placeholder="Ej: Huawei"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Modelo</label>
                        <input
                          value={model}
                          onChange={(e) => setModel(e.target.value)}
                          placeholder="Ej: HG8145V5"
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className={labelCls}>Moneda</label>
                        <CustomSelect
                          value={currency}
                          onChange={(v) => setCurrency(v as 'PEN' | 'USD' | 'EUR')}
                          options={[
                            { value: 'PEN', label: 'PEN (S/)' },
                            { value: 'USD', label: 'USD ($)' },
                            { value: 'EUR', label: 'EUR (€)' },
                          ]}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Estado</label>
                        <CustomSelect
                          value={status}
                          onChange={(v) => setStatus(v as InventoryProductItem['status'])}
                          options={STATUSES.map((s) => ({ value: s, label: s }))}
                        />
                      </div>
                    </div>

                    {productType !== 'BULK' && (
                      <div>
                        <label className={labelCls}>Unidad</label>
                        <CustomSelect
                          value={unit}
                          onChange={setUnit}
                          options={SIMPLE_UNITS.map((u) => ({ value: u, label: u }))}
                        />
                      </div>
                    )}

                    <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
                      <GlobalCheckbox checked={isFixedAsset} onChange={setIsFixedAsset} />
                      <span className="text-[12.5px] font-medium text-[var(--loa-text)]">
                        Marcar como activo fijo
                      </span>
                    </label>
                  </div>
                </div>

                {/* Columna Extra Colapsable: Códigos de Barras & Escaneo Masivo */}
                {barcodePanelOpen && (
                  <div className="rounded-2xl border border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/25 flex flex-col overflow-hidden min-w-0 lg:sticky lg:top-0 lg:max-h-[calc(90vh-175px)]">
                    <div className="px-3.5 py-3 border-b border-[var(--loa-border)] bg-[var(--loa-surface)] flex items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)] flex items-center justify-center shrink-0">
                          <Barcode size={15} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-semibold text-[var(--loa-text)] truncate">
                            Códigos de Barras
                          </p>
                          <p className="text-[10.5px] text-[var(--loa-text-muted)] tabular-nums">
                            {assignedBarcodesCount} de {effectiveUnitCount} asignados
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBarcodePanelOpen(false)}
                        className="p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer shrink-0"
                        aria-label="Colapsar panel de códigos"
                      >
                        <PanelRightClose size={15} />
                      </button>
                    </div>

                    {/* Escaneo masivo */}
                    <div className="p-3 border-b border-[var(--loa-border)] bg-[var(--loa-surface)]/70 space-y-2 shrink-0">
                      <label className="text-[11px] font-semibold text-[var(--loa-text-secondary)] flex items-center gap-1.5">
                        <ScanLine size={13} className="text-[var(--loa-accent)]" />
                        Escaneo masivo (Enter o pegar lista)
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          ref={bulkScanRef}
                          value={bulkScanInput}
                          onChange={(e) => setBulkScanInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              applyBulkScanCodes(bulkScanInput);
                            }
                          }}
                          onPaste={(e) => {
                            const pasted = e.clipboardData.getData('text');
                            if (/[\r\n,;]/.test(pasted)) {
                              e.preventDefault();
                              applyBulkScanCodes(pasted);
                            }
                          }}
                          placeholder="Escanea aquí..."
                          className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none font-mono text-[12px] text-[var(--loa-text)]"
                        />
                        <button
                          type="button"
                          onClick={() => applyBulkScanCodes(bulkScanInput)}
                          disabled={!bulkScanInput.trim()}
                          className="shrink-0 h-9 px-2.5 rounded-lg bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] text-[11.5px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Agregar
                        </button>
                      </div>
                      {/* Barra de progreso */}
                      <div className="h-1.5 w-full rounded-full bg-[var(--loa-border)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--loa-accent)] transition-all duration-200"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round((assignedBarcodesCount / effectiveUnitCount) * 100),
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Lista de unidades */}
                    <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 min-h-[180px]">
                      {displayUnitBarcodes.map((val, idx) => {
                        const trimmed = val.trim();
                        const isDuplicate =
                          trimmed.length > 0 && (barcodeCounts[trimmed.toLowerCase()] || 0) > 1;
                        return (
                          <div
                            key={idx}
                            className={`flex items-center gap-1.5 p-1.5 rounded-xl border transition-colors ${
                              isDuplicate
                                ? 'border-rose-400 bg-rose-50/60 dark:bg-rose-950/25'
                                : trimmed
                                ? 'border-emerald-300/80 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/15'
                                : 'border-[var(--loa-border)] bg-[var(--loa-surface)]'
                            }`}
                          >
                            <span className="w-7 text-center text-[10.5px] font-mono font-semibold text-[var(--loa-text-muted)] shrink-0 tabular-nums">
                              #{idx + 1}
                            </span>
                            <div className="flex-1 min-w-0">
                              <input
                                value={val}
                                onChange={(e) => updateUnitBarcode(idx, e.target.value)}
                                placeholder={
                                  skuInfinite
                                    ? `${code || 'SKU'}-${String(idx + 1).padStart(3, '0')}`
                                    : 'Sin código / serial'
                                }
                                className="w-full h-7 px-2 rounded-lg bg-transparent outline-none font-mono text-[11.5px] text-[var(--loa-text)] placeholder:text-[var(--loa-text-muted)]/70"
                              />
                            </div>
                            {trimmed ? (
                              <button
                                type="button"
                                onClick={() => updateUnitBarcode(idx, '')}
                                title="Limpiar código"
                                className="p-1 rounded-md text-[var(--loa-text-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                              >
                                <X size={12} />
                              </button>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>

                    {assignedBarcodesCount > 0 && (
                      <div className="px-3 py-2 border-t border-[var(--loa-border)] bg-[var(--loa-surface)] flex items-center justify-between shrink-0">
                        <span className="text-[11px] text-[var(--loa-text-muted)]">
                          1.er código se guarda como principal
                        </span>
                        <button
                          type="button"
                          onClick={() => setUnitBarcodes([])}
                          className="text-[11px] font-semibold text-rose-500 hover:underline cursor-pointer"
                        >
                          Limpiar
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Footer fijo */}
            <div className="shrink-0 flex items-center justify-end gap-2.5 px-5 sm:px-6 py-3.5 border-t border-[var(--loa-border)] bg-[var(--loa-surface)]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 h-10 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className={primaryBtn.className}
                style={primaryBtn.style}
              >
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                {editingItem ? 'Guardar Cambios' : 'Guardar Producto'}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
