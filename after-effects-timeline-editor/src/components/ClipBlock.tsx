import { useRef, useCallback, useState } from "react";
import type { Clip, ToolType, LayerType, EasingType } from "../types/timeline";
import KeyframeTrack from "./KeyframeTrack";
import NullObjectClip from "./NullObjectClip";

interface ClipBlockProps {
  clip: Clip;
  pixelsPerFrame: number;
  trackHeight: number;
  expandedHeight: number;   // total height including keyframe rows
  isSelected: boolean;
  tool: ToolType;
  trackLocked: boolean;
  prevClip?: Clip;
  nextClip?: Clip;
  allClipIds: string[];     // all clip IDs in the project (for parenting display)
  onSelect: (clipId: string, multi: boolean) => void;
  onMove: (clipId: string, newStart: number) => void;
  onTrimAbsolute: (clipId: string, edge: "left" | "right", newStart: number, newDuration: number) => void;
  onSlip: (clipId: string, newInPoint: number) => void;
  onSlide: (clipId: string, newStart: number, prevClipNewDuration: number | null, nextClipNewStart: number | null) => void;
  onRoll: (clipId: string, newDuration: number, nextClipId: string | null, nextClipNewStart: number, nextClipNewDuration: number) => void;
  onRazor: (clipId: string, frame: number) => void;
  onContextMenu: (clipId: string, x: number, y: number) => void;
  onToggleProperties: (clipId: string) => void;
  onMoveKeyframe: (clipId: string, propName: string, kfId: string, newFrame: number) => void;
  onSelectKeyframe: (clipId: string, propName: string, kfId: string, multi: boolean) => void;
  onAddKeyframe: (clipId: string, propName: string, frame: number) => void;
  onDeleteKeyframe: (clipId: string, propName: string, kfId: string) => void;
  onChangeKeyframeEasing: (clipId: string, propName: string, kfId: string, easing: EasingType) => void;
  playheadFrame: number;
  parentedChildCount?: number; // how many layers are parented to this clip
  onOpenComp?: (compId: string, clipName: string) => void; // double-click to dive into precomp
}

const TRIM_HANDLE_PX = 10;
const KF_ROW_HEIGHT = 20;
const PROP_LABEL_WIDTH = 80; // px, rendered to the left of the clip in the timeline header

// ── Layer type badge ──────────────────────────────────────────────────────────
function LayerTypeBadge({ type }: { type: LayerType }) {
  const config: Record<LayerType, { label: string; bg: string; text: string }> = {
    video:      { label: "VID",  bg: "#1e2a3a", text: "#4C7BF4" },
    audio:      { label: "AUD",  bg: "#1a2e1a", text: "#5DBD7E" },
    null:       { label: "NULL", bg: "#1e1e1e", text: "#888"    },
    solid:      { label: "SOLID",bg: "#222",    text: "#aaa"    },
    text:       { label: "TXT",  bg: "#2a1e2e", text: "#C874D9" },
    adjustment: { label: "ADJ",  bg: "#1e2a2a", text: "#4CC4D4" },
    shape:      { label: "SHP",  bg: "#2a2a1e", text: "#F0A843" },
    precomp:    { label: "COMP", bg: "#1e1428", text: "#a78bfa" },
  };
  const c = config[type] ?? config.video;
  return (
    <div
      className="px-1 py-0.5 rounded text-[7px] font-bold font-mono tracking-wider flex-shrink-0"
      style={{ background: c.bg, color: c.text, border: `1px solid ${c.text}22` }}
    >
      {c.label}
    </div>
  );
}

// ── Adjustment layer overlay ─────────────────────────────────────────────────
function AdjustmentOverlay({ width, height }: { width: number; height: number }) {
  return (
    <svg
      className="absolute inset-0 pointer-events-none"
      width={width}
      height={height}
      style={{ opacity: 0.25 }}
    >
      <defs>
        <pattern id="adj-hatch" patternUnits="userSpaceOnUse" width={8} height={8} patternTransform="rotate(45)">
          <line x1={0} y1={0} x2={0} y2={8} stroke="#4CC4D4" strokeWidth={1} />
        </pattern>
      </defs>
      <rect width={width} height={height} fill="url(#adj-hatch)" />
    </svg>
  );
}

