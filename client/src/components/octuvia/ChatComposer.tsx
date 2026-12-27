import { useState, useRef, useEffect, type KeyboardEvent, type ChangeEvent, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Plus,
  FileText,
  Camera,
  Video,
  MapPin,
  Mic,
  AudioLines,
  ArrowUp,
  ChevronDown,
  Bot,
  User as UserIcon,
  Lock,
  Loader2,
  Square,
  Trash2,
  Send,
  X,
} from 'lucide-react';

export type ChatComposerMode = 'bot' | 'user';

interface ChatComposerProps {
  value: string;
  onChange: (val: string) => void;
  mode: ChatComposerMode;
  onModeChange: (mode: ChatComposerMode) => void;
  sending: boolean;
  onSendText: () => void;
  onSendFile: (file: File, kind: 'document' | 'image' | 'video') => Promise<void>;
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

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>, kind: 'document' | 'image' | 'video') => {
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
      alert('Tu navegador no soporta grabación de audio.');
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

      {/* Contenedor estilo Imagen 1 */}
      <div
        className={`rounded-[24px] bg-[var(--loa-surface)] border transition-colors shadow-xs px-4 pt-3 pb-2.5 flex flex-col gap-2 ${
          isBotLocked
            ? 'border-[var(--loa-accent)]/35 bg-[var(--loa-surface-muted)]/60'
            : 'border-[var(--loa-border)] focus-within:border-[var(--loa-text)]/25'
        }`}
      >
        {/* Fila superior: campo de texto o barra de grabación */}
        {recording ? (
          <div className="flex items-center justify-between gap-3 py-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
              <span className="text-[13.5px] font-medium text-[var(--loa-text)]">
                Grabando audio...
              </span>
              <span className="text-[12.5px] font-mono text-[var(--loa-text-muted)]">
                {formatTimer(recordSeconds)}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => stopRecording(false)}
                className="w-8 h-8 rounded-full bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 flex items-center justify-center cursor-pointer"
                title="Cancelar grabación"
              >
                <Trash2 size={15} />
              </button>
              <button
                type="button"
                onClick={() => stopRecording(true)}
                className="w-8 h-8 rounded-full bg-[#111318] dark:bg-white text-white dark:text-[#111318] flex items-center justify-center cursor-pointer"
                title="Detener y enviar audio"
              >
                <Square size={12} fill="currentColor" />
              </button>
            </div>
          </div>
        ) : (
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
        )}

        {/* Fila inferior: [+] a la izquierda · [Bot/Usuario ⌄] [Mic] [Audio/Enviar] a la derecha */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          {/* Botón + adjuntar */}
          <div className="relative" ref={attachRef}>
            <button
              type="button"
              disabled={isBotLocked || busy || recording}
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

            {/* Ícono micrófono */}
            <button
              type="button"
              disabled={isBotLocked || busy}
              onClick={() => (recording ? stopRecording(true) : startRecording())}
              className="w-8.5 h-8.5 rounded-full text-[var(--loa-text-secondary)] hover:text-[var(--loa-text)] hover:bg-[var(--loa-surface-hover)] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title="Grabar nota de voz"
              aria-label="Grabar nota de voz"
            >
              <Mic size={17} strokeWidth={1.75} />
            </button>

            {/* Botón principal circular oscuro: Audio si está vacío, Enviar si hay texto */}
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              disabled={isBotLocked || busy}
              onClick={() => {
                if (hasText) {
                  onSendText();
                } else if (recording) {
                  stopRecording(true);
                } else {
                  startRecording();
                }
              }}
              className="w-9.5 h-9.5 rounded-full bg-[#1F2124] dark:bg-white text-white dark:text-[#111318] flex items-center justify-center shadow-sm transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              title={hasText ? 'Enviar mensaje' : 'Enviar audio'}
              aria-label={hasText ? 'Enviar mensaje' : 'Enviar audio'}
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
      </div>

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
