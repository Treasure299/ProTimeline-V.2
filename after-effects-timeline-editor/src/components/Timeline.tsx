import { useRef, useCallback, useEffect, useState } from "react";
import type { Clip, Track, ToolType, EasingType } from "../types/timeline";
import TrackHeader from "./TrackHeader";
import ClipBlock from "./ClipBlock";
import TimeRuler from "./TimeRuler";
import ContextMenu from "./ContextMenu";

const TRACK_HEADER_WIDTH = 168;
const KF_ROW_HEIGHT = 20;

interface TimelineProps {
  tracks: Track[];
  playheadFrame: number;
  duration: number;
  fps: number;
  zoom: number;
  scrollX: number;
  scrollY: number;
  selectedClipIds: string[];
  selectedTool: ToolType;
  inPoint: number | null;
  outPoint: number | null;
  onSeek: (frame: number) => void;
  onScrollX: (x: number) => void;
  onScrollY: (y: number) => void;
  onSelectClip: (clipId: string, multi: boolean) => void;
  onMoveClip: (clipId: string, newStart: number) => void;
  onTrimClipAbsolute: (clipId: string, edge: "left" | "right", newStart: number, newDuration: number) => void;
  onSlipClip: (clipId: string, newInPoint: number) => void;
  onSlideClip: (clipId: string, newStart: number, prevClipId: string | null, prevNewDuration: number | null, nextClipId: string | null, nextNewStart: number | null) => void;
  onRollClip: (clipId: string, newDuration: number, neighborId: string | null, neighborNewStart: number, neighborNewDuration: number) => void;
  onRazorClip: (clipId: string, frame: number) => void;
  onClipAction: (action: string, clipId: string) => void;
  onToggleMute: (trackId: string) => void;
  onToggleSolo: (trackId: string) => void;
  onToggleLock: (trackId: string) => void;
  onToggleVisible: (trackId: string) => void;
  onToggleCollapse: (trackId: string) => void;
  onAddTrack: (type: "video" | "audio") => void;
  onZoomChange: (newZoom: number) => void;
  onToggleProperties: (clipId: string) => void;
  onMoveKeyframe: (clipId: string, propName: string, kfId: string, newFrame: number) => void;
  onSelectKeyframe: (clipId: string, propName: string, kfId: string, multi: boolean) => void;
  onAddKeyframe: (clipId: string, propName: string, frame: number) => void;
  onDeleteKeyframe: (clipId: string, propName: string, kfId: string) => void;
  onChangeKeyframeEasing: (clipId: string, propName: string, kfId: string, easing: EasingType) => void;
  onOpenComp?: (compId: string, clipName: string) => void;
}