// ── Audio waveform ─────────────────────────────────────────────────────────────
function AudioWaveform({ samples, width, height, color }: {
  samples: { value: number }[];
  width: number; height: number; color: string;
}) {
  if (!samples.length || width < 4) return null;
  const step = Math.max(1, width / samples.length);
  const mid = height / 2;
  const points = samples.map((s, i) => ({ x: i * step, amp: s.value * (mid - 2) }));
  return (
    <svg className="absolute inset-0 pointer-events-none" width={width} height={height} style={{ opacity: 0.7 }}>
      {points.map((p, i) => (
        <line key={i} x1={p.x} y1={mid - p.amp} x2={p.x} y2={mid + p.amp}
          stroke={color} strokeWidth={Math.max(1, step - 0.5)} />
      ))}
    </svg>
  );
}

// ── Thumbnail strip ────────────────────────────────────────────────────────────
function ThumbnailStrip({ width, height, color }: { width: number; height: number; color: string }) {
  const count = Math.max(1, Math.floor(width / height));
  return (
    <div className="absolute inset-0 flex overflow-hidden rounded-sm pointer-events-none">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex-shrink-0 flex items-center justify-center border-r border-black/20"
          style={{ width: height, height, background: `${color}22` }}
        >
          <svg viewBox="0 0 24 16" className="w-4 h-3" fill="none">
            <rect width="24" height="16" fill={`${color}33`} />
            <circle cx="12" cy="8" r="3" fill={`${color}88`} />
            <path d="M6 14 Q12 4 18 14" stroke={`${color}44`} strokeWidth="1" fill="none" />
          </svg>
        </div>
      ))}
    </div>
  );
}

// ── Slip overlay ──────────────────────────────────────────────────────────────
function SlipOverlay({ delta, visible }: { delta: number; visible: boolean }) {
  if (!visible) return null;
  const sign = delta > 0 ? "+" : "";
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center pointer-events-none">
      <div className="absolute inset-0 bg-black/40 rounded" />
      <div className="relative z-10 px-3 py-1.5 rounded-md text-[11px] font-mono font-bold text-white shadow-lg border border-white/20"
        style={{ background: "rgba(30,30,30,0.92)" }}>
        <span className="text-[#4CC4D4]">SLIP</span>
        <span className="ml-2 text-white">{sign}{delta}f</span>
      </div>
      <div className="relative z-10 mt-1 flex gap-4 text-[9px] text-white/50 font-mono">
        <span>← source content →</span>
      </div>
    </div>
  );
}

// ── Slide overlay ─────────────────────────────────────────────────────────────
function SlideOverlay({ delta, visible }: { delta: number; visible: boolean }) {
  if (!visible) return null;
  const sign = delta > 0 ? "+" : "";
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
      <div className="absolute inset-0 bg-black/30 rounded" />
      <div className="relative z-10 px-3 py-1.5 rounded-md text-[11px] font-mono font-bold text-white shadow-lg border border-white/20"
        style={{ background: "rgba(30,30,30,0.92)" }}>
        <span className="text-[#F0A843]">SLIDE</span>
        <span className="ml-2 text-white">{sign}{delta}f</span>
      </div>
    </div>
  );
}

// ── Parent connection indicator ───────────────────────────────────────────────
function ParentBadge({ parentId }: { parentId: string }) {
  return (
    <div
      className="absolute -top-1.5 left-3 flex items-center gap-0.5 px-1 rounded-sm"
      style={{ background: "rgba(0,0,0,0.6)", border: "1px solid #ffffff18" }}
    >
      <svg viewBox="0 0 8 6" className="w-2 h-1.5" fill="none">
        <path d="M0 5 L0 0 L4 0" stroke="#888" strokeWidth="0.8" fill="none" />
        <circle cx="6" cy="0" r="1.5" fill="#888" />
      </svg>
      <span className="text-[7px] font-mono text-[#666] truncate" style={{ maxWidth: 50 }}>
        {parentId}
      </span>
    </div>
  );
}

