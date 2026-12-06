import React, { useEffect, useRef, useState } from 'react';
import { Columns2, Maximize2, MoveHorizontal, ZoomIn, ZoomOut } from 'lucide-react';
import { resolveMediaUrl } from '../../config/appConfig';
import { usePrefersReducedMotion } from '../../motion';

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel?: string;
  afterLabel?: string;
}

export const BeforeAfterSlider: React.FC<BeforeAfterSliderProps> = ({
  beforeUrl,
  afterUrl,
  beforeLabel = 'Before (Inspection)',
  afterLabel = 'After (Repair)',
}) => {
  const reduced = usePrefersReducedMotion();
  const [position, setPosition] = useState(50);
  const targetRef = useRef(50);
  const rafRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [sideBySide, setSideBySide] = useState(false);

  const animateTo = (nextTarget: number) => {
    const clamped = Math.max(0, Math.min(100, nextTarget));
    targetRef.current = clamped;
    if (reduced) {
      setPosition(clamped);
      return;
    }
    if (rafRef.current !== null) return;
    const step = () => {
      setPosition((prev) => {
        const diff = targetRef.current - prev;
        if (Math.abs(diff) < 0.25) {
          rafRef.current = null;
          return targetRef.current;
        }
        rafRef.current = requestAnimationFrame(step);
        return prev + diff * 0.22;
      });
    };
    rafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const updateFromClientX = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    animateTo(pct);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      animateTo(targetRef.current - step);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      animateTo(targetRef.current + step);
    } else if (e.key === 'Home') {
      e.preventDefault();
      animateTo(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      animateTo(100);
    }
  };

  return (
    <div className="bg-asphalt-950 border border-asphalt-700 flex flex-col">
      {/* Toolbar */}
      <div className="px-[12px] py-[8px] bg-asphalt-900 border-b border-asphalt-700 flex flex-wrap items-center justify-between gap-[8px] text-marking-white">
        <div className="flex items-center gap-[6px]">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            aria-label="Zoom out"
            className="p-[6px] rounded bg-asphalt-800 hover:bg-asphalt-700"
          >
            <ZoomOut className="w-[15px] h-[15px]" />
          </button>
          <span className="font-mono text-[12px] tabular-nums min-w-[44px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
            aria-label="Zoom in"
            className="p-[6px] rounded bg-asphalt-800 hover:bg-asphalt-700"
          >
            <ZoomIn className="w-[15px] h-[15px]" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Reset zoom"
            className="px-[8px] py-[5px] rounded bg-asphalt-800 hover:bg-asphalt-700 font-mono text-[11px] uppercase inline-flex items-center gap-[4px]"
          >
            <Maximize2 className="w-[12px] h-[12px]" />
            Fit
          </button>
        </div>

        <button
          type="button"
          onClick={() => setSideBySide((s) => !s)}
          className={`px-[10px] py-[5px] rounded font-mono text-[11px] uppercase inline-flex items-center gap-[6px] ${
            sideBySide ? 'bg-primary text-on-primary' : 'bg-asphalt-800 text-marking-white'
          }`}
        >
          <Columns2 className="w-[13px] h-[13px]" />
          {sideBySide ? 'Slider view' : 'Side-by-side'}
        </button>
      </div>

      {sideBySide ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-[2px] bg-asphalt-700">
          <div className="relative bg-asphalt-950 overflow-hidden h-[320px] sm:h-[420px] flex items-center justify-center">
            <img
              src={resolveMediaUrl(beforeUrl)}
              alt={beforeLabel}
              style={{ transform: `scale(${zoom})` }}
              className="max-h-full w-auto object-contain rounded-none transition-transform duration-150"
            />
            <span className="absolute top-[10px] left-[10px] px-[8px] py-[3px] bg-asphalt-950/90 border border-asphalt-700 text-marking-white font-mono text-[11px] uppercase">
              {beforeLabel}
            </span>
          </div>
          <div className="relative bg-asphalt-950 overflow-hidden h-[320px] sm:h-[420px] flex items-center justify-center">
            <img
              src={resolveMediaUrl(afterUrl)}
              alt={afterLabel}
              style={{ transform: `scale(${zoom})` }}
              className="max-h-full w-auto object-contain rounded-none transition-transform duration-150"
            />
            <span className="absolute top-[10px] left-[10px] px-[8px] py-[3px] bg-asphalt-950/90 border border-asphalt-700 text-on-dark-accent font-mono text-[11px] uppercase">
              {afterLabel}
            </span>
          </div>
        </div>
      ) : (
        <div
          ref={containerRef}
          onClick={(e) => updateFromClientX(e.clientX)}
          onPointerMove={(e) => {
            if (dragging) updateFromClientX(e.clientX);
          }}
          onPointerUp={() => setDragging(false)}
          className="relative overflow-hidden h-[340px] sm:h-[460px] select-none cursor-ew-resize"
        >
          {/* After image (bottom layer) */}
          <img
            src={resolveMediaUrl(afterUrl)}
            alt={afterLabel}
            draggable={false}
            style={{ transform: `scale(${zoom})` }}
            className="absolute inset-0 w-full h-full object-contain rounded-none"
          />

          {/* Before image (clipped top layer) */}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          >
            <img
              src={resolveMediaUrl(beforeUrl)}
              alt={beforeLabel}
              draggable={false}
              style={{ transform: `scale(${zoom})` }}
              className="w-full h-full object-contain rounded-none"
            />
          </div>

          {/* Labels (fade near extremes) */}
          <span
            className="absolute top-[12px] left-[12px] px-[8px] py-[3px] bg-asphalt-950/90 border border-asphalt-700 text-marking-white font-mono text-[11px] uppercase pointer-events-none transition-opacity"
            style={{ opacity: position < 14 ? 0 : 1 }}
          >
            {beforeLabel}
          </span>
          <span
            className="absolute top-[12px] right-[12px] px-[8px] py-[3px] bg-asphalt-950/90 border border-asphalt-700 text-on-dark-accent font-mono text-[11px] uppercase pointer-events-none transition-opacity"
            style={{ opacity: position > 86 ? 0 : 1 }}
          >
            {afterLabel}
          </span>

          {/* Vertical divider + accessible slider handle */}
          <div
            className="absolute inset-y-0 w-[2px] bg-on-dark-accent pointer-events-none"
            style={{ left: `${position}%` }}
          />
          <button
            type="button"
            role="slider"
            aria-label="Before and after comparison position"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(position)}
            onKeyDown={handleKeyDown}
            onPointerDown={(e) => {
              e.stopPropagation();
              setDragging(true);
              (e.currentTarget as HTMLButtonElement).setPointerCapture(e.pointerId);
            }}
            onPointerUp={() => setDragging(false)}
            style={{ left: `${position}%` }}
            className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-[44px] h-[44px] rounded-full bg-primary text-on-primary border-2 border-marking-white flex items-center justify-center transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-dark-accent ${
              dragging ? 'scale-110' : 'scale-100'
            }`}
          >
            <MoveHorizontal className="w-[18px] h-[18px]" />
          </button>
        </div>
      )}
    </div>
  );
};
