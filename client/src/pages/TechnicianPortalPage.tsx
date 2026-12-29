import { useEffect, useState, useCallback, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LogOut,
  Plus,
  Search,
  Loader2,
  Pencil,
  ArrowLeft,
  Save,
  ExternalLink,
  FileCheck2,
  CheckCircle2,
  ListFilter,
  Home,
  MessageSquare,
  Settings,
  Building2,
  Mail,
  Wrench,
  Backpack,
  Box,
  Scale,
  ShieldCheck,
  AlertTriangle,
  Package,
  RefreshCw,
  ArrowUpRight,
  ArrowDownLeft,
  Camera,
  X,
} from 'lucide-react';
import { useDesign } from '../context/DesignContext';
import { apiRequest, getInitials } from '../lib/api';
import type { BackpackEntry, BackpackUserSummary, InstallationActItem, ServiceItem, User } from '../types';
import { CustomSelect } from '../components/CustomSelect';
import { MobileCollapsibleCard } from '../components/MobileCollapsibleCard';
import {
  InstallationActForm,
  createEmptyInstallationAct,
} from '../components/InstallationActForm';
import { InstallationActPreview } from '../components/InstallationActPreview';
import { InAppDocumentViewer } from '../components/InAppDocumentViewer';

const STATUS_STEPS = ['Pendiente', 'En Proceso', 'Completada'] as const;

type TechTab = 'home' | 'acts' | 'backpack' | 'messages' | 'settings';

const NAV_ITEMS = [
  { key: 'home', label: 'Inicio', icon: Home },
  { key: 'acts', label: 'Actas', icon: FileCheck2 },
  { key: 'backpack', label: 'Mochila', icon: Backpack },
  { key: 'messages', label: 'Mensajes', icon: MessageSquare },
  { key: 'settings', label: 'Ajustes', icon: Settings },
] as const;