export default function ClipBlock({
  clip,
  pixelsPerFrame,
  trackHeight,
  expandedHeight,
  isSelected,
  tool,
  trackLocked,
  prevClip,
  nextClip,
  onSelect,
  onMove,
  onTrimAbsolute,
  onSlip,
  onSlide,
  onRoll,
  onRazor,
  onContextMenu,
  onToggleProperties,
  onMoveKeyframe,
  onSelectKeyframe,
  onAddKeyframe,
  onDeleteKeyframe,
  onChangeKeyframeEasing,
  playheadFrame,
  onOpenComp,
}: ClipBlockProps) {
  const [slipDelta, setSlipDelta] = useState(0);
  const [isSlipping, setIsSlipping] = useState(false);
  const [slideDelta, setSlideDelta] = useState(0);
  const [isSliding, setIsSliding] = useState(false);
  const dragRef = useRef<{ startX: number; origStart: number; origDuration: number; origInPoint: number } | null>(null);

  const leftPx  = clip.start * pixelsPerFrame;
  const widthPx = Math.max(4, clip.duration * pixelsPerFrame);
  const isNull       = clip.layerType === "null";
  const isPrecomp    = clip.layerType === "precomp";
  const isAdj        = clip.layerType === "adjustment";
  const isText       = clip.layerType === "text";
  const isSolid      = clip.layerType === "solid";
  const isAudio      = clip.layerType === "audio";
  const hasKfRows    = clip.propertiesExpanded && clip.properties.length > 0;
  const kfRowsHeight = hasKfRows ? clip.properties.length * KF_ROW_HEIGHT : 0;

  // For null objects render a completely different component
  if (isNull) {
    return (
      <div
        className="absolute"
        style={{ left: leftPx, top: 0, width: widthPx, height: expandedHeight, zIndex: isSelected ? 20 : 10 }}
        onMouseDown={(e) => {
          if (trackLocked) return;
          e.stopPropagation();
          onSelect(clip.id, e.shiftKey || e.metaKey);
        }}
        onContextMenu={(e) => { e.preventDefault(); onContextMenu(clip.id, e.clientX, e.clientY); }}
      >
        <NullObjectClip
          clip={clip}
          width={widthPx}
          height={trackHeight}
          isSelected={isSelected}
          isParent={false}
          childCount={0}
        />
      </div>
    );
  }

  // ── Trim handle drag ─────────────────────────────────────────────────────
  const handleTrimMouseDown = (edge: "left" | "right", e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const origStart = clip.start;
    const origDuration = clip.duration;

    const onMove = (mv: MouseEvent) => {
      const dx = mv.clientX - startX;
      const frameDelta = dx / pixelsPerFrame;
      if (edge === "left") {
        const newStart    = Math.max(0, Math.round(origStart + frameDelta));
        const newDuration = Math.max(1, Math.round(origDuration - (newStart - origStart)));
        onTrimAbsolute(clip.id, "left", newStart, newDuration);
      } else {
        const newDuration = Math.max(1, Math.round(origDuration + frameDelta));
        onTrimAbsolute(clip.id, "right", origStart, newDuration);
      }
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  // ── Main clip mousedown ──────────────────────────────────────────────────
  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (trackLocked) return;
      e.stopPropagation();

      // Right-click = context menu
      if (e.button === 2) {
        onContextMenu(clip.id, e.clientX, e.clientY);
        return;
      }

      onSelect(clip.id, e.shiftKey || e.metaKey);

      // ── RAZOR ────────────────────────────────────────────────────────────
      if (tool === "razor") {
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const x = e.clientX - rect.left;
        const frame = Math.round(clip.start + x / pixelsPerFrame);
        onRazor(clip.id, frame);
        return;
      }

      // ── SLIP ─────────────────────────────────────────────────────────────
      if (tool === "slip") {
        const startX = e.clientX;
        const origInPoint = clip.inPoint;
        const effectiveSourceDuration = Math.max(clip.sourceDuration, clip.duration + 200);
        const maxSlip = effectiveSourceDuration - clip.duration;
        setIsSlipping(true);
        setSlipDelta(0);

        const onMove = (mv: MouseEvent) => {
          const dx = mv.clientX - startX;
          const frameDelta = Math.round(dx / pixelsPerFrame);
          const newInPoint = Math.max(0, Math.min(maxSlip, origInPoint - frameDelta));
          const delta = origInPoint - newInPoint;
          setSlipDelta(delta);
          onSlip(clip.id, newInPoint);
        };
        const onUp = () => {
          setIsSlipping(false);
          window.removeEventListener("mousemove", onMove);
          window.removeEventListener("mouseup", onUp);
        };
        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
        return;
      }

      // ── SLIDE ────────────────────────────────────────────────────────────
      if (tool === "slide") {
        const startX = e.clientX;
        const origStart = clip.start;
        setIsSliding(true);
        setSlideDelta(0);

        const onMove = (mv: MouseEvent) => {
          const dx = mv.clientX - startX;
          const frameDelta = Math.round(dx / pixelsPerFrame);
          const newStart = Math.max(0, origStart + frameDelta);
          setSlideDelta(frameDelta);

          const prevNewDuration = prevClip
            ? Math.max(1, prevClip.duration + (newStart - origStart))
            : null;
          const nextNewStart = nextClip
            ? Math.max(newStart + clip.duration, nextClip.start + (newStart - origStart))
            : null;

          onSlide(clip.id, newStart, prevNewDuration, nextNewStart);
        };
        const onUp = () => {
          setIsSliding(false);
          window.removeEventListener("mousemove", onMove);
          window.removeEventListener("mouseup", onUp);
        };
        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
        return;
      }

      // ── ROLL ─────────────────────────────────────────────────────────────
      if (tool === "roll") {
        const startX = e.clientX;
        dragRef.current = {
          startX,
          origStart: clip.start,
          origDuration: clip.duration,
          origInPoint: clip.inPoint,
        };

        const onMove = (mv: MouseEvent) => {
          const dx = mv.clientX - startX;
          const frameDelta = Math.round(dx / pixelsPerFrame);
          const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
          const relX = e.clientX - rect.left;
          const isRightHalf = relX > widthPx / 2;

          if (!isRightHalf && prevClip) {
            // Roll left edit point with prev clip
            const newDuration = Math.max(1, clip.duration - frameDelta);
            const newStart    = clip.start + (clip.duration - newDuration);
            const prevNewDur  = Math.max(1, prevClip.duration + (newStart - clip.start));
            onRoll(clip.id, newDuration, prevClip.id, prevClip.start, prevNewDur);
          } else if (isRightHalf && nextClip) {
            // Roll right edit point with next clip
            const newDuration    = Math.max(1, clip.duration + frameDelta);
            const nextNewStart   = clip.start + newDuration;
            const nextNewDur     = Math.max(1, nextClip.duration - (nextNewStart - nextClip.start));
            onRoll(clip.id, newDuration, nextClip.id, nextNewStart, nextNewDur);
          }
        };
        const onUp = () => {
          dragRef.current = null;
          window.removeEventListener("mousemove", onMove);
          window.removeEventListener("mouseup", onUp);
        };
        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
        return;
      }

      // ── SELECT / MOVE ─────────────────────────────────────────────────────
      if (tool === "select") {
        const startX = e.clientX;
        const origStart = clip.start;

        const onMoveHandler = (mv: MouseEvent) => {
          const dx = mv.clientX - startX;
          if (Math.abs(dx) > 2) {
            const frameDelta = Math.round(dx / pixelsPerFrame);
            onMove(clip.id, Math.max(0, origStart + frameDelta));
          }
        };
        const onUp = () => {
          window.removeEventListener("mousemove", onMoveHandler);
          window.removeEventListener("mouseup", onUp);
        };
        window.addEventListener("mousemove", onMoveHandler);
        window.addEventListener("mouseup", onUp);
      }
    },
    [
      clip, pixelsPerFrame, widthPx, tool, trackLocked,
      prevClip, nextClip,
      onSelect, onRazor, onSlip, onSlide, onRoll, onMove, onContextMenu,
    ]
  );

  // ── Render clip body ─────────────────────────────────────────────────────
  const borderColor = isSelected ? "#fff" : `${clip.color}cc`;
  const bgGradient  = isAdj
    ? `linear-gradient(135deg, ${clip.color}18, ${clip.color}08)`
    : isSolid
    ? `linear-gradient(135deg, #1a1a1a, #222)`
    : isPrecomp
    ? `linear-gradient(135deg, #1e1428, #2a1a3e)`
    : `linear-gradient(135deg, ${clip.color}44, ${clip.color}28)`;

  const cursorStyle =
    tool === "razor"  ? "crosshair" :
    tool === "slip"   ? "ew-resize" :
    tool === "slide"  ? "ew-resize" :
    tool === "roll"   ? "col-resize" :
    "grab";

  return (
    <div
      className="absolute"
      style={{
        left: leftPx,
        top: 0,
        width: widthPx,
        height: expandedHeight,
        zIndex: isSelected ? 20 : 10,
      }}
    >
      {/* Parent connector */}
      {clip.parentId && <ParentBadge parentId={clip.parentId} />}

      {/* ── Clip body ── */}
      <div
        className="absolute overflow-hidden select-none"
        style={{
          top: 0,
          left: 0,
          width: widthPx,
          height: trackHeight,
          borderRadius: 4,
          border: `1.5px solid ${borderColor}`,
          background: bgGradient,
          opacity: clip.disabled ? 0.4 : 1,
          cursor: cursorStyle,
          boxShadow: isSelected ? `0 0 0 1px #fff4, 0 2px 8px ${clip.color}44` : `0 1px 3px rgba(0,0,0,0.4)`,
        }}
        onMouseDown={handleMouseDown}
        onDoubleClick={(e) => {
          if (isPrecomp && clip.linkedCompId && onOpenComp) {
            e.stopPropagation();
            onOpenComp(clip.linkedCompId, clip.name);
          }
        }}
        onContextMenu={(e) => { e.preventDefault(); onContextMenu(clip.id, e.clientX, e.clientY); }}
      >
        {/* Color bar */}
        <div className="absolute left-0 top-0 bottom-0 w-[3px]" style={{ background: clip.color, borderRadius: "4px 0 0 4px" }} />

        {/* Adjustment hatch */}
        {isAdj && <AdjustmentOverlay width={widthPx} height={trackHeight} />}

        {/* Thumbnail strip for video */}
        {!isAudio && !isAdj && !isSolid && !isText && !isPrecomp && widthPx > 40 && trackHeight > 50 && (
          <div className="absolute inset-y-0 left-[3px] right-0 overflow-hidden" style={{ top: 16 }}>
            <ThumbnailStrip width={widthPx - 3} height={trackHeight - 20} color={clip.color} />
          </div>
        )}

        {/* Audio waveform */}
        {isAudio && (
          <div className="absolute inset-y-0 left-[3px] right-0 overflow-hidden" style={{ top: 14 }}>
            <AudioWaveform
              samples={clip.audioSamples}
              width={widthPx - 3}
              height={trackHeight - 16}
              color={clip.color}
            />
          </div>
        )}

        {/* Header row */}
        <div className="absolute top-0 left-[5px] right-0 flex items-center gap-1 px-1 pt-1 overflow-hidden" style={{ height: 16 }}>
          <LayerTypeBadge type={clip.layerType} />
          <span className="text-[10px] font-medium text-white/90 truncate leading-none">
            {clip.name}
          </span>
          {clip.aeLayerIndex !== undefined && (
            <span className="ml-auto text-[8px] text-white/30 font-mono flex-shrink-0 pr-1">[{clip.aeLayerIndex}]</span>
          )}
        </div>

        {/* Text layer special content */}
        {isText && widthPx > 60 && (
          <div className="absolute bottom-1 left-2 right-2 flex items-center justify-center pointer-events-none">
            <span className="text-[9px] text-white/50 italic truncate">T</span>
          </div>
        )}

        {/* Solid color swatch */}
        {isSolid && (
          <div
            className="absolute bottom-1.5 left-2 w-3 h-3 rounded-sm border border-white/20"
            style={{ background: clip.color }}
          />
        )}

        {/* Precomp — diagonal filmstrip + "double-click to open" hint */}
        {isPrecomp && (
          <>
            {/* Animated shimmer stripe pattern */}
            <svg className="absolute inset-0 pointer-events-none" width={widthPx} height={trackHeight} style={{ opacity: 0.18 }}>
              <defs>
                <pattern id={`comp-stripe-${clip.id}`} patternUnits="userSpaceOnUse" width={16} height={16} patternTransform="rotate(30)">
                  <rect width={8} height={16} fill="#a78bfa" />
                </pattern>
              </defs>
              <rect width={widthPx} height={trackHeight} fill={`url(#comp-stripe-${clip.id})`} />
            </svg>
            {/* Mini comp icon grid */}
            {widthPx > 60 && (
              <div className="absolute inset-0 flex items-center justify-center gap-0.5 pointer-events-none" style={{ top: 14 }}>
                {[0,1,2].map(i => (
                  <div key={i} className="rounded-[2px] border border-[#a78bfa44]" style={{ width: 14, height: 10, background: `#a78bfa${i === 1 ? "22" : "11"}` }} />
                ))}
              </div>
            )}
            {/* Double-click hint */}
            {widthPx > 90 && (
              <div className="absolute bottom-1 left-0 right-0 flex items-center justify-center pointer-events-none">
                <span className="text-[7px] font-mono text-[#a78bfa88]">⏎ double-click to open</span>
              </div>
            )}
          </>
        )}

        {/* Slip/Slide overlays */}
        <SlipOverlay  delta={slipDelta}  visible={isSlipping} />
        <SlideOverlay delta={slideDelta} visible={isSliding}  />

        {/* Roll zones */}
        {tool === "roll" && (
          <>
            <div className="absolute left-0 top-0 bottom-0 w-[30%] bg-[#4C7BF4]/10 border-r border-[#4C7BF4]/30" />
            <div className="absolute right-0 top-0 bottom-0 w-[30%] bg-[#4C7BF4]/10 border-l border-[#4C7BF4]/30" />
          </>
        )}

        {/* TRIM HANDLES */}
        {!trackLocked && tool === "select" && (
          <>
            <div
              className="absolute left-0 top-0 bottom-0 z-20 flex items-center justify-center hover:bg-white/10 transition-colors"
              style={{ width: TRIM_HANDLE_PX, cursor: "w-resize", borderRadius: "4px 0 0 4px" }}
              onMouseDown={(e) => handleTrimMouseDown("left", e)}
            >
              <div className="w-px h-4 bg-white/40 rounded" />
            </div>
            <div
              className="absolute right-0 top-0 bottom-0 z-20 flex items-center justify-center hover:bg-white/10 transition-colors"
              style={{ width: TRIM_HANDLE_PX, cursor: "e-resize", borderRadius: "0 4px 4px 0" }}
              onMouseDown={(e) => handleTrimMouseDown("right", e)}
            >
              <div className="w-px h-4 bg-white/40 rounded" />
            </div>
          </>
        )}

        {/* Keyframe expand toggle */}
        {clip.properties.length > 0 && (
          <button
            className="absolute bottom-0.5 right-1 z-20 w-3 h-3 flex items-center justify-center hover:bg-white/10 rounded transition-colors"
            style={{ fontSize: 8, color: "#ffffff66" }}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); onToggleProperties(clip.id); }}
            title="Toggle keyframe properties"
          >
            {clip.propertiesExpanded ? "▲" : "▼"}
          </button>
        )}
      </div>

      {/* ── Keyframe property rows ── */}
      {hasKfRows && (
        <div
          className="absolute overflow-hidden"
          style={{
            top: trackHeight,
            left: 0,
            width: widthPx,
            height: kfRowsHeight,
            background: "#111",
            borderLeft: `1px solid ${clip.color}44`,
            borderRight: `1px solid ${clip.color}44`,
            borderBottom: `1px solid ${clip.color}44`,
            borderRadius: "0 0 3px 3px",
          }}
        >
          {clip.properties.map((prop) => (
            <div key={prop.name} className="relative flex" style={{ height: KF_ROW_HEIGHT }}>
              {/* Property name label rendered inside the track area */}
              <div
                className="absolute left-0 top-0 bottom-0 flex items-center px-1 z-10 pointer-events-none"
                style={{ width: PROP_LABEL_WIDTH, background: "#0d0d0d", borderRight: "1px solid #222" }}
              >
                <div className="w-1.5 h-1.5 rounded-full mr-1 flex-shrink-0" style={{ background: prop.color }} />
                <span className="text-[8px] font-mono text-[#888] truncate">{prop.name}</span>
              </div>

              {/* Keyframe track (offset by label width) */}
              <div className="absolute" style={{ left: PROP_LABEL_WIDTH, right: 0, top: 0, bottom: 0 }}>
                <KeyframeTrack
                  property={prop}
                  clipStart={clip.start}
                  clipDuration={clip.duration}
                  pixelsPerFrame={pixelsPerFrame}
                  clipLeft={leftPx + PROP_LABEL_WIDTH}
                  rowHeight={KF_ROW_HEIGHT}
                  playheadFrame={playheadFrame}
                  onMoveKeyframe={(propName, kfId, frame) =>
                    onMoveKeyframe(clip.id, propName, kfId, frame)
                  }
                  onSelectKeyframe={(propName, kfId, multi) =>
                    onSelectKeyframe(clip.id, propName, kfId, multi)
                  }
                  onAddKeyframe={(propName, frame) =>
                    onAddKeyframe(clip.id, propName, frame)
                  }
                  onDeleteKeyframe={(propName, kfId) =>
                    onDeleteKeyframe(clip.id, propName, kfId)
                  }
                  onChangeEasing={(propName, kfId, easing) =>
                    onChangeKeyframeEasing(clip.id, propName, kfId, easing)
                  }
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
