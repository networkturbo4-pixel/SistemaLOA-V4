import { useState, useEffect, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Calendar, Save, Plus, Building2 } from 'lucide-react';
import type { RoleDefinition, TenantInfo, User } from '../types';
import { useDesign } from '../context/DesignContext';
import { apiRequest } from '../lib/api';
import { DatePicker } from './DatePicker';
import { CustomSelect } from './CustomSelect';
import { TimePicker } from './TimePicker';

const DAYS = [
  { code: 'LUN', short: 'LUN', full: 'Lunes' },
  { code: 'MAR', short: 'MAR', full: 'Martes' },
  { code: 'MIE', short: 'MIÉ', full: 'Miércoles' },
  { code: 'JUE', short: 'JUE', full: 'Jueves' },
  { code: 'VIE', short: 'VIE', full: 'Viernes' },
  { code: 'SAB', short: 'SÁB', full: 'Sábado' },
  { code: 'DOM', short: 'DOM', full: 'Domingo' },
];

const SHIFT_PRESETS = [
  { label: '08:00 - 17:00', in: '08:00', out: '17:00' },
  { label: '08:30 - 17:30', in: '08:30', out: '17:30' },
  { label: '09:00 - 18:00', in: '09:00', out: '18:00' },
];

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  PEN: 'S/',
  EUR: '€',
  MXN: '$',
  COP: '$',
  CLP: '$',
  ARS: '$',
  BRL: 'R$',
};

interface UserFormModalProps {
  open: boolean;
  editingUser: User | null;
  tenant: TenantInfo | null;
  roles: RoleDefinition[];
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>, editingId: string | null) => Promise<void>;
}

function toInputDate(val?: string | null): string {
  if (!val) return '';
  return val.slice(0, 10);
}

