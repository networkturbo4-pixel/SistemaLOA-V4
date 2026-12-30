import { useState, useRef, useEffect, type KeyboardEvent, type ChangeEvent, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Plus,
  FileText,
  Camera,
  Video,
  MapPin,
  AudioLines,
  ArrowUp,
  ChevronDown,
  Bot,
  User as UserIcon,
  Lock,
  Loader2,
  Trash2,
  Send,
  X,
  Sparkles,
  Sticker,
} from 'lucide-react';

import { useDesign } from '../../context/DesignContext';

export type ChatComposerMode = 'bot' | 'user';

interface ChatComposerProps {
  value: string;
  onChange: (val: string) => void;
  mode: ChatComposerMode;
  onModeChange: (mode: ChatComposerMode) => void;
  sending: boolean;
  onSendText: () => void;
  onSendFile: (file: File, kind: 'document' | 'image' | 'video' | 'sticker') => Promise<void>;
  onSendAudio: (blob: Blob, durationSec: number) => Promise<void>;
  onSendLocation: (loc: { latitude: number; longitude: number; name?: string; address?: string }) => Promise<void>;
}

export function ChatComposer({
  value,
  onChange,
  mode,
  onModeChange,
  sending,
  onSendText,
  onSendFile,
  onSendAudio,
  onSendLocation,
}: ChatComposerProps) {
  const { showToast } = useDesign();
  const [attachOpen, setAttachOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [locationModal, setLocationModal] = useState(false);
  const [locLat, setLocLat] = useState('');
  const [locLng, setLocLng] = useState('');
  const [locName, setLocName] = useState('');
  const [locAddress, setLocAddress] = useState('');
  const [locLoading, setLocLoading] = useState(false);

  // Audio recording state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const attachRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const camInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const stickerInputRef = useRef<HTMLInputElement>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const isBotLocked = mode === 'bot';
  const hasText = value.trim().length > 0;
  const busy = sending || uploadingMedia;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (attachRef.current && !attachRef.current.contains(e.target as Node)) {
        setAttachOpen(false);
      }
      if (modeRef.current && !modeRef.current.contains(e.target as Node)) {
        setModeOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [value]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isBotLocked && hasText && !busy) {
        onSendText();
      }
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>, kind: 'document' | 'image' | 'video' | 'sticker') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAttachOpen(false);
    setUploadingMedia(true);
    try {
      await onSendFile(file, kind);
    } finally {
      setUploadingMedia(false);
    }
  };

  const startRecording = async () => {
    if (isBotLocked || busy || recording) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showToast('Tu navegador no soporta grabación de audio.', 'warning');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.start();
      setRecordSeconds(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      // Mic permission denied
    }
  };

  const stopRecording = (send: boolean) => {
    const recorder = recorderRef.current;
    const duration = recordSeconds;
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
    setRecordSeconds(0);

    if (!recorder) return;

    recorder.onstop = async () => {
      const mimeType = recorder.mimeType || 'audio/webm';
      const blob = new Blob(chunksRef.current, { type: mimeType });
      chunksRef.current = [];
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (send && blob.size > 0) {
        setUploadingMedia(true);
        try {
          await onSendAudio(blob, Math.max(duration, 1));
        } finally {
          setUploadingMedia(false);
        }
      }
    };

    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    recorderRef.current = null;
  };

  const fillCurrentGps = () => {
    if (!navigator.geolocation) return;
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocLat(pos.coords.latitude.toFixed(6));
        setLocLng(pos.coords.longitude.toFixed(6));
        setLocLoading(false);
      },
      () => setLocLoading(false),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleSubmitLocation = async (e: FormEvent) => {
    e.preventDefault();
    const lat = Number(locLat);
    const lng = Number(locLng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;
    setUploadingMedia(true);
    try {
      await onSendLocation({
        latitude: lat,
        longitude: lng,
        name: locName.trim() || undefined,
        address: locAddress.trim() || undefined,
      });
      setLocationModal(false);
      setLocLat('');
      setLocLng('');
      setLocName('');
      setLocAddress('');
    } finally {
      setUploadingMedia(false);
    }
  };

  return (
    <div className="p-2.5 sm:p-3 border-t border-[var(--loa-border)] bg-[var(--loa-bg)]/35 shrink-0">
      {/* Inputs ocultos para adjuntar archivos */}
      <input
        ref={docInputRef}
        type="file"
        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rar"
        className="hidden"
        onChange={(e) => handleFileChange(e, 'document')}
      />
      <input
        ref={camInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFileChange(e, 'image')}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => handleFileChange(e, 'video')}
      />
      <input
        ref={stickerInputRef}
        type="file"
        accept="image/webp,image/png,image/gif"
        className="hidden"
        onChange={(e) => handleFileChange(e, 'sticker')}
      />

      {/* Contenedor estilo Imagen 1 / Grabadora moderna tipo IA */}
      <AnimatePresence mode="wait">
        {recording ? (
          <motion.div
            key="ai-recorder"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.14 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="relative rounded-[24px] p-[1.5px] overflow-hidden shadow-[0_8px_30px_rgba(99,102,241,0.22)]"
          >
            {/* Borde / aurora brillante animada tipo IA */}
            <motion.div
              aria-hidden="true"
              animate={{ backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'linear' }}
              style={{ backgroundSize: '220% 220%' }}
              className="absolute inset-0 bg-gradient-to-r from-[#06B6D4] via-[#7C3AED] to-[#EC4899]"
            />

            <div className="relative rounded-[22.5px] bg-[var(--loa-surface)]/95 backdrop-blur-xl px-3.5 py-3 overflow-hidden">
              {/* Destello suave interior */}
              <motion.div
                aria-hidden="true"
                animate={{ opacity: [0.16, 0.34, 0.16], scale: [1, 1.08, 1] }}
                transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-56 h-24 rounded-full bg-gradient-to-r from-cyan-400/40 via-violet-500/40 to-fuchsia-400/40 blur-2xl"
              />

              <div className="relative z-10 flex items-center justify-between gap-2.5">
                {/* Botón cancelar */}
                <button
                  type="button"
                  onClick={() => stopRecording(false)}
                  className="w-9 h-9 rounded-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  title="Cancelar grabación"
                  aria-label="Cancelar grabación"
                >
                  <Trash2 size={15} />
                </button>

                {/* Onda de voz animada + estado + tiempo */}
                <div className="flex-1 min-w-0 flex items-center justify-center gap-3">
                  <div className="flex items-center gap-1 h-7 shrink-0" aria-hidden="true">
                    {[0.45, 0.85, 0.6, 1, 0.72, 0.92, 0.5, 0.8, 0.4].map((peak, idx) => (
                      <motion.span
                        key={idx}
                        animate={{ scaleY: [0.28, peak, 0.34, peak * 0.82, 0.28] }}
                        transition={{
                          duration: 0.95 + (idx % 3) * 0.18,
                          repeat: Infinity,
                          delay: idx * 0.07,
                          ease: 'easeInOut',
                        }}
                        className="w-[3px] h-6 rounded-full origin-center bg-gradient-to-b from-[#06B6D4] via-[#7C3AED] to-[#EC4899]"
                      />
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5 min-w-0">
                    <Sparkles size={13} className="text-violet-500 shrink-0 animate-pulse" />
                    <span className="text-[12.5px] font-semibold bg-gradient-to-r from-[#0891B2] via-[#7C3AED] to-[#DB2777] bg-clip-text text-transparent truncate">
                      Grabando
                    </span>
                    <span className="text-[12px] font-mono font-semibold text-[var(--loa-text)] tabular-nums">
                      {formatTimer(recordSeconds)}
                    </span>
                  </div>
                </div>

                {/* Botón enviar audio brillante */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => stopRecording(true)}
                  className="w-9.5 h-9.5 rounded-full bg-gradient-to-br from-[#06B6D4] via-[#7C3AED] to-[#EC4899] text-white shadow-[0_4px_16px_rgba(124,58,237,0.45)] flex items-center justify-center cursor-pointer shrink-0"
                  title="Enviar audio"
                  aria-label="Enviar audio"
                >
                  <ArrowUp size={18} strokeWidth={2.3} />
                </motion.button>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="text-composer"
            initial={{ opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.99, transition: { duration: 0.12 } }}
            transition={{ duration: 0.16 }}
            className={`rounded-[24px] bg-[var(--loa-surface)] border transition-colors shadow-xs px-4 pt-3 pb-2.5 flex flex-col gap-2 ${
              isBotLocked
                ? 'border-[var(--loa-accent)]/35 bg-[var(--loa-surface-muted)]/60'
                : 'border-[var(--loa-border)] focus-within:border-[var(--loa-text)]/25'
            }`}
          >
            {/* Fila superior: campo de texto */}
            <div className="flex items-center gap-2">
              {isBotLocked && (
                <Lock size={14} className="text-[var(--loa-accent)] shrink-0" />
              )}
              <textarea
                ref={textareaRef}
                rows={1}
                value={value}
                disabled={isBotLocked || busy}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  isBotLocked
                    ? 'Modo Bot activo — cambia a Usuario para escribir'
                    : '¿Cómo puedo ayudarte hoy?'
                }
                className="w-full resize-none bg-transparent outline-none text-[14px] text-[var(--loa-text)] placeholder:text-[var(--loa-text-muted)] leading-relaxed disabled:cursor-not-allowed disabled:opacity-75 max-h-32"
              />
            </div>

            {/* Fila inferior: [+] a la izquierda · [Bot/Usuario ⌄] [Audio/Enviar] a la derecha */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              {/* Botón + adjuntar */}
              <div className="relative" ref={attachRef}>
                <button
                  type="button"
                  disabled={isBotLocked || busy}
                  onClick={() => {
                    setAttachOpen((o) => !o);
                    setModeOpen(false);
                  }}
                  className="w-9 h-9 rounded-full bg-[var(--loa-surface-muted)] hover:bg-[var(--loa-surface-hover)] text-[var(--loa-text)] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title="Adjuntar"
                  aria-label="Adjuntar archivo o ubicación"
                >
                  <motion.span
                    animate={{ rotate: attachOpen ? 45 : 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                    className="flex items-center justify-center"
                  >
                    <Plus size={18} strokeWidth={1.85} />
                  </motion.span>
                </button>

                <AnimatePresence>
                  {attachOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.96, transition: { duration: 0.12 } }}
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="loa-popover absolute bottom-[calc(100%+10px)] left-0 w-48 p-1.5 z-40 origin-bottom-left"
                    >
                      <button
                        type="button"
                        onClick={() => docInputRef.current?.click()}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] cursor-pointer text-left"
                      >
                        <span className="w-7 h-7 rounded-lg bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                          <FileText size={15} />
                        </span>
                        Documento
                      </button>
                      <button
                        type="button"
                        onClick={() => camInputRef.current?.click()}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] cursor-pointer text-left"
                      >
                        <span className="w-7 h-7 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <Camera size={15} />
                        </span>
                        Cámara / Foto
                      </button>
                      <button
                        type="button"
                        onClick={() => videoInputRef.current?.click()}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] cursor-pointer text-left"
                      >
                        <span className="w-7 h-7 rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                          <Video size={15} />
                        </span>
                        Video
                      </button>
                      <button
                        type="button"
                        onClick={() => stickerInputRef.current?.click()}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] cursor-pointer text-left"
                      >
                        <span className="w-7 h-7 rounded-lg bg-fuchsia-500/12 text-fuchsia-600 dark:text-fuchsia-400 flex items-center justify-center shrink-0">
                          <Sticker size={15} />
                        </span>
                        Sticker
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAttachOpen(false);
                          setLocationModal(true);
                          fillCurrentGps();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] cursor-pointer text-left"
                      >
                        <span className="w-7 h-7 rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                          <MapPin size={15} />
                        </span>
                        Ubicación
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Controles derechos */}
              <div className="flex items-center gap-2">
                {/* Desplegable Modo Bot / Usuario */}
                <div className="relative" ref={modeRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setModeOpen((o) => !o);
                      setAttachOpen(false);
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                      isBotLocked
                        ? 'bg-[var(--loa-accent-soft)] text-[var(--loa-accent-text)]'
                        : 'text-[var(--loa-text-secondary)] hover:bg-[var(--loa-surface-hover)] hover:text-[var(--loa-text)]'
                    }`}
                  >
                    {isBotLocked ? <Bot size={14} /> : <UserIcon size={14} />}
                    <span>{isBotLocked ? 'Bot' : 'Usuario'}</span>
                    <ChevronDown size={13} className="opacity-70" />
                  </button>

                  <AnimatePresence>
                    {modeOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.96, transition: { duration: 0.12 } }}
                        transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                        className="loa-popover absolute bottom-[calc(100%+10px)] right-0 w-52 p-1.5 z-40 origin-bottom-right"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onModeChange('user');
                            setModeOpen(false);
                          }}
                          className={`w-full flex items-start gap-2.5 px-3 py-2 rounded-xl text-left cursor-pointer transition-colors ${
                            mode === 'user' ? 'bg-[var(--loa-surface-muted)]' : 'hover:bg-[var(--loa-surface-hover)]'
                          }`}
                        >
                          <UserIcon size={15} className="mt-0.5 text-[var(--loa-text)] shrink-0" />
                          <div>
                            <p className="text-[12.5px] font-semibold text-[var(--loa-text)]">Usuario</p>
                            <p className="text-[11px] text-[var(--loa-text-muted)]">Responder manualmente</p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onModeChange('bot');
                            setModeOpen(false);
                          }}
                          className={`w-full flex items-start gap-2.5 px-3 py-2 rounded-xl text-left cursor-pointer transition-colors ${
                            mode === 'bot' ? 'bg-[var(--loa-accent-soft)]' : 'hover:bg-[var(--loa-surface-hover)]'
                          }`}
                        >
                          <Bot size={15} className="mt-0.5 text-[var(--loa-accent)] shrink-0" />
                          <div>
                            <p className="text-[12.5px] font-semibold text-[var(--loa-text)]">Bot</p>
                            <p className="text-[11px] text-[var(--loa-text-muted)]">Bloquea escritura manual</p>
                          </div>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Botón principal circular oscuro: Audio si está vacío, Enviar si hay texto */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  disabled={isBotLocked || busy}
                  onClick={() => {
                    if (hasText) {
                      onSendText();
                    } else {
                      startRecording();
                    }
                  }}
                  className="w-9.5 h-9.5 rounded-full bg-[#1F2124] dark:bg-white text-white dark:text-[#111318] flex items-center justify-center shadow-sm transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title={hasText ? 'Enviar mensaje' : 'Grabar audio'}
                  aria-label={hasText ? 'Enviar mensaje' : 'Grabar audio'}
                >
                  {busy ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : hasText ? (
                    <ArrowUp size={18} strokeWidth={2.2} />
                  ) : (
                    <AudioLines size={18} strokeWidth={1.9} />
                  )}
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Ubicación */}
      <AnimatePresence>
        {locationModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] flex items-center justify-center p-3 bg-black/45 backdrop-blur-[2px]"
            onClick={() => setLocationModal(false)}
          >
            <motion.form
              onSubmit={handleSubmitLocation}
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="loa-popover w-full max-w-sm p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-[15px] font-semibold text-[var(--loa-text)] flex items-center gap-2">
                  <MapPin size={16} className="text-amber-500" />
                  Enviar ubicación
                </h4>
                <button
                  type="button"
                  onClick={() => setLocationModal(false)}
                  className="p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  required
                  value={locLat}
                  onChange={(e) => setLocLat(e.target.value)}
                  placeholder="Latitud (-12.046)"
                  className="px-3 py-2 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)]"
                />
                <input
                  required
                  value={locLng}
                  onChange={(e) => setLocLng(e.target.value)}
                  placeholder="Longitud (-77.042)"
                  className="px-3 py-2 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)]"
                />
              </div>

              <input
                value={locName}
                onChange={(e) => setLocName(e.target.value)}
                placeholder="Nombre del lugar (opcional)"
                className="w-full px-3 py-2 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)]"
              />
              <input
                value={locAddress}
                onChange={(e) => setLocAddress(e.target.value)}
                placeholder="Dirección o referencia (opcional)"
                className="w-full px-3 py-2 rounded-xl bg-[var(--loa-surface)] border border-[var(--loa-border)] focus:border-[var(--loa-accent)] outline-none text-[13px] text-[var(--loa-text)]"
              />

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={fillCurrentGps}
                  className="px-3 py-2 rounded-xl border border-[var(--loa-border)] hover:bg-[var(--loa-surface-hover)] text-[12.5px] font-medium text-[var(--loa-text)] flex items-center gap-1.5 cursor-pointer"
                >
                  {locLoading ? <Loader2 size={13} className="animate-spin" /> : <MapPin size={13} />}
                  Usar GPS actual
                </button>
                <button
                  type="submit"
                  disabled={uploadingMedia || !locLat || !locLng}
                  className="px-4 py-2 rounded-xl bg-[#111318] dark:bg-white text-white dark:text-[#111318] text-[13px] font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send size={13} />
                  Enviar
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
