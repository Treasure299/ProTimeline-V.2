import { useRef, useCallback } from "react";

interface TimeRulerProps {
  fps: number;
  duration: number;
  pixelsPerFrame: number;
  scrollX: number;
  playheadFrame: number;
  inPoint: number | null;
  outPoint: number | null;
  containerWidth: number;
  onSeek: (frame: number) => void;
  onSetInPoint: (frame: number) => void;
  onSetOutPoint: (frame: number) => void;
}

export default function TimeRuler({
  fps,
  duration,
  pixelsPerFrame,
  scrollX,
  playheadFrame,
  inPoint,
  outPoint,
  containerWidth,
  onSeek,
}: TimeRulerProps) {
  const rulerRef = useRef<HTMLDivElement>(null);

  const getFrameFromX = useCallback(
    (clientX: number) => {
      const rect = rulerRef.current?.getBoundingClientRect();
      if (!rect) return 0;
      const x = clientX - rect.left + scrollX;
      return Math.max(0, Math.min(duration, Math.round(x / pixelsPerFrame)));
    },
    [scrollX, pixelsPerFrame, duration]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      const frame = getFrameFromX(e.clientX);
      onSeek(frame);

      const onMouseMove = (ev: MouseEvent) => {
        const f = getFrameFromX(ev.clientX);
        onSeek(f);
      };
      const onMouseUp = () => {
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      };
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    },
    [getFrameFromX, onSeek]
  );

  // Determine tick intervals based on zoom
  const getTickInterval = () => {
    const framesPerPixel = 1 / pixelsPerFrame;
    if (framesPerPixel < 0.2) return { major: fps, minor: fps / 4 };
    if (framesPerPixel < 0.5) return { major: fps * 2, minor: fps / 2 };
    if (framesPerPixel < 1) return { major: fps * 5, minor: fps };
    if (framesPerPixel < 2) return { major: fps * 10, minor: fps * 2 };
    return { major: fps * 30, minor: fps * 5 };
  };

  const { major, minor } = getTickInterval();
  const ticks: { frame: number; isMajor: boolean }[] = [];

  const startFrame = Math.floor(scrollX / pixelsPerFrame);
  const endFrame = Math.ceil((scrollX + containerWidth) / pixelsPerFrame);

  const minorInterval = Math.max(1, Math.round(minor));
  for (let f = Math.floor(startFrame / minorInterval) * minorInterval; f <= Math.min(duration, endFrame); f += minorInterval) {
    ticks.push({ frame: f, isMajor: f % Math.round(major) === 0 });
  }

  const frameToLabel = (frame: number) => {
    const s = Math.floor(frame / fps);
    const m = Math.floor(s / 60);
    const h = Math.floor(m / 60);
    const rem_s = s % 60;
    const rem_m = m % 60;
    if (h > 0) return `${h}:${String(rem_m).padStart(2, "0")}:${String(rem_s).padStart(2, "0")}`;
    if (rem_m > 0) return `${rem_m}:${String(rem_s).padStart(2, "0")}`;
    return `${rem_s}s`;
  };

  const playheadX = playheadFrame * pixelsPerFrame - scrollX;
  const inX = inPoint != null ? inPoint * pixelsPerFrame - scrollX : null;
  const outX = outPoint != null ? outPoint * pixelsPerFrame - scrollX : null;

  return (
    <div
      ref={rulerRef}
      className="relative h-6 bg-[#1a1a1a] border-b border-[#333] overflow-hidden cursor-pointer shrink-0"
      onMouseDown={handleMouseDown}
      style={{ userSelect: "none" }}
    >
      {/* In/Out region */}
      {inX != null && outX != null && (
        <div
          className="absolute top-0 bottom-0 bg-[#4C7BF4]/20 pointer-events-none"
          style={{ left: Math.max(0, inX), width: Math.max(0, outX - inX) }}
        />
      )}

      {/* Ticks */}
      {ticks.map(({ frame, isMajor }) => {
        const x = frame * pixelsPerFrame - scrollX;
        if (x < -10 || x > containerWidth + 10) return null;
        return (
          <div key={frame} className="absolute top-0 flex flex-col items-center pointer-events-none" style={{ left: x }}>
            <div
              className={`${isMajor ? "h-3 w-px bg-[#555]" : "h-1.5 w-px bg-[#333]"} mt-auto`}
              style={{ marginTop: isMajor ? 12 : 16 }}
            />
            {isMajor && (
              <span className="absolute top-0 left-1 text-[9px] text-[#666] whitespace-nowrap">
                {frameToLabel(frame)}
              </span>
            )}
          </div>
        );
      })}

      {/* In Point marker */}
      {inX != null && inX >= 0 && inX <= containerWidth && (
        <div className="absolute top-0 bottom-0 flex flex-col items-center pointer-events-none" style={{ left: inX }}>
          <div className="w-0 h-0 border-l-4 border-r-0 border-t-4 border-l-transparent border-t-[#4C7BF4]" />
          <div className="w-px flex-1 bg-[#4C7BF4]/50" />
        </div>
      )}

      {/* Out Point marker */}
      {outX != null && outX >= 0 && outX <= containerWidth && (
        <div className="absolute top-0 bottom-0 flex flex-col items-center pointer-events-none" style={{ left: outX }}>
          <div className="w-0 h-0 border-r-4 border-l-0 border-t-4 border-r-transparent border-t-[#E8624A]" />
          <div className="w-px flex-1 bg-[#E8624A]/50" />
        </div>
      )}

      {/* Playhead on ruler */}
      {playheadX >= 0 && playheadX <= containerWidth && (
        <div
          className="absolute top-0 bottom-0 flex flex-col items-center pointer-events-none"
          style={{ left: playheadX }}
        >
          <div className="w-3 h-3 relative">
            <div
              className="absolute"
              style={{
                width: 0,
                height: 0,
                borderLeft: "5px solid transparent",
                borderRight: "5px solid transparent",
                borderTop: "10px solid #f0a843",
                left: -5,
              }}
            />
          </div>
          <div className="w-px flex-1 bg-[#f0a843]" />
        </div>
      )}
    </div>
  );
}
