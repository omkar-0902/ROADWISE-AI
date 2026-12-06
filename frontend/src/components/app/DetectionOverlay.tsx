import React, { useRef, useState } from 'react';
import { Check, PlusSquare } from 'lucide-react';
import type { Detection, NormalizedBbox } from '../../types/domain';

interface DetectionOverlayProps {
  detections: Detection[];
  selectedId: string | null;
  hoveredId: string | null;
  showLabels: boolean;
  showRejected: boolean;
  drawMode: boolean;
  onSelect: (id: string | null) => void;
  onHover: (id: string | null) => void;
  onAddBox?: (bbox: NormalizedBbox) => void;
  onAdjustBox?: (id: string, bbox: NormalizedBbox) => void;
}

/**
 * Interactive SVG bounding-box layer rendered in normalised [0..1] coordinates.
 * State is always communicated by dash style + icon/label, never colour alone.
 */
export const DetectionOverlay: React.FC<DetectionOverlayProps> = ({
  detections,
  selectedId,
  hoveredId,
  showLabels,
  showRejected,
  drawMode,
  onSelect,
  onHover,
  onAddBox,
  onAdjustBox,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [draftBox, setDraftBox] = useState<NormalizedBbox | null>(null);
  const [movingBox, setMovingBox] = useState<{
    id: string;
    startX: number;
    startY: number;
    orig: NormalizedBbox;
  } | null>(null);

  const toNorm = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drawMode) return;
    e.stopPropagation();
    const pt = toNorm(e.clientX, e.clientY);
    setDragStart(pt);
    setDraftBox({ x: pt.x, y: pt.y, w: 0, h: 0 });
    (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (drawMode && dragStart) {
      const pt = toNorm(e.clientX, e.clientY);
      setDraftBox({
        x: Math.min(dragStart.x, pt.x),
        y: Math.min(dragStart.y, pt.y),
        w: Math.abs(pt.x - dragStart.x),
        h: Math.abs(pt.y - dragStart.y),
      });
    } else if (movingBox && onAdjustBox) {
      const pt = toNorm(e.clientX, e.clientY);
      const dx = pt.x - movingBox.startX;
      const dy = pt.y - movingBox.startY;
      const next: NormalizedBbox = {
        x: Number(Math.max(0, Math.min(1 - movingBox.orig.w, movingBox.orig.x + dx)).toFixed(4)),
        y: Number(Math.max(0, Math.min(1 - movingBox.orig.h, movingBox.orig.y + dy)).toFixed(4)),
        w: movingBox.orig.w,
        h: movingBox.orig.h,
      };
      onAdjustBox(movingBox.id, next);
    }
  };

  const handlePointerUp = () => {
    if (drawMode && draftBox && draftBox.w > 0.02 && draftBox.h > 0.02 && onAddBox) {
      onAddBox({
        x: Number(draftBox.x.toFixed(4)),
        y: Number(draftBox.y.toFixed(4)),
        w: Number(draftBox.w.toFixed(4)),
        h: Number(draftBox.h.toFixed(4)),
      });
    }
    setDragStart(null);
    setDraftBox(null);
    setMovingBox(null);
  };

  const visibleDetections = detections.filter(
    (d) => d.reviewStatus !== 'rejected' || showRejected
  );

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={`absolute inset-0 w-full h-full ${
        drawMode ? 'cursor-crosshair' : 'pointer-events-none'
      }`}
    >
      {visibleDetections.map((det, idx) => {
        const x = det.bbox.x * 1000;
        const y = det.bbox.y * 1000;
        const w = det.bbox.w * 1000;
        const h = det.bbox.h * 1000;
        const isSelected = det.id === selectedId;
        const isHovered = det.id === hoveredId;
        const isRejected = det.reviewStatus === 'rejected';
        const isPending = det.reviewStatus === 'pending';
        const isConfirmed = det.reviewStatus === 'confirmed';

        const stroke = isRejected
          ? '#6985B4'
          : isSelected || isHovered
          ? '#9AC2FF'
          : '#0058DD';
        const dashArray = isRejected ? '4 6' : isPending ? '10 6' : undefined;
        const strokeWidth = isRejected ? 2 : isSelected || isHovered ? 4 : 3;

        return (
          <g
            key={det.id}
            className="pointer-events-auto cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(det.id);
            }}
            onMouseEnter={() => onHover(det.id)}
            onMouseLeave={() => onHover(null)}
            onPointerDown={(e) => {
              if (!drawMode && onAdjustBox && isSelected) {
                e.stopPropagation();
                const pt = toNorm(e.clientX, e.clientY);
                setMovingBox({
                  id: det.id,
                  startX: pt.x,
                  startY: pt.y,
                  orig: { ...det.bbox },
                });
              }
            }}
          >
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              fill={
                isSelected
                  ? 'rgba(0, 88, 221, 0.14)'
                  : isHovered
                  ? 'rgba(154, 194, 255, 0.12)'
                  : 'transparent'
              }
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeDasharray={dashArray}
            />

            {showLabels && (
              <foreignObject
                x={x}
                y={Math.max(0, y - 38)}
                width={260}
                height={34}
                className="overflow-visible pointer-events-none"
              >
                <div className="inline-flex items-center gap-[6px] px-[8px] py-[3px] bg-asphalt-950/90 border border-asphalt-700 text-marking-white font-mono text-[16px] leading-none whitespace-nowrap">
                  {isConfirmed && <Check className="w-[14px] h-[14px] text-on-dark-accent" />}
                  {det.source === 'reviewer' && (
                    <PlusSquare className="w-[14px] h-[14px] text-on-dark-accent" />
                  )}
                  <span>
                    #{idx + 1} {det.classLabel}
                    {det.confidence !== null
                      ? ` · ${Math.round(det.confidence * 100)}%`
                      : ' · Reviewer'}
                  </span>
                </div>
              </foreignObject>
            )}
          </g>
        );
      })}

      {draftBox && (
        <rect
          x={draftBox.x * 1000}
          y={draftBox.y * 1000}
          width={draftBox.w * 1000}
          height={draftBox.h * 1000}
          fill="rgba(0, 88, 221, 0.18)"
          stroke="#9AC2FF"
          strokeWidth={3}
          strokeDasharray="6 4"
        />
      )}
    </svg>
  );
};