export default function Timeline({
  tracks,
  playheadFrame,
  duration,
  fps,
  zoom,
  scrollX,
  scrollY,
  selectedClipIds,
  selectedTool,
  inPoint,
  outPoint,
  onSeek,
  onScrollX,
  onScrollY,
  onSelectClip,
  onMoveClip,
  onTrimClipAbsolute,
  onSlipClip,
  onSlideClip,
  onRollClip,
  onRazorClip,
  onClipAction,
  onToggleMute,
  onToggleSolo,
  onToggleLock,
  onToggleVisible,
  onToggleCollapse,
  onAddTrack,
  onZoomChange,
  onToggleProperties,
  onMoveKeyframe,
  onSelectKeyframe,
  onAddKeyframe,
  onDeleteKeyframe,
  onChangeKeyframeEasing,
  onOpenComp,
}: TimelineProps) {
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const clipAreaRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(800);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; clipId: string; isPrecomp: boolean } | null>(null);
  const [hoverFrame, setHoverFrame] = useState<number | null>(null);

  // All clip ids for parenting display
  const allClipIds = tracks.flatMap(t => t.clips.map(c => c.id));

  useEffect(() => {
    const el = scrollAreaRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      setContainerWidth(entries[0].contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pixelsPerFrame = zoom;
  const totalWidth = Math.max(containerWidth, duration * pixelsPerFrame + 200);

  // Compute track heights accounting for keyframe expansion
  function getTrackExpandedHeight(track: Track): number {
    if (track.collapsed) return track.height;
    const kfRowsTotal = track.clips
      .filter(c => c.propertiesExpanded)
      .reduce((acc, c) => acc + c.properties.length * KF_ROW_HEIGHT, 0);
    return track.height + kfRowsTotal;
  }

  const trackHeights = tracks.map(getTrackExpandedHeight);
  const totalHeight = trackHeights.reduce((a, b) => a + b, 0);

  const trackOffsets: number[] = [];
  let acc = 0;
  for (const h of trackHeights) {
    trackOffsets.push(acc);
    acc += h;
  }

  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      onScrollX(e.currentTarget.scrollLeft);
      onScrollY(e.currentTarget.scrollTop);
    },
    [onScrollX, onScrollY]
  );

  // Scroll to keep playhead in view
  useEffect(() => {
    const playX = playheadFrame * pixelsPerFrame;
    const scrollEnd = scrollX + containerWidth - TRACK_HEADER_WIDTH;
    if (playX < scrollX || playX > scrollEnd) {
      onScrollX(Math.max(0, playX - containerWidth / 3));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playheadFrame]);

  const handleTrackMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left + scrollX;
      setHoverFrame(Math.max(0, Math.round(x / pixelsPerFrame)));
    },
    [scrollX, pixelsPerFrame]
  );

  const handleTrackClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (selectedTool === "select") {
        if ((e.target as HTMLElement).classList.contains("track-lane")) {
          onSelectClip("", false);
        }
      }
    },
    [selectedTool, onSelectClip]
  );

  // HAND TOOL + ZOOM TOOL
  const handleTrackAreaMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (selectedTool === "hand") {
        e.preventDefault();
        const startX = e.clientX;
        const startY = e.clientY;
        const startScrollX = scrollX;
        const startScrollY = scrollY;
        const el = clipAreaRef.current;
        const onMove = (mv: MouseEvent) => {
          const dx = mv.clientX - startX;
          const dy = mv.clientY - startY;
          const nx = Math.max(0, startScrollX - dx);
          const ny = Math.max(0, startScrollY - dy);
          onScrollX(nx);
          onScrollY(ny);
          if (el) { el.scrollLeft = nx; el.scrollTop = ny; }
        };
        const onUp = () => {
          window.removeEventListener("mousemove", onMove);
          window.removeEventListener("mouseup", onUp);
        };
        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
        return;
      }
      if (selectedTool === "zoom") {
        e.preventDefault();
        const rect = e.currentTarget.getBoundingClientRect();
        const clickX = e.clientX - rect.left + scrollX;
        const factor = e.button === 2 || e.altKey ? 0.667 : 1.5;
        const newZoom = Math.min(16, Math.max(0.2, zoom * factor));
        const newScrollX = Math.max(0, clickX * (newZoom / zoom) - (e.clientX - rect.left));
        onZoomChange(newZoom);
        setTimeout(() => {
          if (clipAreaRef.current) clipAreaRef.current.scrollLeft = newScrollX;
          onScrollX(newScrollX);
        }, 0);
        return;
      }
    },
    [selectedTool, scrollX, scrollY, zoom, onScrollX, onScrollY, onZoomChange]
  );

  // Ctrl+scroll zoom
  useEffect(() => {
    const el = clipAreaRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.15 : 0.87;
        onZoomChange(Math.min(16, Math.max(0.2, zoom * factor)));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoom, onZoomChange]);

  // Delete key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        selectedClipIds.forEach((id) => onClipAction("delete", id));
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [selectedClipIds, onClipAction]);

  // Sync scroll
  useEffect(() => {
    const el = clipAreaRef.current;
    if (!el) return;
    if (Math.abs(el.scrollLeft - scrollX) > 1) el.scrollLeft = scrollX;
    if (Math.abs(el.scrollTop - scrollY) > 1) el.scrollTop = scrollY;
  }, [scrollX, scrollY]);

  const playheadX = playheadFrame * pixelsPerFrame - scrollX;

  const getAdjacentClips = (track: Track, clipId: string): { prev?: Clip; next?: Clip } => {
    const sorted = [...track.clips].sort((a, b) => a.start - b.start);
    const idx = sorted.findIndex((c) => c.id === clipId);
    if (idx === -1) return {};
    return { prev: sorted[idx - 1], next: sorted[idx + 1] };
  };

  const trackAreaCursor =
    selectedTool === "razor"  ? "crosshair" :
    selectedTool === "hand"   ? "grab" :
    selectedTool === "zoom"   ? "zoom-in" :
    selectedTool === "slip" || selectedTool === "slide" ? "ew-resize" :
    "default";

  return (
    <div className="flex flex-col flex-1 overflow-hidden bg-[#181818]">
      {/* Ruler row */}
      <div className="flex shrink-0">
        <div
          className="shrink-0 bg-[#161616] border-b border-r border-[#2a2a2a] flex items-end justify-between pb-1 px-2"
          style={{ width: TRACK_HEADER_WIDTH }}
        >
          <span className="text-[8px] text-[#444] font-mono uppercase tracking-wider">Layers</span>
          <div className="flex gap-1">
            <button
              onClick={() => onAddTrack("video")}
              title="Add Video Track"
              className="text-[8px] text-[#555] hover:text-[#4C7BF4] px-1 py-0.5 hover:bg-[#1e2a3a] rounded transition-colors font-mono"
            >
              +V
            </button>
            <button
              onClick={() => onAddTrack("audio")}
              title="Add Audio Track"
              className="text-[8px] text-[#555] hover:text-[#5DBD7E] px-1 py-0.5 hover:bg-[#1a2e1a] rounded transition-colors font-mono"
            >
              +A
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-hidden" ref={scrollAreaRef}>
          <TimeRuler
            fps={fps}
            duration={duration}
            pixelsPerFrame={pixelsPerFrame}
            scrollX={scrollX}
            playheadFrame={playheadFrame}
            inPoint={inPoint}
            outPoint={outPoint}
            containerWidth={containerWidth}
            onSeek={onSeek}
            onSetInPoint={() => {}}
            onSetOutPoint={() => {}}
          />
        </div>
      </div>

      {/* Track area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Track headers */}
        <div
          className="shrink-0 overflow-hidden border-r border-[#2a2a2a]"
          style={{ width: TRACK_HEADER_WIDTH }}
        >
          <div style={{ transform: `translateY(-${scrollY}px)` }}>
            {tracks.map((track, ti) => (
              <TrackHeader
                key={track.id}
                track={track}
                totalHeight={trackHeights[ti]}
                onToggleMute={onToggleMute}
                onToggleSolo={onToggleSolo}
                onToggleLock={onToggleLock}
                onToggleVisible={onToggleVisible}
                onToggleCollapse={onToggleCollapse}
              />
            ))}
          </div>
        </div>

        {/* Scrollable clip area */}
        <div
          ref={clipAreaRef}
          className="flex-1 overflow-auto relative"
          onScroll={handleScroll}
          onMouseMove={handleTrackMouseMove}
          onMouseLeave={() => setHoverFrame(null)}
          onClick={handleTrackClick}
          onMouseDown={handleTrackAreaMouseDown}
          onContextMenu={(e) => { if (selectedTool === "zoom") e.preventDefault(); }}
          style={{ cursor: trackAreaCursor }}
        >
          <div style={{ width: totalWidth, height: Math.max(totalHeight, 300), position: "relative" }}>
            {/* Track lanes */}
            {tracks.map((track, ti) => {
              const top = trackOffsets[ti];
              const expandedH = trackHeights[ti];
              const isNull   = track.layerType === "null";
              const isAdj    = track.layerType === "adjustment";
              const isAudio  = track.type === "audio";

              const laneBg = isNull
                ? "bg-[#141414]"
                : isAdj
                ? "bg-[#131c1c]"
                : isAudio
                ? "bg-[#131a14]"
                : "bg-[#161b22]";

              return (
                <div
                  key={track.id}
                  className={`absolute left-0 right-0 track-lane border-b ${laneBg} ${
                    track.locked ? "opacity-70" : ""
                  } ${isNull ? "border-[#222]" : isAdj ? "border-[#1a2a2a]" : "border-[#1e1e1e]"}`}
                  style={{ top, height: expandedH }}
                >
                  {/* Locked hatch */}
                  {track.locked && (
                    <div className="absolute inset-0 pointer-events-none z-20">
                      <div
                        className="absolute inset-0 opacity-50"
                        style={{
                          backgroundImage:
                            "repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(255,255,255,0.015) 10px, rgba(255,255,255,0.015) 14px)",
                        }}
                      />
                    </div>
                  )}

                  {/* Null track dashed centerline */}
                  {isNull && (
                    <div
                      className="absolute left-0 right-0 pointer-events-none"
                      style={{
                        top: track.height / 2,
                        height: 1,
                        background: "repeating-linear-gradient(90deg, #333 0, #333 4px, transparent 4px, transparent 8px)",
                      }}
                    />
                  )}

                  {/* Parenting indent line */}
                  {track.clips.some(c => c.parentId) && (
                    <div
                      className="absolute left-0 top-0 bottom-0 pointer-events-none"
                      style={{ width: 2, background: "#333" }}
                    />
                  )}

                  {/* Clips */}
                  {track.clips.map((clip) => {
                    const { prev, next } = getAdjacentClips(track, clip.id);
                    const clipExpandedH = track.collapsed ? track.height :
                      clip.propertiesExpanded
                        ? track.height + clip.properties.length * KF_ROW_HEIGHT
                        : track.height;
                    return (
                      <ClipBlock
                        key={clip.id}
                        clip={clip}
                        pixelsPerFrame={pixelsPerFrame}
                        trackHeight={track.height}
                        expandedHeight={clipExpandedH}
                        isSelected={selectedClipIds.includes(clip.id)}
                        tool={selectedTool}
                        trackLocked={track.locked}
                        prevClip={prev}
                        nextClip={next}
                        allClipIds={allClipIds}
                        onSelect={onSelectClip}
                        onMove={onMoveClip}
                        onTrimAbsolute={onTrimClipAbsolute}
                        onSlip={onSlipClip}
                        onSlide={(clipId, newStart, prevNewDur, nextNewStart) =>
                          onSlideClip(clipId, newStart, prev?.id ?? null, prevNewDur, next?.id ?? null, nextNewStart)
                        }
                        onRoll={(clipId, newDur, neighborId, neighborNewStart, neighborNewDur) =>
                          onRollClip(clipId, newDur, neighborId, neighborNewStart, neighborNewDur)
                        }
                        onRazor={onRazorClip}
                        onContextMenu={(clipId, x, y) => setContextMenu({ x, y, clipId, isPrecomp: clip.layerType === "precomp" })}
                        onToggleProperties={onToggleProperties}
                        onMoveKeyframe={onMoveKeyframe}
                        onSelectKeyframe={onSelectKeyframe}
                        onAddKeyframe={onAddKeyframe}
                        onDeleteKeyframe={onDeleteKeyframe}
                        onChangeKeyframeEasing={onChangeKeyframeEasing}
                        playheadFrame={playheadFrame}
                        parentedChildCount={0}
                        onOpenComp={onOpenComp}
                      />
                    );
                  })}
                </div>
              );
            })}

            {/* Playhead */}
            <div
              className="absolute top-0 bottom-0 pointer-events-none z-40"
              style={{ left: playheadX, width: 1 }}
            >
              <div className="w-px h-full bg-[#f0a843] opacity-90" />
            </div>

            {/* Hover line */}
            {hoverFrame !== null && selectedTool !== "select" && (
              <div
                className="absolute top-0 bottom-0 pointer-events-none z-30"
                style={{ left: hoverFrame * pixelsPerFrame - scrollX, width: 1 }}
              >
                <div className="w-px h-full bg-white/15" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          clipId={contextMenu.clipId}
          isPrecomp={contextMenu.isPrecomp}
          onClose={() => setContextMenu(null)}
          onAction={onClipAction}
        />
      )}
    </div>
  );
}