function StatusStepper({ status }: { status: string }) {
  const stepIdx = status === 'Completada' ? 2 : status === 'En Proceso' ? 1 : 0;

  return (
    <div className="space-y-1.5 pt-1">
      <div className="flex items-center">
        {STATUS_STEPS.map((label, i) => {
          const done = i <= stepIdx;
          return (
            <div key={label} className={`flex items-center ${i < STATUS_STEPS.length - 1 ? 'flex-1' : ''}`}>
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border-2 transition-colors ${
                  done
                    ? 'bg-[var(--loa-btn-bg)] border-[var(--loa-btn-bg)] text-[var(--loa-btn-text)]'
                    : 'bg-[var(--loa-surface)] border-[var(--loa-border-strong)] text-transparent'
                }`}
              >
                <CheckCircle2 size={11} strokeWidth={2.6} />
              </div>
              {i < STATUS_STEPS.length - 1 && (
                <div
                  className={`h-[2px] flex-1 mx-1 rounded-full ${
                    i < stepIdx ? 'bg-[var(--loa-btn-bg)]' : 'bg-[var(--loa-border-strong)]/60'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-[10.5px] text-[var(--loa-text-muted)]">
        {STATUS_STEPS.map((label, i) => (
          <span key={label} className={i <= stepIdx ? 'font-medium text-[var(--loa-text)]' : ''}>
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function TechnicianPortalPage({
  user,
  onLogout,
}: {
  user: User;
  onLogout: () => Promise<void>;
}) {
  const { showToast, getButtonClasses, getBadgeClasses } = useDesign();
  const primaryBtn = getButtonClasses();

  const [tab, setTab] = useState<TechTab>('home');
  const [mode, setMode] = useState<'list' | 'form'>('list');
  const [acts, setActs] = useState<InstallationActItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCode, setEditingCode] = useState('');
  const [viewingAct, setViewingAct] = useState<InstallationActItem | null>(null);
  const [form, setForm] = useState<Omit<InstallationActItem, 'id'>>(createEmptyInstallationAct());
  const [saving, setSaving] = useState(false);

  // Mochila personal del técnico
  const [myBackpack, setMyBackpack] = useState<BackpackUserSummary | null>(null);
  const [backpackLoading, setBackpackLoading] = useState(false);

  // Modal Solicitar más / Devolver con evidencia foto/video
  const [reqModal, setReqModal] = useState<{ kind: 'REQUEST_MORE' | 'RETURN_REQUEST'; item: BackpackEntry } | null>(null);
  const [reqQty, setReqQty] = useState('1');
  const [reqCondition, setReqCondition] = useState<'BUENO' | 'DANADO' | 'EXTRAVIADO'>('BUENO');
  const [reqNotes, setReqNotes] = useState('');
  const [reqEvidences, setReqEvidences] = useState<{ type: 'image' | 'video'; dataUrl: string; name?: string }[]>([]);
  const [reqSubmitting, setReqSubmitting] = useState(false);

  const openBackpackRequest = (kind: 'REQUEST_MORE' | 'RETURN_REQUEST', item: BackpackEntry) => {
    setReqModal({ kind, item });
    setReqQty('1');
    setReqCondition('BUENO');
    setReqNotes('');
    setReqEvidences([]);
  };

  const handleEvidencePick = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).slice(0, 5 - reqEvidences.length).forEach((file) => {
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');
      if (!isVideo && !isImage) {
        showToast('Solo se permiten fotos o videos.', 'warning');
        return;
      }
      if (file.size > 4 * 1024 * 1024) {
        showToast(`"${file.name}" supera el límite de 4 MB.`, 'warning');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setReqEvidences((prev) => [
          ...prev,
          { type: isVideo ? 'video' : 'image', dataUrl: String(reader.result || ''), name: file.name },
        ]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSubmitBackpackRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!reqModal) return;
    if (reqModal.kind === 'RETURN_REQUEST' && reqEvidences.length === 0) {
      showToast('Adjunta al menos una foto o video de evidencia para devolver.', 'warning');
      return;
    }
    setReqSubmitting(true);
    try {
      await apiRequest('/inventory/requests', {
        method: 'POST',
        body: JSON.stringify({
          kind: reqModal.kind,
          productId: reqModal.item.productId,
          quantity: Number(reqQty) || 1,
          variantName: reqModal.item.variantName,
          serialMac: reqModal.item.serialMac,
          condition: reqModal.kind === 'RETURN_REQUEST' ? reqCondition : undefined,
          notes: reqNotes.trim(),
          evidences: reqEvidences,
        }),
      });
      showToast(
        reqModal.kind === 'REQUEST_MORE'
          ? 'Solicitud enviada al administrador'
          : 'Devolución enviada para aprobación',
        'success',
      );
      setReqModal(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo enviar la solicitud', 'error');
    } finally {
      setReqSubmitting(false);
    }
  };

  const loadMyBackpack = useCallback(async (silent = false) => {
    if (!silent) setBackpackLoading(true);
    try {
      const res = await apiRequest<{ backpack: BackpackUserSummary | null }>('/inventory/my-backpack');
      setMyBackpack(res.backpack || null);
    } catch {
      setMyBackpack(null);
    } finally {
      if (!silent) setBackpackLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyBackpack(false);
    const es = new EventSource('/api/inventory/backpack/stream', { withCredentials: true });
    const onUpdated = () => loadMyBackpack(true);
    es.addEventListener('backpack-updated', onUpdated);
    return () => {
      es.removeEventListener('backpack-updated', onUpdated);
      es.close();
    };
  }, [loadMyBackpack]);

  const loadServices = useCallback(async () => {
    try {
      const res = await apiRequest<{ services: ServiceItem[] }>('/services');
      setServices(res.services || []);
    } catch {
      setServices([]);
    }
  }, []);

  const fetchActs = useCallback(
    async (q: string, st: string, initial = false) => {
      if (initial) setLoading(true);
      else setSearching(true);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (st && st !== 'Todos') params.set('status', st);
        const qs = params.toString() ? `?${params.toString()}` : '';
        const res = await apiRequest<{ acts: InstallationActItem[] }>(`/installations${qs}`);
        setActs(res.acts || []);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Error al cargar actas', 'error');
      } finally {
        setLoading(false);
        setSearching(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    fetchActs('', 'Todos', true);
    loadServices();
  }, [fetchActs, loadServices]);

  useEffect(() => {
    if (loading || mode !== 'list') return;
    const t = setTimeout(() => {
      fetchActs(search, statusFilter, false);
    }, 280);
    return () => clearTimeout(t);
  }, [search, statusFilter, loading, mode, fetchActs]);

  const openNewAct = () => {
    setEditingId(null);
    setEditingCode('');
    setForm({
      ...createEmptyInstallationAct(),
      assignedTechId: user.id,
      responsibleTechId: user.id,
    });
    setMode('form');
  };

  const openEditAct = (act: InstallationActItem) => {
    setEditingId(act.id);
    setEditingCode(act.code || '');
    setForm({
      ...createEmptyInstallationAct(),
      ...act,
      installDate: act.installDate ? String(act.installDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
      assignedTechId: act.assignedTechId || user.id,
      responsibleTechId: act.responsibleTechId || user.id,
      serviceId: act.serviceId || '',
      equipments: Array.isArray(act.equipments) ? act.equipments : [],
      materials: Array.isArray(act.materials) ? act.materials : [],
      evidences: Array.isArray(act.evidences) ? act.evidences : [],
      saveAsNewClient: false,
    });
    setMode('form');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.clientName.trim()) {
      showToast('Ingresa el nombre del cliente.', 'warning');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await apiRequest(`/installations/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(form),
        });
        showToast('Acta actualizada', 'success');
      } else {
        await apiRequest('/installations', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        showToast('Acta registrada', 'success');
      }
      setMode('list');
      setTab('acts');
      await fetchActs(search, statusFilter, false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar el acta', 'error');
    } finally {
      setSaving(false);
    }
  };

  const statusTone = (status: string): 'mint' | 'peach' | 'accent' | 'neutral' => {
    if (status === 'Completada') return 'mint';
    if (status === 'En Proceso') return 'accent';
    if (status === 'Pendiente' || status === 'Observada') return 'peach';
    return 'neutral';
  };

  const inProgressCount = acts.filter((a) => a.finalStatus === 'En Proceso').length;
  const completedCount = acts.filter((a) => a.finalStatus === 'Completada').length;
  const currentAct = acts.find((a) => a.finalStatus === 'En Proceso') || acts[0] || null;

  return (
    <div className="min-h-[100dvh] w-full flex flex-col bg-[var(--loa-bg)] text-[var(--loa-text)]">
      <div className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-28 md:pb-12 space-y-5">
        {/* Greeting Header (solo en Inicio para usar altura completa en las demás pestañas) */}
        {tab === 'home' && mode === 'list' && (
          <header className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 loa-avatar bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] flex items-center justify-center font-semibold text-[14px] shrink-0 overflow-hidden">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  getInitials(user.name) || 'TC'
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[12px] text-[var(--loa-text-muted)] leading-tight">Hola,</p>
                <h1 className="text-[15.5px] font-semibold tracking-tight truncate leading-snug">
                  {user.name}
                </h1>
                <p className="text-[11.5px] text-[var(--loa-text-muted)] truncate">
                  Técnico · {user.tenant?.name || 'Campo'}
                </p>
              </div>
            </div>
          </header>
        )}

        {/* Desktop Pill Tabs */}
        {mode === 'list' && (
          <div className="hidden md:inline-flex items-center gap-1 p-1 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)]">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={`relative inline-flex items-center gap-2 px-4 h-9 rounded-full text-[13px] font-medium transition-colors cursor-pointer ${
                    active ? 'text-[var(--loa-btn-text)]' : 'text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="tech-desk-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-[var(--loa-btn-bg)]"
                    />
                  )}
                  <Icon size={15} className="relative z-10" />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {mode === 'form' ? (
          <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setMode('list')}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium cursor-pointer"
              >
                <ArrowLeft size={15} />
                Volver
              </button>
              {editingCode && (
                <span className="px-3.5 py-1.5 rounded-full bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] text-[12px] font-mono font-semibold">
                  {editingCode}
                </span>
              )}
            </div>

            <InstallationActForm value={form} onChange={setForm} services={services} users={[user]} />

            <div className="lg:sticky lg:bottom-3 p-3.5 loa-card flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={() => setMode('list')}
                className="w-full sm:w-auto h-10 px-5 rounded-full border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`w-full sm:w-auto justify-center ${primaryBtn.className}`}
                style={primaryBtn.style}
              >
                {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                {editingId ? 'Guardar cambios' : 'Registrar acta'}
              </button>
            </div>
          </form>
        ) : tab === 'home' ? (
          <div className="space-y-3">
            {loading ? (
              <div className="loa-card py-16 flex items-center justify-center">
                <Loader2 size={22} className="animate-spin text-[var(--loa-text-muted)]" />
              </div>
            ) : acts.length === 0 ? (
              <div className="loa-card py-14 px-5 text-center space-y-1.5">
                <p className="text-[14.5px] font-semibold text-[var(--loa-text)]">
                  No tienes actas activas
                </p>
                <p className="text-[12.5px] text-[var(--loa-text-muted)]">
                  Cuando te asignen una nueva instalación aparecerá aquí.
                </p>
              </div>
            ) : (
              acts.map((actItem) => (
                <div key={actItem.id} className="loa-card p-5 space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] text-[var(--loa-text-muted)] block">Código de Acta</span>
                      <p className="font-mono text-[14px] font-semibold">{actItem.code}</p>
                      <p className="text-[13.5px] font-medium mt-0.5 truncate">{actItem.clientName}</p>
                      <p className="text-[12px] text-[var(--loa-text-muted)] truncate">
                        {actItem.installAddress || 'Sin dirección'}
                      </p>
                    </div>
                    <span className={getBadgeClasses(statusTone(actItem.finalStatus))}>
                      {actItem.finalStatus}
                    </span>
                  </div>

                  <StatusStepper status={actItem.finalStatus} />

                  <div className="pt-2 border-t border-[var(--loa-border)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setViewingAct(actItem)}
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                    >
                      <ExternalLink size={13} />
                      Ver acta
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditAct(actItem)}
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] text-[12.5px] font-medium cursor-pointer"
                    >
                      <Pencil size={13} />
                      Editar acta
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : tab === 'acts' ? (
          <div className="space-y-4">
            {/* Pill Search + Filter + Nueva acta */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search
                  size={16}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--loa-text-muted)] pointer-events-none"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar acta por código, cliente o dirección..."
                  className="w-full h-11 pl-10 pr-10 rounded-full bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13.5px] transition-colors"
                />
                {searching && (
                  <Loader2
                    size={15}
                    className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-[var(--loa-text-muted)]"
                  />
                )}
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                <div className="flex-1 min-w-0 sm:w-[175px]">
                  <CustomSelect
                    value={statusFilter}
                    onChange={setStatusFilter}
                    styleOverride="pill"
                    searchPlaceholder="Buscar estado..."
                    options={[
                      { value: 'Todos', label: 'Todos los estados' },
                      { value: 'En Proceso', label: 'En Proceso' },
                      { value: 'Completada', label: 'Completada' },
                      { value: 'Pendiente', label: 'Pendiente' },
                      { value: 'Observada', label: 'Observada' },
                      { value: 'Cancelada', label: 'Cancelada' },
                    ]}
                  />
                </div>
                <button
                  onClick={openNewAct}
                  className={`shrink-0 whitespace-nowrap ${primaryBtn.className}`}
                  style={primaryBtn.style}
                >
                  <Plus size={15} />
                  Nueva acta
                </button>
              </div>
            </div>

            {loading ? (
              <div className="loa-card py-16 flex items-center justify-center">
                <Loader2 size={24} className="animate-spin text-[var(--loa-text-muted)]" />
              </div>
            ) : acts.length === 0 ? (
              <div className="loa-card py-14 px-6 flex flex-col items-center text-center gap-3">
                <FileCheck2 size={24} className="text-[var(--loa-text-muted)]" />
                <p className="text-[14px] font-medium">Sin actas para mostrar</p>
                <button onClick={openNewAct} className={primaryBtn.className} style={primaryBtn.style}>
                  <Plus size={15} />
                  Registrar primera acta
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 md:space-y-0 md:grid md:grid-cols-2 md:gap-3">
                {acts.map((act) => (
                  <div key={act.id} className="md:hidden">
                    <MobileCollapsibleCard
                      header={
                        <div className="min-w-0 space-y-1">
                          <span className="inline-block text-[10.5px] font-mono px-2 py-0.5 rounded-full bg-[var(--loa-surface-muted)] text-[var(--loa-text-secondary)]">
                            {act.code}
                          </span>
                          <div className="text-[13.5px] font-semibold leading-snug break-words">
                            {act.clientName}
                          </div>
                          <p className="text-[12px] text-[var(--loa-text-muted)]">
                            {act.installAddress || 'Sin dirección'} {act.district ? `· ${act.district}` : ''}
                          </p>
                        </div>
                      }
                      badge={<span className={getBadgeClasses(statusTone(act.finalStatus))}>{act.finalStatus}</span>}
                    >
                      <StatusStepper status={act.finalStatus} />
                      <div className="grid grid-cols-2 gap-2 text-[12px]">
                        <div>
                          <span className="text-[var(--loa-text-muted)] block">Tipo</span>
                          <span className="font-medium">{act.actType}</span>
                        </div>
                        <div>
                          <span className="text-[var(--loa-text-muted)] block">Fecha</span>
                          <span className="font-medium">
                            {act.installDate ? String(act.installDate).slice(0, 10) : '—'}
                          </span>
                        </div>
                      </div>
                      <div className="pt-2 border-t border-[var(--loa-border)] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setViewingAct(act)}
                          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[var(--loa-border)] bg-[var(--loa-surface)] text-[12px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                        >
                          <ExternalLink size={13} />
                          Ver acta
                        </button>
                        <button
                          onClick={() => openEditAct(act)}
                          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] text-[12px] font-medium cursor-pointer"
                        >
                          <Pencil size={13} />
                          Editar
                        </button>
                      </div>
                    </MobileCollapsibleCard>
                  </div>
                ))}

                {acts.map((act) => (
                  <div key={`desk-${act.id}`} className="hidden md:flex loa-card p-4 flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-block text-[11px] font-mono px-2 py-0.5 rounded-full bg-[var(--loa-surface-muted)] text-[var(--loa-text-secondary)]">
                          {act.code}
                        </span>
                        <h4 className="text-[14.5px] font-semibold mt-1 truncate">{act.clientName}</h4>
                        <p className="text-[12px] text-[var(--loa-text-muted)] truncate">
                          {act.installAddress || 'Sin dirección'} {act.district ? `· ${act.district}` : ''}
                        </p>
                      </div>
                      <span className={getBadgeClasses(statusTone(act.finalStatus))}>{act.finalStatus}</span>
                    </div>
                    <StatusStepper status={act.finalStatus} />
                    <div className="pt-2 mt-auto border-t border-[var(--loa-border)] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setViewingAct(act)}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                      >
                        <ExternalLink size={13} />
                        Ver acta
                      </button>
                      <button
                        onClick={() => openEditAct(act)}
                        className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] text-[12px] font-medium cursor-pointer"
                      >
                        <Pencil size={13} />
                        Editar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : tab === 'backpack' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12.5px] text-[var(--loa-text-muted)]">
                <span>
                  {myBackpack
                    ? `${myBackpack.totalItems} producto(s) · S/ ${myBackpack.totalValue.toFixed(2)} en custodia`
                    : 'Sin productos asignados'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => loadMyBackpack(false)}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-full border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium cursor-pointer"
              >
                <RefreshCw size={13} className={backpackLoading ? 'animate-spin' : ''} />
                Actualizar
              </button>
            </div>

            {backpackLoading && !myBackpack ? (
              <div className="loa-card py-16 flex items-center justify-center">
                <Loader2 size={22} className="animate-spin text-[var(--loa-text-muted)]" />
              </div>
            ) : !myBackpack || myBackpack.items.length === 0 ? (
              <div className="loa-card py-14 px-5 text-center flex flex-col items-center gap-2">
                <Package size={26} className="text-[var(--loa-text-muted)]" />
                <p className="text-[14px] font-semibold">Tu mochila está vacía</p>
                <p className="text-[12.5px] text-[var(--loa-text-muted)]">
                  Cuando almacén te asigne equipos, materiales o EPP aparecerán aquí.
                </p>
              </div>
            ) : (
              (['SIMPLE', 'BULK', 'EPP'] as const).map((typeKey) => {
                const list = myBackpack.items.filter((i) => i.productType === typeKey);
                if (list.length === 0) return null;
                const meta =
                  typeKey === 'SIMPLE'
                    ? { label: 'Simple', icon: Box, cls: 'bg-blue-500/12 text-blue-600 dark:text-blue-400' }
                    : typeKey === 'BULK'
                    ? { label: 'A Granel', icon: Scale, cls: 'bg-violet-500/12 text-violet-600 dark:text-violet-400' }
                    : { label: 'EPP / Seg.', icon: ShieldCheck, cls: 'bg-amber-500/12 text-amber-600 dark:text-amber-400' };
                const Icon = meta.icon;
                return (
                  <div key={typeKey} className="loa-card overflow-hidden">
                    <div className="px-4 py-3 border-b border-[var(--loa-border)] flex items-center gap-2.5 bg-[var(--loa-surface-muted)]/30">
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${meta.cls}`}>
                        <Icon size={15} />
                      </span>
                      <h3 className="text-[13.5px] font-semibold">
                        {meta.label} ({list.length})
                      </h3>
                    </div>
                    <div className="divide-y divide-[var(--loa-border)]">
                      {list.map((item) => (
                        <div key={item.key} className="p-4 space-y-3">
                          <div className="flex items-center gap-3">
                            {item.photo ? (
                              <img
                                src={item.photo}
                                alt={item.name}
                                className="w-12 h-12 rounded-xl object-cover border border-[var(--loa-border)] shrink-0"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-xl bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] flex items-center justify-center text-[var(--loa-text-muted)] shrink-0">
                                <Package size={18} />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-[13.5px] font-semibold truncate">{item.name}</p>
                              <p className="text-[11px] font-mono text-[var(--loa-text-muted)] truncate">
                                {item.code}
                                {item.variantName ? ` · ${item.variantName}` : ''}
                                {item.serialMac ? ` · SN: ${item.serialMac}` : ''}
                              </p>
                              {item.alerts.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {item.alerts.map((a, idx) => (
                                    <span
                                      key={idx}
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                        a.severity === 'danger'
                                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                      }`}
                                    >
                                      <AlertTriangle size={10} />
                                      {a.label}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                            <span className="text-[13px] font-bold tabular-nums shrink-0 text-right">
                              {item.quantity} {item.unit}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => openBackpackRequest('REQUEST_MORE', item)}
                              className="h-9 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <ArrowUpRight size={13} className="text-blue-500" />
                              Solicitar más
                            </button>
                            <button
                              type="button"
                              onClick={() => openBackpackRequest('RETURN_REQUEST', item)}
                              className="h-9 rounded-xl border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <ArrowDownLeft size={13} className="text-amber-500" />
                              Devolver
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : tab === 'messages' ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="loa-card py-20 px-6 flex flex-col items-center text-center gap-3"
          >
            <div className="w-14 h-14 rounded-2xl bg-[var(--loa-surface-muted)] flex items-center justify-center text-[var(--loa-text-secondary)]">
              <MessageSquare size={24} />
            </div>
            <h2 className="text-[18px] font-semibold">Próximamente</h2>
            <p className="text-[13.5px] text-[var(--loa-text-muted)] max-w-xs">
              Aquí podrás recibir mensajes y notificaciones de soporte directamente en tiempo real.
            </p>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div className="loa-card p-5 space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 loa-avatar bg-[var(--loa-surface-muted)] border border-[var(--loa-border)] flex items-center justify-center font-semibold text-[18px] shrink-0 overflow-hidden">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    getInitials(user.name) || 'TC'
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="text-[16px] font-semibold truncate">{user.name}</h2>
                  <p className="text-[12.5px] text-[var(--loa-text-muted)] flex items-center gap-1.5 mt-0.5">
                    <Wrench size={13} />
                    Rol: Técnico
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--loa-border)] space-y-2.5 text-[13px]">
                <div className="flex items-center gap-2.5 text-[var(--loa-text-secondary)]">
                  <Mail size={15} className="text-[var(--loa-text-muted)] shrink-0" />
                  <span className="truncate">{user.email}</span>
                </div>
                <div className="flex items-center gap-2.5 text-[var(--loa-text-secondary)]">
                  <Building2 size={15} className="text-[var(--loa-text-muted)] shrink-0" />
                  <span className="truncate">{user.tenant?.name || 'Empresa'}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="w-full h-12 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 font-medium text-[14px] inline-flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer transition-opacity"
            >
              <LogOut size={17} />
              Cerrar sesión
            </button>
          </motion.div>
        )}
      </div>

      {/* Floating Pill Bottom Navbar (móvil) */}
      {mode === 'list' && (
        <div className="md:hidden fixed bottom-4 left-4 right-4 z-30 flex justify-center pointer-events-none">
          <nav className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-full bg-[var(--loa-surface)]/95 backdrop-blur-xl border border-[var(--loa-border)] shadow-[var(--loa-shadow-popover)]">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={`relative h-11 rounded-full inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? 'px-4 text-[var(--loa-btn-text)]'
                      : 'w-11 text-[var(--loa-text-muted)] hover:text-[var(--loa-text)]'
                  }`}
                  aria-label={item.label}
                >
                  {active && (
                    <motion.span
                      layoutId="tech-float-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-[var(--loa-btn-bg)]"
                    />
                  )}
                  <Icon size={18} strokeWidth={active ? 2 : 1.75} className="relative z-10 shrink-0" />
                  {active && <span className="relative z-10 text-[12.5px] font-medium">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>
      )}
      {/* Visor de acta dentro del apartado */}
      <AnimatePresence>
        {viewingAct && (
          <InAppDocumentViewer
            title={viewingAct.code || 'Acta de Instalación'}
            subtitle={viewingAct.clientName}
            publicPath={`/p/acta/${viewingAct.id}`}
            onClose={() => setViewingAct(null)}
            extraAction={
              <button
                type="button"
                onClick={() => {
                  const target = viewingAct;
                  setViewingAct(null);
                  openEditAct(target);
                }}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-medium text-[var(--loa-text)] cursor-pointer"
              >
                <Pencil size={13} />
                <span className="hidden sm:inline">Editar</span>
              </button>
            }
          >
            <InstallationActPreview act={viewingAct} tenant={user.tenant} />
          </InAppDocumentViewer>
        )}
      </AnimatePresence>

      {/* Modal Solicitar más / Devolver con evidencia foto/video */}
      <AnimatePresence>
        {reqModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 bg-black/55 backdrop-blur-xs"
            onClick={() => setReqModal(null)}
          >
            <motion.form
              onSubmit={handleSubmitBackpackRequest}
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="w-full max-w-md rounded-2xl bg-[var(--loa-surface)] border border-[var(--loa-border)] shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3.5 border-b border-[var(--loa-border)] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold truncate">
                    {reqModal.kind === 'REQUEST_MORE' ? 'Solicitar más material' : 'Devolver con evidencia'}
                  </h3>
                  <p className="text-[11.5px] text-[var(--loa-text-muted)] truncate">{reqModal.item.name}</p>
                </div>
                <button type="button" onClick={() => setReqModal(null)} className="p-1.5 rounded-lg cursor-pointer">
                  <X size={16} />
                </button>
              </div>

              <div className="p-4 space-y-3">
                <div>
                  <label className="block text-[12px] font-semibold mb-1">
                    Cantidad ({reqModal.item.unit})
                  </label>
                  <input
                    type="number"
                    min={reqModal.item.productType === 'BULK' ? 0.01 : 1}
                    max={reqModal.kind === 'RETURN_REQUEST' ? reqModal.item.quantity : undefined}
                    step={reqModal.item.productType === 'BULK' ? '0.01' : '1'}
                    value={reqQty}
                    onChange={(e) => setReqQty(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[var(--loa-bg)] border border-[var(--loa-border)] outline-none text-[13px]"
                  />
                </div>

                {reqModal.kind === 'RETURN_REQUEST' && (
                  <>
                    <div>
                      <label className="block text-[12px] font-semibold mb-1">Estado del producto</label>
                      <CustomSelect
                        value={reqCondition}
                        onChange={(v) => setReqCondition(v as 'BUENO' | 'DANADO' | 'EXTRAVIADO')}
                        options={[
                          { value: 'BUENO', label: 'Buen estado' },
                          { value: 'DANADO', label: 'Dañado / Defectuoso' },
                          { value: 'EXTRAVIADO', label: 'Extraviado' },
                        ]}
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[12px] font-semibold">
                        Foto o video de evidencia * ({reqEvidences.length}/5)
                      </label>
                      <label className="w-full h-11 rounded-xl border border-dashed border-[var(--loa-border-strong)] bg-[var(--loa-bg)] hover:bg-[var(--loa-surface-hover)] flex items-center justify-center gap-2 text-[12.5px] font-semibold cursor-pointer">
                        <Camera size={16} className="text-[var(--loa-accent)]" />
                        Tomar foto / grabar video
                        <input
                          type="file"
                          accept="image/*,video/*"
                          capture="environment"
                          multiple
                          className="hidden"
                          onChange={(e) => handleEvidencePick(e.target.files)}
                        />
                      </label>

                      {reqEvidences.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {reqEvidences.map((ev, idx) => (
                            <div key={idx} className="relative w-14 h-14 rounded-lg overflow-hidden border border-[var(--loa-border)]">
                              {ev.type === 'image' ? (
                                <img src={ev.dataUrl} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <video src={ev.dataUrl} className="w-full h-full object-cover" />
                              )}
                              <button
                                type="button"
                                onClick={() => setReqEvidences((p) => p.filter((_, i) => i !== idx))}
                                className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                              >
                                <X size={11} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-[12px] font-semibold mb-1">Nota (opcional)</label>
                  <textarea
                    rows={2}
                    value={reqNotes}
                    onChange={(e) => setReqNotes(e.target.value)}
                    placeholder="Motivo o detalle..."
                    className="w-full p-2.5 rounded-xl bg-[var(--loa-bg)] border border-[var(--loa-border)] outline-none text-[13px]"
                  />
                </div>
              </div>

              <div className="px-4 py-3 border-t border-[var(--loa-border)] flex justify-end gap-2">
                <button type="button" onClick={() => setReqModal(null)} className="px-4 h-9 rounded-xl border border-[var(--loa-border)] text-[12.5px] cursor-pointer">
                  Cancelar
                </button>
                <button type="submit" disabled={reqSubmitting} className={primaryBtn.className} style={primaryBtn.style}>
                  {reqSubmitting ? <Loader2 size={14} className="animate-spin" /> : null}
                  Enviar solicitud
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
