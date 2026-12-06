import React, { useState } from 'react';
import { Eye, EyeOff, Maximize2, Tag, ZoomIn, ZoomOut } from 'lucide-react';
import { resolveMediaUrl } from '../../config/appConfig';
import type { Detection, NormalizedBbox } from '../../types/domain';
import { DetectionOverlay } from './DetectionOverlay';

interface ImageViewerProps {
  imageUrl: string;
  annotatedImageUrl?: string;
  alt: string;
  detections?: Detection[];
  selectedDetectionId?: string | null;
  hoveredDetectionId?: string | null;
  onSelectDetection?: (id: string | null) => void;
  onHoverDetection?: (id: string | null) => void;
  drawMode?: boolean;
  onAddBox?: (bbox: NormalizedBbox) => void;
  onAdjustBox?: (id: string, bbox: NormalizedBbox) => void;
  isAnalysing?: boolean;
}

/**
 * Dark asphalt canvas image viewer (#12161F) with zoom, pan, keyboard shortcuts,
 * overlay toggles, and indeterminate scan-line during real AI processing.
 */
export const ImageViewer: React.FC<ImageViewerProps> = ({
  imageUrl,
  annotatedImageUrl,
  alt,
  detections = [],
  selectedDetectionId = null,
  hoveredDetectionId = null,
  onSelectDetection,
  onHoverDetection,
  drawMode = false,
  onAddBox,
  onAdjustBox,
  isAnalysing = false,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ x: number; y: number } | null>(null);
  const [showOverlay, setShowOverlay] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showRejected, setShowRejected] = useState(false);
  const [useAnnotated, setUseAnnotated] = useState(false);

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      setZoom((z) => Math.min(3.5, Number((z + 0.25).toFixed(2))));
    } else if (e.key === '-') {
      e.preventDefault();
      setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))));
    } else if (e.key === '0') {
      e.preventDefault();
      resetView();
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.15 : -0.15;
    setZoom((z) => Math.max(0.75, Math.min(3.5, Number((z + delta).toFixed(2)))));
  };

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Road image inspection canvas. Use plus, minus, and zero keys to zoom or reset."
      className="bg-asphalt-950 border border-asphalt-700 flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {/* Toolbar */}
      <div className="px-[12px] py-[8px] bg-asphalt-900 border-b border-asphalt-700 flex flex-wrap items-center justify-between gap-[8px] text-marking-white">
        <div className="flex items-center gap-[6px]">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
            aria-label="Zoom out"
            className="p-[6px] rounded bg-asphalt-800 hover:bg-asphalt-700 text-marking-white"
          >
            <ZoomOut className="w-[15px] h-[15px]" />
          </button>
          <span className="font-mono text-[12px] tabular-nums min-w-[44px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.25).toFixed(2))))}
            aria-label="Zoom in"
            className="p-[6px] rounded bg-asphalt-800 hover:bg-asphalt-700 text-marking-white"
          >
            <ZoomIn className="w-[15px] h-[15px]" />
          </button>
          <button
            type="button"
            onClick={resetView}
            aria-label="Fit to frame"
            className="px-[8px] py-[5px] rounded bg-asphalt-800 hover:bg-asphalt-700 font-mono text-[11px] uppercase inline-flex items-center gap-[4px]"
          >
            <Maximize2 className="w-[12px] h-[12px]" />
            Fit
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-[6px]">
          {annotatedImageUrl && (
            <button
              type="button"
              onClick={() => setUseAnnotated((a) => !a)}
              className={`px-[8px] py-[5px] rounded font-mono text-[11px] uppercase ${
                useAnnotated ? 'bg-primary text-on-primary' : 'bg-asphalt-800 text-marking-white'
              }`}
            >
              {useAnnotated ? 'Annotated' : 'Original'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowOverlay((o) => !o)}
            className={`px-[8px] py-[5px] rounded font-mono text-[11px] uppercase inline-flex items-center gap-[5px] ${
              showOverlay ? 'bg-primary text-on-primary' : 'bg-asphalt-800 text-marking-white'
            }`}
          >
            {showOverlay ? <Eye className="w-[12px] h-[12px]" /> : <EyeOff className="w-[12px] h-[12px]" />}
            Boxes
          </button>
          <button
            type="button"
            onClick={() => setShowLabels((l) => !l)}
            className={`px-[8px] py-[5px] rounded font-mono text-[11px] uppercase inline-flex items-center gap-[5px] ${
              showLabels ? 'bg-asphalt-700 text-marking-white' : 'bg-asphalt-800 text-marking-white/70'
            }`}
          >
            <Tag className="w-[12px] h-[12px]" />
            Labels
          </button>
          <button
            type="button"
            onClick={() => setShowRejected((r) => !r)}
            className={`px-[8px] py-[5px] rounded font-mono text-[11px] uppercase ${
              showRejected ? 'bg-asphalt-700 text-on-dark-accent' : 'bg-asphalt-800 text-marking-white/70'
            }`}
          >
            {showRejected ? 'Hide rejected' : 'Show rejected'}
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div
        onWheel={handleWheel}
        onPointerDown={(e) => {
          if (drawMode) return;
          setDragging({ x: e.clientX - pan.x, y: e.clientY - pan.y });
        }}
        onPointerMove={(e) => {
          if (!dragging || drawMode) return;
          setPan({ x: e.clientX - dragging.x, y: e.clientY - dragging.y });
        }}
        onPointerUp={() => setDragging(null)}
        onPointerLeave={() => setDragging(null)}
        className={`relative overflow-hidden min-h-[320px] sm:min-h-[440px] lg:min-h-[520px] flex items-center justify-center select-none ${
          drawMode ? 'cursor-crosshair' : dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          className="relative inline-block max-w-full max-h-[540px] transition-transform duration-150"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
        >
          <img
            src={resolveMediaUrl(useAnnotated && annotatedImageUrl ? annotatedImageUrl : imageUrl)}
            alt={alt}
            draggable={false}
            className="block max-h-[540px] w-auto object-contain rounded-none"
          />

          {showOverlay && !useAnnotated && (
            <DetectionOverlay
              detections={detections}
              selectedId={selectedDetectionId}
              hoveredId={hoveredDetectionId}
              showLabels={showLabels}
              showRejected={showRejected}
              drawMode={drawMode}
              onSelect={(id) => onSelectDetection?.(id)}
              onHover={(id) => onHoverDetection?.(id)}
              onAddBox={onAddBox}
              onAdjustBox={onAdjustBox}
            />
          )}

          {isAnalysing && (
            <div
              aria-live="polite"
              className="absolute inset-0 bg-asphalt-950/35 pointer-events-none overflow-hidden flex items-center justify-center"
            >
              <div className="app-scan-line absolute inset-x-0 top-0 h-[3px] bg-on-dark-accent shadow-[0_0_12px_#9AC2FF]" />
              <span className="px-[12px] py-[6px] bg-asphalt-950/90 border border-asphalt-700 text-marking-white font-mono text-[12px] uppercase tracking-[0.08em]">
                Analysing image…
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
