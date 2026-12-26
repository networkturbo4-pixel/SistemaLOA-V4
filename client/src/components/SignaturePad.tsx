import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Maximize2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

interface SignaturePadProps {
  label: string;
  value: string;
  onChange: (dataUrl: string) => void;
  hint?: string;
}

function CanvasPad({
  value,
  onChange,
  height = 132,
}: {
  value: string;
  onChange: (dataUrl: string) => void;
  height?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(240, Math.round(rect.width * dpr));
    canvas.height = Math.round(height * dpr);
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#111318';
    ctx.lineWidth = 2.2;

    ctx.clearRect(0, 0, rect.width, height);
    if (value) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, rect.width, height);
      };
      img.src = value;
    }
  }, [value, height]);

  const getPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    drawingRef.current = true;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas) {
      onChange(canvas.toDataURL('image/png'));
    }
  };

  return (
    <canvas
      ref={canvasRef}
      style={{ height }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="w-full rounded-xl border border-[var(--loa-border)] bg-white touch-none cursor-crosshair block"
    />
  );
}

export function SignaturePad({ label, value, onChange, hint }: SignaturePadProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-semibold text-[var(--loa-text)]">{label}</span>
        <div className="flex items-center gap-3 text-[12px] font-medium">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="inline-flex items-center gap-1 text-[var(--loa-accent)] hover:underline cursor-pointer"
          >
            <Maximize2 size={12} />
            Ampliar
          </button>
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-rose-500 hover:underline cursor-pointer"
          >
            Limpiar
          </button>
        </div>
      </div>

      <CanvasPad value={value} onChange={onChange} height={132} />

      {hint && <p className="text-[11px] text-[var(--loa-text-muted)]">{hint}</p>}

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
            onClick={() => setExpanded(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-2xl rounded-2xl bg-[var(--loa-surface)] border border-[var(--loa-border)] p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h4 className="text-[15px] font-semibold text-[var(--loa-text)]">{label}</h4>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onChange('')}
                    className="text-[12.5px] font-medium text-rose-500 hover:underline cursor-pointer"
                  >
                    Limpiar
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpanded(false)}
                    className="p-1.5 rounded-lg text-[var(--loa-text-muted)] hover:bg-[var(--loa-surface-hover)] cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
              <CanvasPad value={value} onChange={onChange} height={280} />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  className="px-4 py-2 rounded-xl bg-[var(--loa-btn-bg)] text-[var(--loa-btn-text)] text-[13px] font-medium cursor-pointer"
                >
                  Listo
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
