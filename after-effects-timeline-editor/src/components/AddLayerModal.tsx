import { useState, useEffect, useRef } from "react";

export interface NewLayerConfig {
  type: "video" | "audio" | "adjustment" | "solid" | "text" | "null";
  name: string;
  color: string;
  duration: number; // frames
  fps: number;
}

interface AddLayerModalProps {
  fps: number;
  totalDuration: number;
  onConfirm: (config: NewLayerConfig) => void;
  onClose: () => void;
}

const LAYER_TYPES = [
  { id: "video",      label: "Video",           icon: "🎬", desc: "Standard video/footage layer",     aeType: "AVLayer"        },
  { id: "audio",      label: "Audio",            icon: "🔊", desc: "Audio-only layer",                 aeType: "AVLayer"        },
  { id: "adjustment", label: "Adjustment",       icon: "🎛️",  desc: "Applies effects to layers below",  aeType: "AdjustmentLayer"},
  { id: "solid",      label: "Solid",            icon: "🟥", desc: "Colored solid / background layer", aeType: "AVLayer"        },
  { id: "text",       label: "Text",             icon: "T",  desc: "Text / title layer",               aeType: "TextLayer"      },
  { id: "null",       label: "Null Object",      icon: "⊕",  desc: "Invisible control layer",          aeType: "AVLayer"        },
] as const;

const PRESET_COLORS = [
  "#4C7BF4", "#E8624A", "#5DBD7E", "#C874D9",
  "#F0A843", "#4CC4D4", "#F06292", "#7986CB",
];

export default function AddLayerModal({ fps, totalDuration, onConfirm, onClose }: AddLayerModalProps) {
  const [layerType, setLayerType] = useState<NewLayerConfig["type"]>("video");
  const [name, setName] = useState("");
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [durationFrames, setDurationFrames] = useState(totalDuration);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
    // Auto-name based on type
    const t = LAYER_TYPES.find(l => l.id === layerType);
    setName(`New ${t?.label ?? "Layer"}`);
  }, [layerType]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Enter" && e.metaKey) handleConfirm();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [name, layerType, color, durationFrames]);

  const handleConfirm = () => {
    if (!name.trim()) return;
    onConfirm({ type: layerType, name: name.trim(), color, duration: durationFrames, fps });
  };

  const totalSecs = (durationFrames / fps).toFixed(2);
  const selectedType = LAYER_TYPES.find(l => l.id === layerType)!;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.75)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-[480px] rounded-xl border border-[#333] shadow-2xl overflow-hidden"
        style={{ background: "#1c1c1c" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2a2a2a]">
          <div className="flex items-center gap-2">
            <div
              className="w-6 h-6 rounded flex items-center justify-center text-sm"
              style={{ background: color + "33", border: `1px solid ${color}66` }}
            >
              {selectedType.icon}
            </div>
            <span className="text-[13px] font-semibold text-white">Add New Layer</span>
            <span className="text-[10px] text-[#555] font-mono ml-1">→ syncs to AE</span>
          </div>
          <button
            onClick={onClose}
            className="text-[#555] hover:text-white w-6 h-6 flex items-center justify-center rounded hover:bg-[#333] transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Layer type grid */}
        <div className="p-4 border-b border-[#252525]">
          <p className="text-[10px] uppercase tracking-wider text-[#555] mb-2 font-semibold">Layer Type</p>
          <div className="grid grid-cols-3 gap-2">
            {LAYER_TYPES.map((lt) => (
              <button
                key={lt.id}
                onClick={() => setLayerType(lt.id as NewLayerConfig["type"])}
                className={`flex flex-col items-start p-2.5 rounded-lg border text-left transition-all ${
                  layerType === lt.id
                    ? "border-[#4C7BF4] bg-[#1e2a3a]"
                    : "border-[#2a2a2a] bg-[#242424] hover:border-[#444] hover:bg-[#2a2a2a]"
                }`}
              >
                <span className="text-base mb-1">{lt.icon}</span>
                <span className={`text-[11px] font-semibold ${layerType === lt.id ? "text-[#4C7BF4]" : "text-[#ccc]"}`}>
                  {lt.label}
                </span>
                <span className="text-[9px] text-[#555] mt-0.5 leading-tight">{lt.desc}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Layer settings */}
        <div className="p-4 space-y-3 border-b border-[#252525]">
          {/* Name */}
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[#555] font-semibold block mb-1">Layer Name</label>
            <input
              ref={nameRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Layer name..."
              className="w-full bg-[#141414] border border-[#333] rounded px-3 py-1.5 text-[12px] text-white outline-none focus:border-[#4C7BF4] transition-colors"
            />
          </div>

          {/* Duration */}
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[#555] font-semibold block mb-1">
              Duration
            </label>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={1}
                max={totalDuration}
                value={durationFrames}
                onChange={(e) => setDurationFrames(Number(e.target.value))}
                className="flex-1 accent-[#4C7BF4]"
              />
              <span className="text-[11px] text-[#aaa] font-mono w-24 text-right shrink-0">
                {durationFrames}f / {totalSecs}s
              </span>
            </div>
          </div>

          {/* Color */}
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[#555] font-semibold block mb-1">Color Label</label>
            <div className="flex gap-2">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className="w-5 h-5 rounded-full transition-all"
                  style={{
                    background: c,
                    outline: color === c ? `2px solid ${c}` : "none",
                    outlineOffset: 2,
                    transform: color === c ? "scale(1.2)" : "scale(1)",
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* AE sync info */}
        <div className="px-4 py-2.5 bg-[#1a1f2a] border-b border-[#252525]">
          <div className="flex items-center gap-2 text-[10px] text-[#666]">
            <span className="text-[#4C7BF4]">●</span>
            <span>
              Will call <code className="text-[#4CC4D4] bg-[#111] px-1 rounded">app.project.activeItem.layers.add{selectedType.aeType}()</code> via ExtendScript
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between px-4 py-3">
          <span className="text-[10px] text-[#444] font-mono">⌘↵ to confirm · Esc to cancel</span>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded text-[12px] text-[#888] hover:text-white border border-[#333] hover:border-[#555] bg-transparent transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={!name.trim()}
              className="px-5 py-1.5 rounded text-[12px] font-semibold text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ background: name.trim() ? color : "#333" }}
            >
              Add Layer →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
