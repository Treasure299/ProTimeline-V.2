import { useRef, useCallback } from "react";
import type { KeyframeProperty, Keyframe, EasingType } from "../types/timeline";

interface KeyframeTrackProps {
  property: KeyframeProperty;
  clipStart: number;
  clipDuration: number;
  pixelsPerFrame: number;
  clipLeft: number;        // px offset of clip left edge (for absolute positioning)
  rowHeight: number;
  playheadFrame: number;
  onMoveKeyframe: (propName: string, kfId: string, newFrame: number) => void;
  onSelectKeyframe: (propName: string, kfId: string, multi: boolean) => void;
  onAddKeyframe: (propName: string, frame: number) => void;
  onDeleteKeyframe: (propName: string, kfId: string) => void;
  onChangeEasing: (propName: string, kfId: string, easing: EasingType) => void;
}

// Easing icons
function EasingIcon({ easing, selected }: { easing: EasingType; selected: boolean }) {
  const c = selected ? "#fff" : "#aaa";
  switch (easing) {
    case "linear":
      return (
        <svg width="8" height="8" viewBox="0 0 8 8">
          <line x1="0" y1="8" x2="8" y2="0" stroke={c} strokeWidth="1.5" />
        </svg>
      );
    case "bezier":
    case "ease-in":
    case "ease-out":
      return (
        <svg width="8" height="8" viewBox="0 0 8 8">
          <path d="M0 8 C2 8 6 0 8 0" stroke={c} strokeWidth="1.2" fill="none" />
        </svg>
      );
    case "hold":
      return (
        <svg width="8" height="8" viewBox="0 0 8 8">
          <line x1="0" y1="4" x2="6" y2="4" stroke={c} strokeWidth="1.5" />
          <line x1="6" y1="0" x2="6" y2="8" stroke={c} strokeWidth="1.5" />
        </svg>
      );
    default:
      return null;
  }
}

// Diamond keyframe marker
function KeyframeDiamond({
  kf,
  x,
  size,
  color,
  onMouseDown,
  onContextMenu,
}: {
  kf: Keyframe;
  x: number;
  size: number;
  color: string;
  onMouseDown: (e: React.MouseEvent) => void;
  onContextMenu: (e: React.MouseEvent) => void;
}) {
  const half = size / 2;
  return (
    <g
      transform={`translate(${x}, 0)`}
      style={{ cursor: "ew-resize" }}
      onMouseDown={onMouseDown}
      onContextMenu={onContextMenu}
    >
      {/* Hit area */}
      <rect x={-8} y={-8} width={16} height={16} fill="transparent" />
      {/* Shadow */}
      <polygon
        points={`0,${-half + 1} ${half},1 0,${half + 1} ${-half},1`}
        fill="rgba(0,0,0,0.5)"
      />
      {/* Diamond */}
      <polygon
        points={`0,${-half} ${half},0 0,${half} ${-half},0`}
        fill={kf.selected ? "#fff" : color}
        stroke={kf.selected ? color : "rgba(0,0,0,0.6)"}
        strokeWidth={kf.selected ? 1.5 : 1}
      />
      {/* Easing micro-icon inside */}
      <foreignObject x={-4} y={-4} width={8} height={8} style={{ pointerEvents: "none" }}>
        <EasingIcon easing={kf.easing} selected={kf.selected} />
      </foreignObject>
    </g>
  );
}

export default function KeyframeTrack({
  property,
  clipStart,
  clipDuration,
  pixelsPerFrame,
  rowHeight,
  onMoveKeyframe,
  onSelectKeyframe,
  onAddKeyframe,
  onDeleteKeyframe: _onDeleteKeyframe,
  onChangeEasing,
}: KeyframeTrackProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const width = clipDuration * pixelsPerFrame;
  const midY = rowHeight / 2;
  const diamondSize = 9;

  const frameToX = (frame: number) => (frame - clipStart) * pixelsPerFrame;

  const handleKfMouseDown = useCallback(
    (kf: Keyframe, e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      onSelectKeyframe(property.name, kf.id, e.shiftKey || e.metaKey);

      const startX = e.clientX;
      const origFrame = kf.frame;

      const onMove = (mv: MouseEvent) => {
        const dx = mv.clientX - startX;
        const frameDelta = Math.round(dx / pixelsPerFrame);
        const newFrame = Math.max(clipStart, Math.min(clipStart + clipDuration - 1, origFrame + frameDelta));
        onMoveKeyframe(property.name, kf.id, newFrame);
      };
      const onUp = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    },
    [property.name, pixelsPerFrame, clipStart, clipDuration, onSelectKeyframe, onMoveKeyframe]
  );

  const handleKfContextMenu = useCallback(
    (kf: Keyframe, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      // Cycle easing on right-click
      const order: EasingType[] = ["linear", "bezier", "ease-in", "ease-out", "hold"];
      const cur = order.indexOf(kf.easing);
      const next = order[(cur + 1) % order.length];
      onChangeEasing(property.name, kf.id, next);
    },
    [property.name, onChangeEasing]
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = e.clientX - rect.left;
      const frame = Math.round(x / pixelsPerFrame) + clipStart;
      onAddKeyframe(property.name, frame);
    },
    [property.name, pixelsPerFrame, clipStart, onAddKeyframe]
  );

  return (
    <div
      className="relative border-b border-[#2a2a2a] select-none"
      style={{ height: rowHeight, width }}
    >
      {/* Property label */}
      <div
        className="absolute left-0 top-0 bottom-0 flex items-center px-1.5 pointer-events-none z-10"
        style={{ width: 0 }}
      >
        {/* Label floats left of the clip — handled by parent positioning */}
      </div>

      {/* Track line */}
      <svg
        ref={svgRef}
        className="absolute inset-0 overflow-visible"
        width={width}
        height={rowHeight}
        onDoubleClick={handleDoubleClick}
        style={{ cursor: "crosshair" }}
      >
        {/* Center guide line */}
        <line
          x1={0}
          y1={midY}
          x2={width}
          y2={midY}
          stroke="#2e2e2e"
          strokeWidth={1}
          strokeDasharray="4 3"
        />

        {/* Keyframe connections */}
        {property.keyframes.map((kf, i) => {
          const next = property.keyframes[i + 1];
          if (!next) return null;
          const x1 = frameToX(kf.frame);
          const x2 = frameToX(next.frame);
          return (
            <line
              key={`line_${kf.id}`}
              x1={x1}
              y1={midY}
              x2={x2}
              y2={midY}
              stroke={property.color}
              strokeWidth={1.5}
              opacity={0.5}
            />
          );
        })}

        {/* Diamonds */}
        {property.keyframes.map((kf) => {
          const x = frameToX(kf.frame);
          if (x < -20 || x > width + 20) return null;
          return (
            <KeyframeDiamond
              key={kf.id}
              kf={kf}
              x={x}
              size={diamondSize}
              color={property.color}
              onMouseDown={(e) => handleKfMouseDown(kf, e)}
              onContextMenu={(e) => handleKfContextMenu(kf, e)}
            />
          );
        })}
      </svg>

      {/* Delete hint for selected */}
      {property.keyframes.some((k) => k.selected) && (
        <div className="absolute right-1 top-0 bottom-0 flex items-center pointer-events-none">
          <span className="text-[8px] text-[#555] font-mono">Del</span>
        </div>
      )}
    </div>
  );
}