export function UserFormModal({
  open,
  editingUser,
  tenant,
  roles,
  onClose,
  onSubmit,
}: UserFormModalProps) {
  const { getButtonClasses } = useDesign();
  const primaryBtn = getButtonClasses();
  const currencySymbol = CURRENCY_SYMBOLS[tenant?.currency || 'PEN'] || '$';

  // Sección 1: Información Personal & Contacto
  const [name, setName] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [branch, setBranch] = useState('');
  const [selectedBranches, setSelectedBranches] = useState<string[]>([]);
  const [branchInput, setBranchInput] = useState('');
  const [availableTenants, setAvailableTenants] = useState<TenantInfo[]>([]);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState('');

  // Sección 2: Cargo, Remuneración & Horario
  const [title, setTitle] = useState('');
  const [baseSalary, setBaseSalary] = useState('0.00');
  const [monthlyBonus, setMonthlyBonus] = useState('0.00');
  const [bonusReason, setBonusReason] = useState('');
  const [workMode, setWorkMode] = useState('Oficina (Huella Dactilar)');
  const [checkInTime, setCheckInTime] = useState('08:00');
  const [checkOutTime, setCheckOutTime] = useState('17:00');
  const [shiftLabel, setShiftLabel] = useState('08:00 - 17:00');
  const [workDays, setWorkDays] = useState<string[]>(['LUN', 'MAR', 'MIE', 'JUE', 'VIE']);

  // Sección 3: Expediente Laboral, Régimen de Pensión & Planilla
  const [contractType, setContractType] = useState('Plazo Fijo (Renovable)');
  const [hireDate, setHireDate] = useState('');
  const [contractEndDate, setContractEndDate] = useState('');
  const [pensionRegime, setPensionRegime] = useState('AFP Integra - Comisión Mixta (11.37%)');
  const [vacationDays, setVacationDays] = useState('0');
  const [accountStatus, setAccountStatus] = useState(
    'Activo / En funciones (Habilitado para turnos y asistencias)',
  );

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    apiRequest<{ tenants: TenantInfo[] }>('/tenants')
      .then((res) => setAvailableTenants(Array.isArray(res.tenants) ? res.tenants : []))
      .catch(() => setAvailableTenants(tenant ? [tenant] : []));
    const parseBranches = (raw?: string | null): string[] =>
      String(raw || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    if (editingUser) {
      setName(editingUser.name || '');
      setDocumentId(editingUser.documentId || '');
      const initialBranches = parseBranches(editingUser.branch || tenant?.name || '');
      setSelectedBranches(initialBranches);
      setBranch(initialBranches.join(', '));
      setBranchInput('');
      setPhone(editingUser.phone || '');
      setEmail(editingUser.email || '');
      setEmergencyContact(editingUser.emergencyContact || '');
      setPassword('');
      setRoleId(editingUser.roleId || '');

      setTitle(editingUser.title || '');
      setBaseSalary(String(editingUser.baseSalary ?? '0.00'));
      setMonthlyBonus(String(editingUser.monthlyBonus ?? '0.00'));
      setBonusReason(editingUser.bonusReason || '');
      setWorkMode(editingUser.workMode || 'Oficina (Huella Dactilar)');
      setCheckInTime(editingUser.checkInTime || '08:00');
      setCheckOutTime(editingUser.checkOutTime || '17:00');
      setShiftLabel(editingUser.shiftLabel || '08:00 - 17:00');
      setWorkDays(
        Array.isArray(editingUser.workDays) && editingUser.workDays.length > 0
          ? editingUser.workDays
          : ['LUN', 'MAR', 'MIE', 'JUE', 'VIE'],
      );

      setContractType(editingUser.contractType || 'Plazo Fijo (Renovable)');
      setHireDate(toInputDate(editingUser.hireDate));
      setContractEndDate(toInputDate(editingUser.contractEndDate));
      setPensionRegime(editingUser.pensionRegime || 'AFP Integra - Comisión Mixta (11.37%)');
      setVacationDays(String(editingUser.vacationDays ?? 0));
      setAccountStatus(
        editingUser.accountStatus ||
          'Activo / En funciones (Habilitado para turnos y asistencias)',
      );
    } else {
      setName('');
      setDocumentId('');
      const initialBranches = tenant?.name ? [tenant.name] : [];
      setSelectedBranches(initialBranches);
      setBranch(initialBranches.join(', '));
      setBranchInput('');
      setPhone('');
      setEmail('');
      setEmergencyContact('');
      setPassword('');
      setRoleId(roles[0]?.id || '');

      setTitle('');
      setBaseSalary('0.00');
      setMonthlyBonus('0.00');
      setBonusReason('');
      setWorkMode('Oficina (Huella Dactilar)');
      setCheckInTime('08:00');
      setCheckOutTime('17:00');
      setShiftLabel('08:00 - 17:00');
      setWorkDays(['LUN', 'MAR', 'MIE', 'JUE', 'VIE']);

      setContractType('Plazo Fijo (Renovable)');
      setHireDate('');
      setContractEndDate('');
      setPensionRegime('AFP Integra - Comisión Mixta (11.37%)');
      setVacationDays('15');
      setAccountStatus('Activo / En funciones (Habilitado para turnos y asistencias)');
    }
  }, [open, editingUser, tenant?.name, roles]);

  const toggleDay = (code: string) => {
    setWorkDays((prev) =>
      prev.includes(code) ? prev.filter((d) => d !== code) : [...prev, code],
    );
  };

  const restDays = DAYS.filter((d) => !workDays.includes(d.code)).map((d) => d.full);

  const toggleBranch = (label: string) => {
    const clean = label.trim();
    if (!clean) return;
    setSelectedBranches((prev) => {
      const exists = prev.some((b) => b.toLowerCase() === clean.toLowerCase());
      const next = exists
        ? prev.filter((b) => b.toLowerCase() !== clean.toLowerCase())
        : [...prev, clean];
      setBranch(next.join(', '));
      return next;
    });
  };

  const addCustomBranch = () => {
    const clean = branchInput.trim();
    if (!clean) return;
    setSelectedBranches((prev) => {
      if (prev.some((b) => b.toLowerCase() === clean.toLowerCase())) return prev;
      const next = [...prev, clean];
      setBranch(next.join(', '));
      return next;
    });
    setBranchInput('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const finalBranches = selectedBranches.length > 0
      ? selectedBranches
      : branchInput.trim()
      ? [branchInput.trim()]
      : tenant?.name
      ? [tenant.name]
      : [];
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        documentId: documentId.trim(),
        branch: finalBranches.join(', '),
        phone: phone.trim(),
        email: email.trim(),
        emergencyContact: emergencyContact.trim(),
        roleId: roleId || null,
        title: title.trim() || 'Miembro del equipo',
        baseSalary: Number(baseSalary) || 0,
        monthlyBonus: Number(monthlyBonus) || 0,
        bonusReason: bonusReason.trim(),
        workMode,
        checkInTime,
        checkOutTime,
        shiftLabel,
        workDays,
        contractType,
        hireDate: hireDate || null,
        contractEndDate: contractEndDate || null,
        pensionRegime,
        vacationDays: Number(vacationDays) || 0,
        accountStatus,
      };
      if (password.trim()) payload.password = password.trim();

      await onSubmit(payload, editingUser?.id || null);
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13.5px] text-[var(--loa-text)] transition-colors';
  const labelCls = 'block text-[12px] font-semibold text-[var(--loa-text)] mb-1.5';
  const hintCls = 'text-[11px] text-[var(--loa-text-muted)] mt-1';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[90] flex items-center justify-center p-2.5 sm:p-5 bg-black/45 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.14 } }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className="w-full max-w-[960px] max-h-[92dvh] sm:max-h-[92vh] bg-[var(--loa-bg)] border border-[var(--loa-border)] rounded-2xl sm:rounded-[24px] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header fijo */}
            <div className="shrink-0 flex items-center justify-between gap-2 px-4 sm:px-6 py-3.5 sm:py-4 bg-[var(--loa-surface)] border-b border-[var(--loa-border)]">
              <h3 className="text-[15.5px] sm:text-[16.5px] font-semibold text-[var(--loa-text)] truncate">
                {editingUser ? `Editar usuario — ${editingUser.name}` : 'Crear nuevo usuario'}
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Cuerpo scrollable con las 3 secciones */}
            <form
              id="loa-user-form"
              onSubmit={handleSubmit}
              autoComplete="off"
              data-form-type="other"
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              {/* SECCIÓN 1: Información Personal & Contacto */}
              <div className="loa-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[12px] font-bold flex items-center justify-center">
                      1
                    </span>
                    <h4 className="text-[14px] font-semibold text-[var(--loa-text)]">
                      Información Personal & Contacto
                    </h4>
                  </div>
                  <span className="text-[11.5px] text-[var(--loa-text-muted)] hidden sm:inline">
                    Identificación y medios de comunicación
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className={labelCls}>Nombre Completo *</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="off"
                      placeholder="Ej: César Administrador"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>DNI / Cédula de Identidad *</label>
                    <input
                      required
                      value={documentId}
                      onChange={(e) => setDocumentId(e.target.value)}
                      autoComplete="off"
                      placeholder="Ej: 70891234"
                      className={inputCls}
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className={labelCls}>Empresas / Sedes Asignadas * (puedes elegir varias)</label>
                    <div className="p-3 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] space-y-2.5">
                      {/* Chips seleccionadas */}
                      {selectedBranches.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {selectedBranches.map((b) => (
                            <span
                              key={b}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)] text-[12px] font-medium"
                            >
                              <Building2 size={12} />
                              {b}
                              <button
                                type="button"
                                onClick={() => toggleBranch(b)}
                                className="hover:text-rose-500 cursor-pointer"
                                aria-label={`Quitar ${b}`}
                              >
                                <X size={12} />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Selector rápido de empresas/tenants disponibles */}
                      {availableTenants.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {availableTenants.map((t) => {
                            const active = selectedBranches.some(
                              (b) => b.toLowerCase() === t.name.toLowerCase(),
                            );
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => toggleBranch(t.name)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11.5px] font-medium cursor-pointer transition-colors ${
                                  active
                                    ? 'border-[var(--loa-accent)] bg-[var(--loa-accent-soft)]/60 text-[var(--loa-accent-text)]'
                                    : 'border-[var(--loa-border)] bg-[var(--loa-surface-muted)]/50 text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)]'
                                }`}
                              >
                                <Plus size={11} className={active ? 'rotate-45 transition-transform' : ''} />
                                {t.name}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Agregar sede personalizada */}
                      <div className="flex gap-2">
                        <input
                          value={branchInput}
                          onChange={(e) => setBranchInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addCustomBranch();
                            }
                          }}
                          placeholder="Agregar otra sede o sucursal (Enter)..."
                          className="flex-1 min-w-0 h-9 px-3 rounded-lg bg-[var(--loa-surface-muted)]/45 border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[12.5px] text-[var(--loa-text)]"
                        />
                        <button
                          type="button"
                          onClick={addCustomBranch}
                          disabled={!branchInput.trim()}
                          className="shrink-0 h-9 px-3 rounded-lg border border-[var(--loa-border)] bg-[var(--loa-surface)] hover:bg-[var(--loa-surface-hover)] text-[12px] font-semibold text-[var(--loa-text)] cursor-pointer disabled:opacity-40"
                        >
                          + Agregar
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Teléfono / Celular *</label>
                    <input
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      autoComplete="off"
                      placeholder="Ej: +51 987 654 321"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Correo Electrónico *</label>
                    <input
                      required
                      type="email"
                      name="loa-user-email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="off"
                      data-lpignore="true"
                      data-1p-ignore="true"
                      placeholder="Ej: usuario@empresa.com"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Contacto de Emergencia</label>
                    <input
                      value={emergencyContact}
                      onChange={(e) => setEmergencyContact(e.target.value)}
                      autoComplete="off"
                      placeholder="Ej: +51 999 111 222 (Familiar)"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>
                      {editingUser ? 'Nueva Contraseña (opcional)' : 'Contraseña de Acceso *'}
                    </label>
                    <input
                      required={!editingUser}
                      type="password"
                      name="loa-user-secret"
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      data-lpignore="true"
                      data-1p-ignore="true"
                      data-form-type="other"
                      placeholder="Mínimo 6 caracteres"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Rol RBAC</label>
                    <CustomSelect
                      value={roleId}
                      onChange={setRoleId}
                      placeholder="Seleccionar rol"
                      options={roles.map((r) => ({ value: r.id, label: r.name }))}
                    />
                  </div>
                </div>
              </div>

              {/* SECCIÓN 2: Cargo, Remuneración & Horario */}
              <div className="loa-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400 text-[12px] font-bold flex items-center justify-center">
                      2
                    </span>
                    <h4 className="text-[14px] font-semibold text-[var(--loa-text)]">
                      Cargo, Remuneración & Horario
                    </h4>
                  </div>
                  <span className="text-[11.5px] text-[var(--loa-text-muted)] hidden sm:inline">
                    Asistencia y compensación mensual
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className={labelCls}>Cargo / Puesto Asignado *</label>
                    <input
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ej: Ingeniero de Redes NOC"
                      className={inputCls}
                    />
                    <p className={hintCls}>Función operativa o admin</p>
                  </div>

                  <div>
                    <label className={labelCls}>Salario Base Mensual *</label>
                    <div className="flex items-center rounded-xl border border-[var(--loa-border)] focus-within:border-[var(--loa-accent)] bg-[var(--loa-surface)] overflow-hidden">
                      <span className="px-3 py-2.5 text-[12.5px] font-medium text-[var(--loa-text-muted)] bg-[var(--loa-surface-muted)] border-r border-[var(--loa-border)]">
                        {currencySymbol}
                      </span>
                      <input
                        required
                        type="number"
                        step="0.01"
                        min="0"
                        value={baseSalary}
                        onChange={(e) => setBaseSalary(e.target.value)}
                        className="w-full px-3 py-2.5 bg-transparent text-[13.5px] text-[var(--loa-text)] outline-none tabular-nums"
                      />
                    </div>
                    <p className={hintCls}>Básico según contrato</p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[12px] font-semibold text-[var(--loa-text)]">
                        Bono Mensual
                      </label>
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-medium">
                        Opcional
                      </span>
                    </div>
                    <div className="flex items-center rounded-xl border border-[var(--loa-border)] focus-within:border-[var(--loa-accent)] bg-[var(--loa-surface)] overflow-hidden">
                      <span className="px-3 py-2.5 text-[12.5px] font-medium text-[var(--loa-text-muted)] bg-[var(--loa-surface-muted)] border-r border-[var(--loa-border)]">
                        {currencySymbol}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={monthlyBonus}
                        onChange={(e) => setMonthlyBonus(e.target.value)}
                        className="w-full px-3 py-2.5 bg-transparent text-[13.5px] text-[var(--loa-text)] outline-none tabular-nums"
                      />
                    </div>
                    <input
                      value={bonusReason}
                      onChange={(e) => setBonusReason(e.target.value)}
                      placeholder="Motivo (ej: Campo, Productividad)"
                      className="w-full px-3 py-1.5 rounded-lg bg-[var(--loa-surface)] border border-[var(--loa-border)] text-[11.5px] text-[var(--loa-text)] outline-none focus:border-[var(--loa-accent)]"
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Modalidad de Trabajo *</label>
                    <CustomSelect
                      value={workMode}
                      onChange={setWorkMode}
                      options={[
                        { value: 'Oficina (Huella Dactilar)', label: 'Oficina (Huella Dactilar)' },
                        { value: 'Remoto', label: 'Remoto' },
                        { value: 'Híbrido', label: 'Híbrido' },
                        { value: 'Campo', label: 'Campo' },
                      ]}
                    />
                    <p className={hintCls}>Control de marcación</p>
                  </div>
                </div>

                {/* Horario ingreso / salida / turno */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[var(--loa-border)]">
                  <div>
                    <label className={labelCls}>
                      <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 mr-1.5" />
                      Hora Ingreso Oficial (Reloj) *
                    </label>
                    <TimePicker
                      value={checkInTime}
                      onChange={(val) => {
                        setCheckInTime(val);
                        setShiftLabel(`${val} - ${checkOutTime}`);
                      }}
                    />
                    <p className={hintCls}>Base para cálculo de puntualidad / tardanza</p>
                  </div>
                  <div>
                    <label className={labelCls}>
                      <span className="inline-block w-2 h-2 rounded-full bg-rose-500 mr-1.5" />
                      Hora Salida Oficial (Reloj) *
                    </label>
                    <TimePicker
                      value={checkOutTime}
                      onChange={(val) => {
                        setCheckOutTime(val);
                        setShiftLabel(`${checkInTime} - ${val}`);
                      }}
                    />
                    <p className={hintCls}>Control de fin de jornada y horas extras</p>
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className="text-[12px] font-semibold text-[var(--loa-text)]">
                        Horario / Turno
                      </label>
                      <div className="flex items-center gap-1">
                        {SHIFT_PRESETS.map((p) => (
                          <button
                            type="button"
                            key={p.label}
                            onClick={() => {
                              setCheckInTime(p.in);
                              setCheckOutTime(p.out);
                              setShiftLabel(p.label);
                            }}
                            className="px-1.5 py-0.5 rounded bg-[var(--loa-surface-muted)] hover:bg-[var(--loa-accent-soft)] text-[10px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                          >
                            {p.in}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      value={shiftLabel}
                      onChange={(e) => setShiftLabel(e.target.value)}
                      placeholder="08:00 - 17:00"
                      className={inputCls}
                    />
                  </div>
                </div>

                {/* Días de trabajo semanal */}
                <div className="space-y-2.5 pt-2 border-t border-[var(--loa-border)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Calendar size={14} className="text-[var(--loa-accent)]" />
                      <span className="text-[12px] font-semibold uppercase tracking-wide text-[var(--loa-text)]">
                        Días de Trabajo Semanal *
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)] text-[11px] font-semibold">
                        {workDays.length}d seleccionados
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {[
                        { label: 'Lun - Vie (5d)', days: ['LUN', 'MAR', 'MIE', 'JUE', 'VIE'] },
                        { label: 'Lun - Sáb (6d)', days: ['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB'] },
                        { label: 'Todos (7d)', days: DAYS.map((d) => d.code) },
                      ].map((preset) => (
                        <button
                          type="button"
                          key={preset.label}
                          onClick={() => setWorkDays(preset.days)}
                          className="px-2.5 py-1 rounded-lg border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[11px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                    {DAYS.map((day) => {
                      const active = workDays.includes(day.code);
                      return (
                        <button
                          type="button"
                          key={day.code}
                          onClick={() => toggleDay(day.code)}
                          className={`py-3 px-2 rounded-xl border text-center transition-all cursor-pointer ${
                            active
                              ? 'bg-[var(--loa-accent)] border-[var(--loa-accent)] text-white shadow-xs'
                              : 'bg-[var(--loa-surface)] border-[var(--loa-border)] text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)]'
                          }`}
                        >
                          <p className="text-[12.5px] font-bold leading-none">{day.short}</p>
                          <p className={`text-[10.5px] mt-1 ${active ? 'text-white/85' : ''}`}>
                            {day.full}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between text-[11px] text-[var(--loa-text-muted)]">
                    <span>Clic: Activar / Desactivar día laboral</span>
                    <span>
                      Descanso: {restDays.length > 0 ? restDays.join(', ') : 'Ninguno'}
                    </span>
                  </div>
                </div>
              </div>

              {/* SECCIÓN 3: Expediente Laboral, Régimen de Pensión & Planilla */}
              <div className="loa-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-400 text-[12px] font-bold flex items-center justify-center">
                      3
                    </span>
                    <h4 className="text-[14px] font-semibold text-[var(--loa-text)]">
                      Expediente Laboral, Régimen de Pensión & Planilla
                    </h4>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-violet-500/10 text-violet-600 dark:text-violet-400 text-[11px] font-medium hidden sm:inline">
                    Normativa SBS / ONP
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className={labelCls}>Tipo de Contrato</label>
                    <CustomSelect
                      value={contractType}
                      onChange={setContractType}
                      options={[
                        { value: 'Plazo Fijo (Renovable)', label: 'Plazo Fijo (Renovable)' },
                        { value: 'Indeterminado', label: 'Indeterminado' },
                        { value: 'Locación de Servicios', label: 'Locación de Servicios' },
                        { value: 'Part-Time', label: 'Part-Time' },
                        { value: 'Prácticas', label: 'Prácticas' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Fecha de Ingreso</label>
                    <DatePicker value={hireDate} onChange={setHireDate} />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[12px] font-semibold text-[var(--loa-text)]">
                        Fin Contrato (Alerta 15d)
                      </label>
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 text-[10px] font-medium">
                        Aviso
                      </span>
                    </div>
                    <DatePicker value={contractEndDate} onChange={setContractEndDate} />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className={labelCls}>Régimen de Pensión (AFP / ONP) *</label>
                    <CustomSelect
                      value={pensionRegime}
                      onChange={setPensionRegime}
                      options={[
                        { value: 'AFP Integra - Comisión Mixta (11.37%)', label: 'AFP Integra - Comisión Mixta (11.37%)' },
                        { value: 'AFP Integra - Comisión Flujo (12.92%)', label: 'AFP Integra - Comisión Flujo (12.92%)' },
                        { value: 'AFP Prima - Comisión Mixta (11.37%)', label: 'AFP Prima - Comisión Mixta (11.37%)' },
                        { value: 'AFP Profuturo - Comisión Mixta (11.37%)', label: 'AFP Profuturo - Comisión Mixta (11.37%)' },
                        { value: 'AFP Habitat - Comisión Mixta (11.37%)', label: 'AFP Habitat - Comisión Mixta (11.37%)' },
                        { value: 'ONP - Sistema Nacional (13.00%)', label: 'ONP - Sistema Nacional (13.00%)' },
                        { value: 'Sin Régimen / Recibo por Honorarios', label: 'Sin Régimen / Recibo por Honorarios' },
                      ]}
                    />
                    <p className={hintCls}>
                      Normativa SBS: Aporte Fondo (10.00%) + Seguro SIS (1.37%) + Comisión de la AFP.
                    </p>
                  </div>
                  <div>
                    <label className={labelCls}>Días Vacaciones Acum.</label>
                    <input
                      type="number"
                      min="0"
                      value={vacationDays}
                      onChange={(e) => setVacationDays(e.target.value)}
                      className={inputCls}
                    />
                    <p className={hintCls}>Saldo de descanso remunerado</p>
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Estado de la Cuenta del Colaborador</label>
                  <CustomSelect
                    value={accountStatus}
                    onChange={setAccountStatus}
                    options={[
                      {
                        value: 'Activo / En funciones (Habilitado para turnos y asistencias)',
                        label: 'Activo / En funciones (Habilitado para turnos y asistencias)',
                      },
                      {
                        value: 'De vacaciones (Pausa temporal de asistencia)',
                        label: 'De vacaciones (Pausa temporal de asistencia)',
                      },
                      {
                        value: 'Suspendido (Acceso bloqueado)',
                        label: 'Suspendido (Acceso bloqueado)',
                      },
                      {
                        value: 'Cesado (Inactivo permanentemente)',
                        label: 'Cesado (Inactivo permanentemente)',
                      },
                    ]}
                  />
                </div>
              </div>
            </form>

            {/* Footer fijo */}
            <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-2.5 px-4 sm:px-6 py-3.5 sm:py-4 bg-[var(--loa-surface)] border-t border-[var(--loa-border)]">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-4 h-10 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[13px] font-medium text-[var(--loa-text-secondary)] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="loa-user-form"
                disabled={submitting}
                className={`w-full sm:w-auto justify-center ${primaryBtn.className}`}
                style={primaryBtn.style}
              >
                <Save size={15} />
                {submitting
                  ? 'Guardando...'
                  : editingUser
                  ? 'Guardar cambios'
                  : 'Crear usuario'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
