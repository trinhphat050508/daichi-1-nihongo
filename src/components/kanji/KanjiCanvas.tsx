import React, { useEffect, useRef, useState } from 'react';
import {
  Eraser,
  Eye,
  EyeOff,
  Play,
  Sparkles,
  Undo2,
  ListOrdered,
} from 'lucide-react';
import type { KanjiStrokeTemplate } from '../../types';
import type { Point, Stroke } from '../../utils/kanjiRecognizer';

interface KanjiCanvasProps {
  strokes: Stroke[];
  onChangeStrokes: (next: Stroke[]) => void;
  /** Optional target template used for Trace shadow & Stroke-order Hint */
  guideTemplate?: KanjiStrokeTemplate | null;
  guideChar?: string | null;
  showTrace: boolean;
  onToggleTrace: () => void;
  showStrokeOrder: boolean;
  onToggleStrokeOrder: () => void;
  /** Level 2 hint: show ONLY the single next stroke faintly without revealing the full character */
  showNextStrokeOnly?: boolean;
  onRecognize: () => void;
  recognizeLabel?: string;
  recognizing?: boolean;
  allowTraceAndHint?: boolean;
  canvasPx?: number;
}

export const KanjiCanvas: React.FC<KanjiCanvasProps> = ({
  strokes,
  onChangeStrokes,
  guideTemplate,
  guideChar,
  showTrace,
  onToggleTrace,
  showStrokeOrder,
  onToggleStrokeOrder,
  showNextStrokeOnly = false,
  onRecognize,
  recognizeLabel = 'Nhận diện chữ vừa viết',
  recognizing = false,
  allowTraceAndHint = true,
  canvasPx = 300,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [animatingStep, setAnimatingStep] = useState<number | null>(null);

  // Animate stroke-by-stroke order using KanjiVG paths
  useEffect(() => {
    if (animatingStep === null || !guideTemplate) return;
    if (animatingStep >= guideTemplate.paths.length) {
      const endTimer = window.setTimeout(() => setAnimatingStep(null), 900);
      return () => window.clearTimeout(endTimer);
    }
    const timer = window.setTimeout(() => {
      setAnimatingStep((s) => (s !== null ? s + 1 : null));
    }, 520);
    return () => window.clearTimeout(timer);
  }, [animatingStep, guideTemplate]);

  // Draw all committed strokes onto canvas
  const redraw = (currentStroke?: Stroke | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.round(canvasPx * dpr);
    const targetH = Math.round(canvasPx * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvasPx, canvasPx);

    const isDark = document.documentElement.classList.contains('dark');
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isDark ? '#F8FAFC' : '#0F172A';
    ctx.lineWidth = Math.max(6, canvasPx * 0.025);

    const drawList = currentStroke ? [...strokes, currentStroke] : strokes;
    for (const st of drawList) {
      if (st.length === 0) continue;
      ctx.beginPath();
      if (st.length === 1) {
        ctx.arc(st[0].x, st[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fill();
        continue;
      }
      ctx.moveTo(st[0].x, st[0].y);
      for (let i = 1; i < st.length - 1; i++) {
        const mx = (st[i].x + st[i + 1].x) / 2;
        const my = (st[i].y + st[i + 1].y) / 2;
        ctx.quadraticCurveTo(st[i].x, st[i].y, mx, my);
      }
      const last = st[st.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
  };

  useEffect(() => {
    redraw(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strokes, canvasPx]);

  // Also redraw if dark mode class changes
  useEffect(() => {
    const obs = new MutationObserver(() => redraw(activeStrokeRef.current));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strokes, canvasPx]);

  const getRelativePoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = canvasPx / rect.width;
    const scaleY = canvasPx / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getRelativePoint(e);
    activeStrokeRef.current = [pt];
    setIsDrawing(true);
    redraw(activeStrokeRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !activeStrokeRef.current) return;
    e.preventDefault();
    const pt = getRelativePoint(e);
    const prev = activeStrokeRef.current[activeStrokeRef.current.length - 1];
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) < 1.8) return;
    activeStrokeRef.current.push(pt);
    redraw(activeStrokeRef.current);
  };

  const finishStroke = () => {
    if (!isDrawing || !activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setIsDrawing(false);
    // Keep stroke if it has at least 2 points or short tap
    if (finished.length >= 2) {
      onChangeStrokes([...strokes, finished]);
    } else if (finished.length === 1) {
      // Short dot stroke (like a small tick) -> duplicate slightly so recognizer counts it
      onChangeStrokes([...strokes, [finished[0], { x: finished[0].x + 2, y: finished[0].y + 2 }]]);
    }
  };

  const handleUndo = () => {
    if (strokes.length === 0) return;
    onChangeStrokes(strokes.slice(0, -1));
  };

  const handleClear = () => {
    onChangeStrokes([]);
  };

  const handlePlayAnimation = () => {
    if (!guideTemplate) return;
    setAnimatingStep(0);
  };

  return (
    <div className="space-y-3">
      {/* Live Stroke Counter Header */}
      <div className="flex items-center justify-between text-xs font-bold">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 font-mono">
            Đã vẽ: {strokes.length} nét
          </span>
          {allowTraceAndHint && guideTemplate && (
            <span className="text-slate-400 font-mono">
              (Mẫu: {guideTemplate.paths.length} nét)
            </span>
          )}
        </div>
        {allowTraceAndHint && guideTemplate && (
          <button
            type="button"
            onClick={handlePlayAnimation}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 cursor-pointer transition-colors"
            title="Xem mô phỏng thứ tự viết từng nét"
          >
            <Play size={12} />
            <span>Chạy thứ tự nét</span>
          </button>
        )}
      </div>

      {/* Japanese Practice Square Canvas with Crosshair + SVG Guide Overlay */}
      <div className="relative mx-auto w-full max-w-[320px] aspect-square rounded-2xl border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-inner overflow-hidden select-none">
        {/* Background Japanese Genkouyoushi Crosshair Grid */}
        <svg
          viewBox="0 0 109 109"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {/* Outer subtle frame */}
          <rect
            x="4"
            y="4"
            width="101"
            height="101"
            rx="4"
            fill="none"
            stroke="currentColor"
            className="text-slate-200 dark:text-slate-800"
            strokeWidth="0.6"
          />
          {/* Dashed center vertical & horizontal crosshair dividing 4 quadrants */}
          <line
            x1="54.5"
            y1="4"
            x2="54.5"
            y2="105"
            stroke="currentColor"
            className="text-teal-500/35 dark:text-teal-400/25"
            strokeWidth="0.7"
            strokeDasharray="3 3"
          />
          <line
            x1="4"
            y1="54.5"
            x2="105"
            y2="54.5"
            stroke="currentColor"
            className="text-teal-500/35 dark:text-teal-400/25"
            strokeWidth="0.7"
            strokeDasharray="3 3"
          />
          {/* Faint diagonal guides */}
          <line
            x1="4"
            y1="4"
            x2="105"
            y2="105"
            stroke="currentColor"
            className="text-slate-200/70 dark:text-slate-800/70"
            strokeWidth="0.45"
            strokeDasharray="2 4"
          />
          <line
            x1="105"
            y1="4"
            x2="4"
            y2="105"
            stroke="currentColor"
            className="text-slate-200/70 dark:text-slate-800/70"
            strokeWidth="0.45"
            strokeDasharray="2 4"
          />

          {/* Trace Ghost Layer (KanjiVG Vector Paths or fallback glyph) */}
          {allowTraceAndHint && showTrace && guideTemplate && (
            <g
              fill="none"
              stroke="currentColor"
              className="text-slate-300 dark:text-slate-700"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {guideTemplate.paths.map((d, idx) => (
                <path key={idx} d={d} />
              ))}
            </g>
          )}

          {allowTraceAndHint && showTrace && !guideTemplate && guideChar && (
            <text
              x="54.5"
              y="84"
              textAnchor="middle"
              fontSize="82"
              className="font-jp fill-slate-200 dark:fill-slate-800"
            >
              {guideChar}
            </text>
          )}

          {/* Animated Stroke Order Highlight */}
          {allowTraceAndHint && animatingStep !== null && guideTemplate && (
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              {guideTemplate.paths.slice(0, animatingStep + 1).map((d, idx) => (
                <path
                  key={idx}
                  d={d}
                  stroke={idx === animatingStep ? '#0F766E' : '#14B8A6'}
                  strokeOpacity={idx === animatingStep ? 0.95 : 0.45}
                  strokeWidth={idx === animatingStep ? 4.8 : 3.2}
                />
              ))}
            </g>
          )}

          {/* Level 2 Hint: Show ONLY the single next stroke faintly */}
          {showNextStrokeOnly && !showStrokeOrder && guideTemplate && strokes.length < guideTemplate.paths.length && (
            <g>
              <path
                d={guideTemplate.paths[strokes.length]}
                fill="none"
                stroke="#D97706"
                strokeOpacity={0.5}
                strokeWidth={4.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="3 2"
              />
              {guideTemplate.numbers[strokes.length] && (
                <g>
                  <circle
                    cx={guideTemplate.numbers[strokes.length][0] + 2}
                    cy={guideTemplate.numbers[strokes.length][1] - 2}
                    r={4.4}
                    fill="#D97706"
                    fillOpacity={0.9}
                  />
                  <text
                    x={guideTemplate.numbers[strokes.length][0] + 2}
                    y={guideTemplate.numbers[strokes.length][1] - 0.5}
                    textAnchor="middle"
                    fontSize="4.6"
                    fontWeight="700"
                    fill="#FFFFFF"
                  >
                    {strokes.length + 1}
                  </text>
                </g>
              )}
            </g>
          )}

          {/* Stroke Order Numbers Overlay (1, 2, 3...) + next-stroke hint highlight */}
          {allowTraceAndHint && showStrokeOrder && guideTemplate && (
            <g>
              {guideTemplate.paths.map((d, idx) => {
                const isNext = idx === strokes.length;
                return (
                  <path
                    key={`hint-p-${idx}`}
                    d={d}
                    fill="none"
                    stroke={isNext ? '#D97706' : '#0D9488'}
                    strokeOpacity={isNext ? 0.8 : 0.22}
                    strokeWidth={isNext ? 3.8 : 2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={isNext ? 'none' : '2 2'}
                  />
                );
              })}
              {guideTemplate.numbers.map(([nx, ny], idx) => {
                const isNext = idx === strokes.length;
                return (
                  <g key={`num-${idx}`}>
                    <circle
                      cx={nx + 2}
                      cy={ny - 2}
                      r={isNext ? 4.4 : 3.6}
                      fill={isNext ? '#D97706' : '#0F766E'}
                      fillOpacity={isNext ? 0.95 : 0.78}
                    />
                    <text
                      x={nx + 2}
                      y={ny - 0.5}
                      textAnchor="middle"
                      fontSize="4.6"
                      fontWeight="700"
                      fill="#FFFFFF"
                    >
                      {idx + 1}
                    </text>
                  </g>
                );
              })}
            </g>
          )}
        </svg>

        {/* Interactive Drawing Surface (locks page scroll on mobile via touch-none) */}
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="relative z-10 w-full h-full touch-none cursor-crosshair"
        />

        {strokes.length === 0 && !showTrace && !showStrokeOrder && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="text-xs font-medium text-slate-400/80 dark:text-slate-500 bg-white/80 dark:bg-slate-900/80 px-3 py-1 rounded-full">
              Vẽ từng nét chữ Hán vào ô này
            </span>
          </div>
        )}
      </div>

      {/* Canvas Control Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={handleUndo}
          disabled={strokes.length === 0}
          className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-teal-400 disabled:opacity-40 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
        >
          <Undo2 size={14} />
          <span>Hoàn tác</span>
        </button>

        <button
          type="button"
          onClick={handleClear}
          disabled={strokes.length === 0}
          className="h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-rose-400 hover:text-rose-600 disabled:opacity-40 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
        >
          <Eraser size={14} />
          <span>Xóa bảng</span>
        </button>

        {allowTraceAndHint && (
          <>
            <button
              type="button"
              onClick={onToggleTrace}
              disabled={!guideTemplate && !guideChar}
              aria-pressed={showTrace}
              className={`h-9 px-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 transition-colors ${
                showTrace
                  ? 'border-teal-600 bg-teal-50 text-teal-900 dark:bg-teal-950/70 dark:text-teal-200'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-teal-400'
              }`}
            >
              {showTrace ? <Eye size={14} /> : <EyeOff size={14} />}
              <span>Bóng mờ</span>
            </button>

            <button
              type="button"
              onClick={onToggleStrokeOrder}
              disabled={!guideTemplate}
              aria-pressed={showStrokeOrder}
              className={`h-9 px-2.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 transition-colors ${
                showStrokeOrder
                  ? 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-amber-400'
              }`}
            >
              <ListOrdered size={14} />
              <span>Gợi ý nét</span>
            </button>
          </>
        )}
      </div>

      {/* Primary Recognize CTA */}
      <button
        type="button"
        onClick={onRecognize}
        disabled={strokes.length === 0 || recognizing}
        className="w-full h-11 rounded-2xl bg-teal-700 hover:bg-teal-600 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white font-extrabold text-sm shadow-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed transition-colors"
      >
        <Sparkles size={16} className={recognizing ? 'animate-spin' : ''} />
        <span>{recognizing ? 'Đang nhận diện...' : recognizeLabel}</span>
      </button>
    </div>
  );
};
