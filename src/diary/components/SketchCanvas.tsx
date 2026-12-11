import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, RotateCcw, Trash2, Check } from 'lucide-react';

interface SketchCanvasProps {
  initialDataUrl?: string;
  onSave: (dataUrl: string, width: number, height: number) => void;
  onCancel?: () => void;
}

const PEN_COLOURS = [
  { id: 'ink', label: 'Charcoal', hex: '#1A1714' },
  { id: 'cobalt', label: 'Cobalt', hex: '#2C4F8C' },
  { id: 'vermilion', label: 'Vermilion', hex: '#C23B22' },
  { id: 'forest', label: 'Forest', hex: '#245236' },
  { id: 'ochre', label: 'Ochre', hex: '#9A6300' },
];

const PEN_SIZES = [
  { label: 'Fine', px: 2 },
  { label: 'Medium', px: 4.5 },
  { label: 'Broad', px: 9 },
];

const CANVAS_WIDTH = 680;
const CANVAS_HEIGHT = 380;
const PAPER_BG = '#FAF7F0';

export const SketchCanvas: React.FC<SketchCanvasProps> = ({
  initialDataUrl,
  onSave,
  onCancel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [penColor, setPenColor] = useState(PEN_COLOURS[0].hex);
  const [penSize, setPenSize] = useState(PEN_SIZES[1].px);
  const [isEraser, setIsEraser] = useState(false);
  const [history, setHistory] = useState<string[]>([]);

  const paintBlank = useCallback((ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = PAPER_BG;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    paintBlank(ctx);
    if (initialDataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        setHistory([canvas.toDataURL('image/png')]);
      };
      img.src = initialDataUrl;
    } else {
      setHistory([canvas.toDataURL('image/png')]);
    }
  }, [initialDataUrl, paintBlank]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    try {
      canvas.setPointerCapture?.(e.pointerId);
    } catch {
      // Synthetic mouse events may not have an active pointerId
    }
    isDrawingRef.current = true;
    const pt = getCoords(e);
    lastPointRef.current = pt;

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (isEraser ? penSize * 2.2 : penSize) / 2, 0, Math.PI * 2);
    ctx.fillStyle = isEraser ? PAPER_BG : penColor;
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !lastPointRef.current) return;

    const pt = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = isEraser ? PAPER_BG : penColor;
    ctx.lineWidth = isEraser ? penSize * 2.2 : penSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    lastPointRef.current = pt;
  };

  const finishStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const snapshot = canvas.toDataURL('image/png');
    setHistory((prev) => [...prev.slice(-24), snapshot]);
  };

  const handleUndo = () => {
    if (history.length <= 1) return;
    const nextHistory = history.slice(0, -1);
    const previousUrl = nextHistory[nextHistory.length - 1];
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const img = new Image();
    img.onload = () => {
      paintBlank(ctx);
      ctx.drawImage(img, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      setHistory(nextHistory);
    };
    img.src = previousUrl;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    paintBlank(ctx);
    setHistory((prev) => [...prev.slice(-24), canvas.toDataURL('image/png')]);
  };

  const handleDone = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onSave(canvas.toDataURL('image/png'), CANVAS_WIDTH, CANVAS_HEIGHT);
  };

  return (
    <div className="border border-[var(--rule)] bg-[var(--paper-raised)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-[var(--rule)]">
        <div className="flex flex-wrap items-center gap-2" aria-label="Pen colour">
          {PEN_COLOURS.map((swatch) => {
            const active = !isEraser && penColor === swatch.hex;
            return (
              <button
                key={swatch.id}
                type="button"
                title={swatch.label}
                aria-label={`Pen colour ${swatch.label}`}
                aria-pressed={active}
                onClick={() => {
                  setIsEraser(false);
                  setPenColor(swatch.hex);
                }}
                className="w-7 h-7 border transition-transform cursor-pointer flex items-center justify-center"
                style={{
                  backgroundColor: swatch.hex,
                  borderColor: active ? 'var(--ink)' : 'var(--rule)',
                  boxShadow: active ? '0 0 0 2px var(--paper), 0 0 0 4px var(--ink)' : 'none',
                }}
              />
            );
          })}
        </div>

        <div className="folio-seg-group" role="group" aria-label="Stroke width">
          {PEN_SIZES.map((s) => (
            <button
              key={s.label}
              type="button"
              className="folio-seg-btn"
              aria-pressed={!isEraser && penSize === s.px}
              onClick={() => {
                setIsEraser(false);
                setPenSize(s.px);
              }}
            >
              <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
              {s.label}
            </button>
          ))}
          <button
            type="button"
            className="folio-seg-btn"
            aria-pressed={isEraser}
            onClick={() => setIsEraser((v) => !v)}
          >
            <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
            Eraser
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="folio-btn-outline"
            onClick={handleUndo}
            disabled={history.length <= 1}
            aria-label="Undo sketch stroke"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Undo
          </button>
          <button
            type="button"
            className="folio-btn-outline"
            onClick={handleClear}
            aria-label="Clear sketch canvas"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Clear
          </button>
        </div>
      </div>

      <div className="border border-[var(--rule)] bg-[#FAF7F0] overflow-hidden">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="block w-full h-auto touch-none cursor-crosshair"
          aria-label="Diary sketch drawing canvas"
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="font-mono-tabular text-[11px] uppercase tracking-[0.06em] text-[var(--ink-3)]">
          Encrypted PNG sketch · Draws with mouse, trackpad, or touch
        </span>
        <div className="flex items-center gap-2">
          {onCancel && (
            <button type="button" className="folio-btn-outline" onClick={onCancel}>
              Cancel
            </button>
          )}
          <button type="button" className="folio-btn-primary" onClick={handleDone}>
            <Check className="w-4 h-4" aria-hidden="true" />
            Save sketch
          </button>
        </div>
      </div>
    </div>
  );
};
