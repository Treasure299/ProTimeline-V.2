import { useState, useEffect, useCallback, useRef } from "react";
import type { TimelineState, ToolType, Track, Clip, EasingType, AEProject, CompNavEntry } from "./types/timeline";
import { createMockProject, generateColorFromIndex, generateAudioSamples } from "./utils/timeline";
import Toolbar from "./components/Toolbar";
import Timeline from "./components/Timeline";
import AEBridgePanel from "./components/AEBridgePanel";
import AddLayerModal from "./components/AddLayerModal";
import CompNavigator from "./components/CompNavigator";
import CompPanel from "./components/CompPanel";
import type { NewLayerConfig } from "./components/AddLayerModal";

const FPS = 30;
const BASE_ZOOM = 2.5;

// ─── AE Bridge logger ─────────────────────────────────────────────────────────
function useBridgeLogs() {
  const [logs, setLogs] = useState<string[]>([
    "[INFO]  AE Bridge Panel v3.0.0 — Comp Navigation enabled",
    "[INFO]  Detected host: Adobe After Effects (simulated)",
    "[INFO]  ExtendScript engine: v3.9.2 (mock)",
    "[SYNC]  Loaded project: 4 compositions found",
    "[SYNC]  Root comp: Main_Sequence (600f @ 30fps)",
    "[INFO]  Precomps: Title_Card_Precomp, Lower_Third_Precomp, End_Card_Precomp",
    "[OK]    Double-click any COMP clip to dive into its timeline",
  ]);
  const addLog = useCallback((msg: string) => {
    setLogs((prev) => [...prev.slice(-200), `[${new Date().toLocaleTimeString()}] ${msg}`]);
  }, []);
  const clearLogs = useCallback(() => setLogs([]), []);
  return { logs, addLog, clearLogs };
}

// ─── AE Realtime Sync ─────────────────────────────────────────────────────────
function useAESync(addLog: (msg: string) => void) {
  const [syncStatus, setSyncStatus] = useState<"synced" | "pending" | "error">("synced");
  const pendingRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pushToAE = useCallback((action: string, payload: Record<string, unknown>) => {
    if (pendingRef.current) clearTimeout(pendingRef.current);
    setSyncStatus("pending");
    pendingRef.current = setTimeout(() => {
      const script = buildExtendScript(action, payload);
      addLog(`[SEND]  evalScript → ${action}(${JSON.stringify(payload).slice(0, 72)}...)`);
      addLog(`[SCRIPT] ${script}`);
      setTimeout(() => {
        const ok = Math.random() > 0.05;
        if (ok) { setSyncStatus("synced"); addLog(`[SYNC]  ✓ AE OK — ${getAEResponseMsg(action)}`); }
        else {
          setSyncStatus("error");
          addLog(`[ERROR] AE bridge timeout — retrying...`);
          setTimeout(() => { setSyncStatus("synced"); addLog(`[SYNC]  ✓ Retry OK`); }, 1200);
        }
      }, 150 + Math.random() * 250);
    }, 80);
  }, [addLog]);

  return { syncStatus, pushToAE };
}

function buildExtendScript(action: string, p: Record<string, unknown>): string {
  const compScope = p.compId ? `app.project.item(${p.compId})` : `app.project.activeItem`;
  switch (action) {
    case "setLayerStartTime":  return `${compScope}.layer("${p.clipId}").startTime = ${p.newStart} / ${p.fps};`;
    case "trimLayer":          return `var l = ${compScope}.layer("${p.clipId}"); l.inPoint = ${p.newStart}/${p.fps}; l.outPoint = (${Number(p.newStart)+Number(p.newDuration)})/${p.fps};`;
    case "slipLayer":          return `${compScope}.layer("${p.clipId}").source.time = ${p.newInPoint} / 30;`;
    case "slideLayer":         return `${compScope}.layer("${p.clipId}").startTime = ${p.newStart} / 30;`;
    case "splitLayer":         return `${compScope}.layer("${p.clipId}").splitLayer(${p.atFrame} / ${p.fps});`;
    case "addLayer":           return `${compScope}.layers.addNull(${p.duration} / ${p.fps});`;
    case "deleteLayer":        return `${compScope}.layer("${p.clipId}").remove();`;
    case "setLayerVisibility": return `${compScope}.layer("${p.trackId}").enabled = !${compScope}.layer("${p.trackId}").enabled;`;
    case "setTrackMute":       return `${compScope}.layer("${p.trackId}").audioEnabled = false;`;
    case "moveKeyframe":       return `var prop = ${compScope}.layer("${p.clipId}").property("${p.propName}"); prop.setValueAtTime(${p.newFrame}/30, prop.valueAtTime(${p.oldFrame}/30,false));`;
    case "addKeyframe":        return `${compScope}.layer("${p.clipId}").property("${p.propName}").addKey(${p.frame}/30);`;
    case "deleteKeyframe":     return `${compScope}.layer("${p.clipId}").property("${p.propName}").removeKey(${p.kfId});`;
    case "setKeyframeEasing":  return `// Set easing on ${compScope}.layer("${p.clipId}").property("${p.propName}") → ${p.easing}`;
    case "setParent":          return `${compScope}.layer("${p.childId}").parent = ${compScope}.layer("${p.parentId}");`;
    case "openComp":           return `app.project.item(${p.aeIndex}).openInViewer();`;
    case "navigateBack":       return `// Navigate back to parent comp: ${p.parentCompName}`;
    case "syncFullTimeline":   return `// Full sync — ${p.trackCount} layers, ${p.clipCount} clips in comp ${p.compName}`;
    default:                   return `// ${action}(${JSON.stringify(p).slice(0, 60)})`;
  }
}

function getAEResponseMsg(action: string): string {
  const msgs: Record<string, string> = {
    setLayerStartTime: "layer startTime updated", trimLayer: "layer in/out points trimmed",
    slipLayer: "source time offset applied",      slideLayer: "layer slid",
    splitLayer: "layer split",                     addLayer: "new layer added to composition",
    deleteLayer: "layer removed",                  setLayerVisibility: "visibility toggled",
    setTrackMute: "audio toggled",                 moveKeyframe: "keyframe moved",
    addKeyframe: "keyframe added",                 deleteKeyframe: "keyframe deleted",
    setKeyframeEasing: "keyframe interpolation updated", openComp: "composition opened in viewer",
    navigateBack: "navigated to parent comp",      syncFullTimeline: "full composition state pushed",
  };
  return msgs[action] ?? "operation applied";
}

function updateClipInTracks(tracks: Track[], clipId: string, updater: (c: Clip) => Clip): Track[] {
  return tracks.map(t => ({ ...t, clips: t.clips.map(c => c.id === clipId ? updater(c) : c) }));
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const { logs, addLog, clearLogs } = useBridgeLogs();
  const { syncStatus, pushToAE } = useAESync(addLog);

  // ── Project & Comp navigation ─────────────────────────────────────────────
  const [project, setProject] = useState<AEProject>(() => createMockProject());

  // Navigation stack: [{compId, compName, parentPlayheadFrame}, ...]
  const [navStack, setNavStack] = useState<CompNavEntry[]>(() => {
    const rootId = createMockProject().rootCompId;
    const rootComp = createMockProject().compositions[rootId];
    return [{ compId: rootId, compName: rootComp.name, parentPlayheadFrame: 0 }];
  });

  const [showCompPanel, setShowCompPanel] = useState(false);
  const [showAddLayerModal, setShowAddLayerModal] = useState(false);
  const [compDiveAnim, setCompDiveAnim] = useState(false); // flash animation on dive

  const activeCompId = navStack[navStack.length - 1].compId;
  const activeComp = project.compositions[activeCompId];

  // Current timeline state from the active comp
  const state = activeComp.timelineState;

  // Helper to update the active comp's timeline state
  const setTimelineState = useCallback((updater: (prev: TimelineState) => TimelineState) => {
    setProject(prev => ({
      ...prev,
      compositions: {
        ...prev.compositions,
        [activeCompId]: {
          ...prev.compositions[activeCompId],
          timelineState: updater(prev.compositions[activeCompId].timelineState),
        },
      },
    }));
  }, [activeCompId]);

  const playIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const trackColorIdx = useRef(8);

  // ── Playback ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (state.playhead.isPlaying) {
      playIntervalRef.current = setInterval(() => {
        setTimelineState(prev => {
          const nextFrame = prev.playhead.frame + 1;
          if (nextFrame >= prev.duration) return { ...prev, playhead: { frame: 0, isPlaying: false } };
          return { ...prev, playhead: { ...prev.playhead, frame: nextFrame } };
        });
      }, 1000 / FPS);
    } else {
      if (playIntervalRef.current) clearInterval(playIntervalRef.current);
    }
    return () => { if (playIntervalRef.current) clearInterval(playIntervalRef.current); };
  }, [state.playhead.isPlaying, setTimelineState]);

  // ── Keyboard shortcuts ───────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      switch (e.key) {
        case " ": e.preventDefault(); setTimelineState(p => ({ ...p, playhead: { ...p.playhead, isPlaying: !p.playhead.isPlaying } })); break;
        case "ArrowLeft":  setTimelineState(p => ({ ...p, playhead: { ...p.playhead, frame: Math.max(0, p.playhead.frame - 1) } })); break;
        case "ArrowRight": setTimelineState(p => ({ ...p, playhead: { ...p.playhead, frame: Math.min(p.duration - 1, p.playhead.frame + 1) } })); break;
        case "v": case "V": setTimelineState(p => ({ ...p, selectedTool: "select" })); break;
        case "c": case "C": if (!e.metaKey && !e.ctrlKey) setTimelineState(p => ({ ...p, selectedTool: "razor" })); break;
        case "b": case "B": setTimelineState(p => ({ ...p, selectedTool: "ripple" })); break;
        case "n": case "N": setTimelineState(p => ({ ...p, selectedTool: "roll" })); break;
        case "y": case "Y": setTimelineState(p => ({ ...p, selectedTool: "slip" })); break;
        case "u": case "U": setTimelineState(p => ({ ...p, selectedTool: "slide" })); break;
        case "h": case "H": setTimelineState(p => ({ ...p, selectedTool: "hand" })); break;
        case "z": case "Z": if (!e.metaKey && !e.ctrlKey) setTimelineState(p => ({ ...p, selectedTool: "zoom" })); break;
        case "Escape":
          // Escape = go back up one comp level
          if (navStack.length > 1) handleNavigateTo(navStack.length - 2);
          break;
        case "=": case "+":
          if (e.metaKey || e.ctrlKey) { e.preventDefault(); setTimelineState(p => ({ ...p, zoom: Math.min(16, p.zoom * 1.25) })); } break;
        case "-":
          if (e.metaKey || e.ctrlKey) { e.preventDefault(); setTimelineState(p => ({ ...p, zoom: Math.max(0.2, p.zoom * 0.8) })); } break;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navStack, setTimelineState]);

  // ── Comp Navigation ───────────────────────────────────────────────────────────
  const handleOpenComp = useCallback((compId: string, clipName: string) => {
    const comp = project.compositions[compId];
    if (!comp) {
      addLog(`[ERROR] Comp '${compId}' not found in project`);
      return;
    }
    // Trigger dive animation
    setCompDiveAnim(true);
    setTimeout(() => setCompDiveAnim(false), 400);

    // Push to nav stack
    setNavStack(prev => [
      ...prev,
      { compId: comp.id, compName: comp.name, parentPlayheadFrame: state.playhead.frame },
    ]);

    addLog(`[COMP]  ↓ Diving into precomp: "${comp.name}" (${comp.duration}f @ ${comp.fps}fps)`);
    addLog(`[COMP]  Clip "${clipName}" → linked comp ID: ${compId}`);
    pushToAE("openComp", { compId, clipName, aeIndex: comp.aeProjectItemIndex ?? 0 });
  }, [project, state.playhead.frame, addLog, pushToAE]);

  const handleNavigateTo = useCallback((index: number) => {
    if (index >= navStack.length - 1) return; // already there
    const targetEntry = navStack[index];
    setNavStack(prev => prev.slice(0, index + 1));
    addLog(`[COMP]  ↑ Navigated back to: "${targetEntry.compName}"`);
    pushToAE("navigateBack", { parentCompName: targetEntry.compName, parentCompId: targetEntry.compId });
  }, [navStack, addLog, pushToAE]);

  // ── Timeline Actions ──────────────────────────────────────────────────────────
  const handleSeek = useCallback((frame: number) => {
    setTimelineState(p => ({ ...p, playhead: { ...p.playhead, frame } }));
    addLog(`[INFO]  Seek → frame ${frame} (${(frame / FPS).toFixed(2)}s) in "${activeComp.name}"`);
  }, [setTimelineState, addLog, activeComp.name]);

  const handleSelectClip = useCallback((clipId: string, multi: boolean) => {
    setTimelineState(p => {
      if (!clipId) return { ...p, selectedClipIds: [] };
      if (multi) {
        const already = p.selectedClipIds.includes(clipId);
        return { ...p, selectedClipIds: already ? p.selectedClipIds.filter(id => id !== clipId) : [...p.selectedClipIds, clipId] };
      }
      return { ...p, selectedClipIds: [clipId] };
    });
  }, [setTimelineState]);

  const handleMoveClip = useCallback((clipId: string, newStart: number) => {
    setTimelineState(p => ({ ...p, tracks: updateClipInTracks(p.tracks, clipId, c => ({ ...c, start: Math.max(0, newStart) })) }));
    pushToAE("setLayerStartTime", { compId: activeComp.aeProjectItemIndex, clipId, newStart, fps: FPS });
  }, [setTimelineState, pushToAE, activeComp]);

  const handleTrimClipAbsolute = useCallback((clipId: string, edge: "left" | "right", newStart: number, newDuration: number) => {
    setTimelineState(p => ({
      ...p,
      tracks: updateClipInTracks(p.tracks, clipId, c => {
        if (edge === "left") {
          const startDelta = newStart - c.start;
          return { ...c, start: newStart, duration: newDuration, inPoint: Math.max(0, c.inPoint + startDelta) };
        }
        return { ...c, duration: newDuration, outPoint: c.inPoint + newDuration };
      }),
    }));
    pushToAE("trimLayer", { compId: activeComp.aeProjectItemIndex, clipId, edge, newStart, newDuration, fps: FPS });
  }, [setTimelineState, pushToAE, activeComp]);

  const handleSlipClip = useCallback((clipId: string, newInPoint: number) => {
    setTimelineState(p => ({
      ...p,
      tracks: updateClipInTracks(p.tracks, clipId, c => ({ ...c, inPoint: newInPoint, outPoint: newInPoint + c.duration })),
    }));
    pushToAE("slipLayer", { compId: activeComp.aeProjectItemIndex, clipId, newInPoint });
  }, [setTimelineState, pushToAE, activeComp]);

  const handleSlideClip = useCallback((
    clipId: string, newStart: number,
    prevClipId: string | null, prevNewDuration: number | null,
    nextClipId: string | null, nextNewStart: number | null,
  ) => {
    setTimelineState(p => ({
      ...p,
      tracks: p.tracks.map(t => ({
        ...t,
        clips: t.clips.map(c => {
          if (c.id === clipId) return { ...c, start: newStart };
          if (prevClipId && c.id === prevClipId && prevNewDuration !== null) return { ...c, duration: Math.max(1, prevNewDuration) };
          if (nextClipId && c.id === nextClipId && nextNewStart !== null) {
            const newDur = Math.max(1, c.start + c.duration - nextNewStart);
            return { ...c, start: nextNewStart, duration: newDur };
          }
          return c;
        }),
      })),
    }));
    pushToAE("slideLayer", { compId: activeComp.aeProjectItemIndex, clipId, newStart });
  }, [setTimelineState, pushToAE, activeComp]);

  const handleRollClip = useCallback((
    clipId: string, newDuration: number,
    neighborId: string | null, neighborNewStart: number, neighborNewDuration: number,
  ) => {
    setTimelineState(p => ({
      ...p,
      tracks: p.tracks.map(t => ({
        ...t,
        clips: t.clips.map(c => {
          if (c.id === clipId) return { ...c, duration: newDuration };
          if (neighborId && c.id === neighborId) return { ...c, start: neighborNewStart, duration: neighborNewDuration };
          return c;
        }),
      })),
    }));
    pushToAE("rollEditPoint", { compId: activeComp.aeProjectItemIndex, clipId, newDuration, neighborId });
  }, [setTimelineState, pushToAE, activeComp]);

  const handleRazorClip = useCallback((clipId: string, frame: number) => {
    setTimelineState(p => ({
      ...p,
      tracks: p.tracks.map(t => ({
        ...t,
        clips: t.clips.flatMap(c => {
          if (c.id !== clipId) return [c];
          if (frame <= c.start || frame >= c.start + c.duration) return [c];
          const splitPoint = frame - c.start;
          const left  = { ...c, duration: splitPoint };
          const right = { ...c, id: `${c.id}_split_${frame}`, start: frame, duration: c.duration - splitPoint, inPoint: c.inPoint + splitPoint };
          return [left, right];
        }),
      })),
    }));
    addLog(`[INFO]  ✂ Razor cut at frame ${frame} in "${activeComp.name}"`);
    pushToAE("splitLayer", { compId: activeComp.aeProjectItemIndex, clipId, atFrame: frame, fps: FPS });
  }, [setTimelineState, addLog, pushToAE, activeComp]);

  const handleClipAction = useCallback((action: string, clipId: string) => {
    switch (action) {
      case "delete":
      case "rippleDelete":
        setTimelineState(p => ({
          ...p,
          tracks: p.tracks.map(t => ({ ...t, clips: t.clips.filter(c => c.id !== clipId) })),
          selectedClipIds: p.selectedClipIds.filter(id => id !== clipId),
        }));
        addLog(`[INFO]  🗑 Deleted clip '${clipId}' from "${activeComp.name}"`);
        pushToAE("deleteLayer", { compId: activeComp.aeProjectItemIndex, clipId });
        break;
      case "disable":
        setTimelineState(p => ({ ...p, tracks: updateClipInTracks(p.tracks, clipId, c => ({ ...c, disabled: !c.disabled })) }));
        pushToAE("toggleLayerEnabled", { compId: activeComp.aeProjectItemIndex, clipId });
        break;
      case "openComp":
        // Called from context menu on a precomp clip
        setTimelineState(p => {
          const clip = p.tracks.flatMap(t => t.clips).find(c => c.id === clipId);
          if (clip?.linkedCompId) handleOpenComp(clip.linkedCompId, clip.name);
          return p;
        });
        break;
      default:
        addLog(`[INFO]  Action '${action}' on clip '${clipId}'`);
    }
  }, [setTimelineState, addLog, pushToAE, activeComp, handleOpenComp]);

  const handleToggleMute     = useCallback((id: string) => { setTimelineState(p => ({ ...p, tracks: p.tracks.map(t => t.id === id ? { ...t, muted: !t.muted } : t) })); pushToAE("setTrackMute", { compId: activeComp.aeProjectItemIndex, trackId: id }); addLog(`[SYNC]  Mute toggled — ${id}`); }, [setTimelineState, addLog, pushToAE, activeComp]);
  const handleToggleSolo     = useCallback((id: string) => { setTimelineState(p => ({ ...p, tracks: p.tracks.map(t => t.id === id ? { ...t, solo: !t.solo } : t) })); pushToAE("setTrackSolo", { compId: activeComp.aeProjectItemIndex, trackId: id }); }, [setTimelineState, pushToAE, activeComp]);
  const handleToggleLock     = useCallback((id: string) => { setTimelineState(p => ({ ...p, tracks: p.tracks.map(t => t.id === id ? { ...t, locked: !t.locked } : t) })); addLog(`[INFO]  Lock toggled — ${id}`); }, [setTimelineState, addLog]);
  const handleToggleVisible  = useCallback((id: string) => { setTimelineState(p => ({ ...p, tracks: p.tracks.map(t => t.id === id ? { ...t, visible: !t.visible } : t) })); pushToAE("setLayerVisibility", { compId: activeComp.aeProjectItemIndex, trackId: id }); }, [setTimelineState, pushToAE, activeComp]);
  const handleToggleCollapse = useCallback((id: string) => { setTimelineState(p => ({ ...p, tracks: p.tracks.map(t => t.id === id ? { ...t, collapsed: !t.collapsed } : t) })); }, [setTimelineState]);

  // ── Keyframe actions ─────────────────────────────────────────────────────────
  const handleToggleProperties = useCallback((clipId: string) => {
    setTimelineState(p => ({ ...p, tracks: updateClipInTracks(p.tracks, clipId, c => ({ ...c, propertiesExpanded: !c.propertiesExpanded })) }));
    addLog(`[INFO]  ▼ Toggled keyframe rows for clip '${clipId}'`);
  }, [setTimelineState, addLog]);

  const handleMoveKeyframe = useCallback((clipId: string, propName: string, kfId: string, newFrame: number) => {
    setTimelineState(p => ({
      ...p,
      tracks: updateClipInTracks(p.tracks, clipId, c => ({
        ...c,
        properties: c.properties.map(prop =>
          prop.name === propName
            ? { ...prop, keyframes: prop.keyframes.map(kf => kf.id === kfId ? { ...kf, frame: newFrame } : kf) }
            : prop
        ),
      })),
    }));
    pushToAE("moveKeyframe", { compId: activeComp.aeProjectItemIndex, clipId, propName, kfId, newFrame });
    addLog(`[KF]   ◆ Moved keyframe '${propName}' → frame ${newFrame}`);
  }, [setTimelineState, pushToAE, addLog, activeComp]);

  const handleSelectKeyframe = useCallback((clipId: string, propName: string, kfId: string, multi: boolean) => {
    setTimelineState(p => ({
      ...p,
      tracks: updateClipInTracks(p.tracks, clipId, c => ({
        ...c,
        properties: c.properties.map(prop =>
          prop.name === propName
            ? { ...prop, keyframes: prop.keyframes.map(kf => kf.id === kfId ? { ...kf, selected: !kf.selected } : multi ? kf : { ...kf, selected: false }) }
            : multi ? prop : { ...prop, keyframes: prop.keyframes.map(kf => ({ ...kf, selected: false })) }
        ),
      })),
    }));
  }, [setTimelineState]);

  const handleAddKeyframe = useCallback((clipId: string, propName: string, frame: number) => {
    setTimelineState(p => ({
      ...p,
      tracks: updateClipInTracks(p.tracks, clipId, c => ({
        ...c,
        properties: c.properties.map(prop =>
          prop.name === propName
            ? { ...prop, keyframes: [...prop.keyframes, { id: `kf_new_${Date.now()}`, frame, value: 0, easing: "linear" as const, selected: true }].sort((a, b) => a.frame - b.frame) }
            : prop
        ),
      })),
    }));
    pushToAE("addKeyframe", { compId: activeComp.aeProjectItemIndex, clipId, propName, frame });
    addLog(`[KF]   ◆ Added keyframe '${propName}' @ frame ${frame}`);
  }, [setTimelineState, pushToAE, addLog, activeComp]);

  const handleDeleteKeyframe = useCallback((clipId: string, propName: string, kfId: string) => {
    setTimelineState(p => ({
      ...p,
      tracks: updateClipInTracks(p.tracks, clipId, c => ({
        ...c,
        properties: c.properties.map(prop =>
          prop.name === propName ? { ...prop, keyframes: prop.keyframes.filter(kf => kf.id !== kfId) } : prop
        ),
      })),
    }));
    pushToAE("deleteKeyframe", { compId: activeComp.aeProjectItemIndex, clipId, propName, kfId });
    addLog(`[KF]   ✕ Deleted keyframe '${propName}' id=${kfId}`);
  }, [setTimelineState, pushToAE, addLog, activeComp]);

  const handleChangeKeyframeEasing = useCallback((clipId: string, propName: string, kfId: string, easing: EasingType) => {
    setTimelineState(p => ({
      ...p,
      tracks: updateClipInTracks(p.tracks, clipId, c => ({
        ...c,
        properties: c.properties.map(prop =>
          prop.name === propName ? { ...prop, keyframes: prop.keyframes.map(kf => kf.id === kfId ? { ...kf, easing } : kf) } : prop
        ),
      })),
    }));
    pushToAE("setKeyframeEasing", { compId: activeComp.aeProjectItemIndex, clipId, propName, kfId, easing });
    addLog(`[KF]   ⟳ Easing '${propName}' → ${easing}`);
  }, [setTimelineState, pushToAE, addLog, activeComp]);

  // ── Add layer ────────────────────────────────────────────────────────────────
  const handleAddTrack = useCallback((_type: "video" | "audio") => { setShowAddLayerModal(true); }, []);

  const handleAddLayerConfirm = useCallback((config: NewLayerConfig) => {
    const idx = trackColorIdx.current++;
    const color = config.color ?? generateColorFromIndex(idx);
    const trackType: "video" | "audio" = config.type === "audio" ? "audio" : "video";
    const newTrackId = `${trackType[0]}${Date.now()}`;
    const newClipId  = `${newTrackId}_clip1`;

    const newClip: Clip = {
      id: newClipId, trackId: newTrackId, name: config.name,
      start: 0, duration: config.duration, inPoint: 0, outPoint: config.duration,
      sourceStart: 0, sourceDuration: config.duration + 200, color,
      layerType: config.type as Clip["layerType"], thumbnails: [],
      audioSamples: trackType === "audio" ? generateAudioSamples(120) : [],
      hasVideo: trackType === "video", hasAudio: trackType === "audio",
      disabled: false, locked: false, properties: [], propertiesExpanded: false,
    };

    const newTrack: Track = {
      id: newTrackId, name: config.name, type: trackType,
      layerType: config.type as Track["layerType"],
      height: config.type === "null" ? 44 : config.type === "adjustment" ? 44 : trackType === "video" ? 72 : 56,
      muted: false, solo: false, locked: false, visible: true, collapsed: false,
      clips: [newClip],
    };

    setTimelineState(p => ({
      ...p,
      tracks: trackType === "video"
        ? [newTrack, ...p.tracks]
        : [...p.tracks.filter(t => t.type === "video"), newTrack, ...p.tracks.filter(t => t.type === "audio")],
    }));

    addLog(`[INFO]  ✚ Added '${config.type}' layer: '${config.name}' (${config.duration}f) → "${activeComp.name}"`);
    pushToAE("addLayer", { compId: activeComp.aeProjectItemIndex, type: config.type, name: config.name, duration: config.duration, fps: FPS });
    setShowAddLayerModal(false);
  }, [setTimelineState, addLog, pushToAE, activeComp]);

  const handleSyncToAE = useCallback(() => {
    addLog(`[SYNC]  Manual push → syncing "${activeComp.name}"...`);
    pushToAE("syncFullTimeline", {
      compName: activeComp.name,
      compId: activeComp.aeProjectItemIndex,
      trackCount: state.tracks.length,
      clipCount: state.tracks.reduce((n, t) => n + t.clips.length, 0),
      duration: state.duration, fps: state.fps,
    });
  }, [state, addLog, pushToAE, activeComp]);

  const handleZoomChange = useCallback((z: number) => setTimelineState(p => ({ ...p, zoom: Math.min(16, Math.max(0.2, z)) })), [setTimelineState]);
  const handleZoomIn  = useCallback(() => setTimelineState(p => ({ ...p, zoom: Math.min(16, p.zoom * 1.3) })), [setTimelineState]);
  const handleZoomOut = useCallback(() => setTimelineState(p => ({ ...p, zoom: Math.max(0.2, p.zoom * 0.77) })), [setTimelineState]);
  const handleZoomFit = useCallback(() => setTimelineState(p => ({ ...p, zoom: BASE_ZOOM, scrollX: 0 })), [setTimelineState]);

  const isInsidePrecomp = navStack.length > 1;
  const parentComp = isInsidePrecomp ? project.compositions[navStack[navStack.length - 2].compId] : null;

  return (
    <div className="flex flex-col w-screen h-screen bg-[#141414] text-white overflow-hidden">

      {/* ── Header ── */}
      <div className="flex items-center px-3 py-1.5 bg-[#0f0f0f] border-b border-[#2a2a2a] shrink-0 gap-2 flex-wrap">
        {/* Logo */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="w-5 h-5 rounded bg-gradient-to-br from-[#4C7BF4] to-[#8B5CF6] flex items-center justify-center flex-shrink-0">
            <svg viewBox="0 0 12 12" fill="white" className="w-3 h-3">
              <rect x="1" y="2" width="10" height="8" rx="1" />
              <path d="M1 5h10" stroke="white" strokeWidth="0.8" fill="none" />
              <rect x="2" y="6.5" width="3" height="2" rx="0.3" fill="#4C7BF4" />
              <rect x="6.5" y="6.5" width="3" height="2" rx="0.3" fill="#E8624A" />
            </svg>
          </div>
          <span className="text-[13px] font-semibold text-white">ProTimeline</span>
          <span className="text-[10px] text-[#555] font-mono">for Adobe After Effects</span>
          <span className="px-1.5 py-0.5 bg-[#a78bfa22] border border-[#a78bfa55] rounded text-[8px] text-[#a78bfa] font-bold uppercase tracking-wider">
            Phase 3
          </span>
        </div>

        {/* Sync status */}
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded border border-[#2a2a2a] bg-[#181818]">
          <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
            syncStatus === "synced" ? "bg-green-400" :
            syncStatus === "pending" ? "bg-yellow-400 animate-pulse" : "bg-red-400 animate-pulse"
          }`} />
          <span className={`text-[10px] font-mono ${
            syncStatus === "synced" ? "text-green-400" :
            syncStatus === "pending" ? "text-yellow-400" : "text-red-400"
          }`}>
            {syncStatus === "synced" ? "AE Synced" : syncStatus === "pending" ? "Syncing…" : "Sync Error"}
          </span>
        </div>

        {/* Active comp indicator */}
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded border border-[#2a2a2a] bg-[#181818] flex-shrink-0">
          <svg viewBox="0 0 10 10" fill="none" className="w-2.5 h-2.5 flex-shrink-0">
            <rect x="0.5" y="0.5" width="9" height="9" rx="1.5" stroke={isInsidePrecomp ? "#a78bfa" : "#4C7BF4"} strokeWidth="0.8" fill="none" />
            <rect x="2" y="2" width="6" height="6" rx="1" fill={isInsidePrecomp ? "#a78bfa22" : "#4C7BF422"} stroke={isInsidePrecomp ? "#a78bfa66" : "#4C7BF466"} strokeWidth="0.6" />
          </svg>
          <span className="text-[10px] font-mono" style={{ color: isInsidePrecomp ? "#a78bfa" : "#4C7BF4" }}>
            {activeComp.name}
          </span>
          <span className="text-[9px] text-[#444] font-mono">
            {activeComp.width}×{activeComp.height} · {activeComp.fps}fps · {(activeComp.duration / activeComp.fps).toFixed(1)}s
          </span>
        </div>

        {/* Back button when inside precomp */}
        {isInsidePrecomp && (
          <button
            onClick={() => handleNavigateTo(navStack.length - 2)}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-[#a78bfa22] hover:bg-[#a78bfa33] border border-[#a78bfa44] text-[#a78bfa] text-[10px] font-semibold rounded transition-colors flex-shrink-0"
            title="Go back to parent comp (Esc)"
          >
            <svg viewBox="0 0 10 10" fill="none" className="w-2.5 h-2.5">
              <path d="M7 2L3 5L7 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            ↑ {parentComp?.name ?? "Parent"}
            <span className="text-[8px] text-[#a78bfa66] font-mono">Esc</span>
          </button>
        )}

        <div className="ml-auto flex items-center gap-2">
          {/* Feature pills */}
          <div className="hidden lg:flex items-center gap-1">
            {["Null Objects", "Keyframes", "Parenting", "Precomps"].map(f => (
              <span key={f} className="px-1.5 py-0.5 bg-[#1a1a2a] border border-[#3a3a5a] rounded text-[8px] text-[#7986CB] font-mono">
                {f}
              </span>
            ))}
          </div>

          {/* Project Comp Panel toggle */}
          <button
            onClick={() => setShowCompPanel(p => !p)}
            className={`flex items-center gap-1.5 px-2.5 py-1 border rounded text-[10px] font-semibold transition-colors flex-shrink-0 ${
              showCompPanel
                ? "bg-[#a78bfa33] border-[#a78bfa55] text-[#a78bfa]"
                : "bg-[#181818] border-[#2a2a2a] text-[#888] hover:text-[#a78bfa] hover:border-[#a78bfa44]"
            }`}
            title="Toggle Project Comp Panel"
          >
            <svg viewBox="0 0 10 10" fill="none" className="w-2.5 h-2.5">
              <rect x="0.5" y="0.5" width="9" height="9" rx="1" stroke="currentColor" strokeWidth="0.8" fill="none" />
              <rect x="2" y="2" width="6" height="6" rx="0.8" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="0.6" />
              <line x1="3" y1="4" x2="7" y2="4" stroke="currentColor" strokeWidth="0.7" />
              <line x1="3" y1="6" x2="6" y2="6" stroke="currentColor" strokeWidth="0.7" />
            </svg>
            Project
          </button>

          <button
            onClick={() => setShowAddLayerModal(true)}
            className="flex items-center gap-1 px-2.5 py-1 bg-[#4C7BF4] hover:bg-[#6390f5] text-white text-[11px] font-semibold rounded transition-colors flex-shrink-0"
          >
            <svg viewBox="0 0 10 10" fill="white" className="w-2.5 h-2.5">
              <path d="M5 1v8M1 5h8" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            Add Layer
          </button>
        </div>
      </div>

      {/* ── Comp Navigator Breadcrumb ── */}
      <CompNavigator
        navStack={navStack}
        activeCompId={activeCompId}
        activeCompName={activeComp.name}
        fps={activeComp.fps}
        onNavigateTo={handleNavigateTo}
      />

      {/* ── Main content ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── Project Comp Panel (sidebar) ── */}
        {showCompPanel && (
          <div
            className="w-52 shrink-0 border-r border-[#2a2a2a] overflow-hidden flex flex-col"
            style={{ background: "#0d0d10" }}
          >
            <CompPanel
              compositions={project.compositions}
              rootCompId={project.rootCompId}
              activeCompId={activeCompId}
              onOpenComp={handleOpenComp}
              onClose={() => setShowCompPanel(false)}
            />
          </div>
        )}

        {/* ── Timeline + Toolbar column ── */}
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Dive animation overlay */}
          {compDiveAnim && (
            <div className="absolute inset-0 z-50 pointer-events-none flex items-center justify-center"
              style={{ background: "radial-gradient(ellipse at center, #a78bfa22 0%, transparent 70%)", animation: "fadeOut 0.4s ease-out forwards" }}
            >
              <div className="text-[#a78bfa] text-sm font-mono font-bold opacity-80 animate-pulse">
                ↓ Entering precomp…
              </div>
            </div>
          )}

          {/* Precomp context banner */}
          {isInsidePrecomp && (
            <div
              className="flex items-center gap-2 px-3 py-1 shrink-0"
              style={{ background: "linear-gradient(90deg, #a78bfa12, transparent)", borderBottom: "1px solid #a78bfa22" }}
            >
              <div className="w-1.5 h-1.5 rounded-full bg-[#a78bfa] animate-pulse" />
              <span className="text-[9px] font-mono text-[#a78bfa88]">
                Editing inside precomp —{" "}
                <strong className="text-[#a78bfa]">{activeComp.name}</strong>
                {" "}· Changes sync to AE in realtime ·{" "}
              </span>
              <span className="text-[9px] font-mono text-[#a78bfa44]">
                {activeComp.width}×{activeComp.height} @ {activeComp.fps}fps
              </span>
            </div>
          )}

          {/* ── Toolbar ── */}
          <Toolbar
            selectedTool={state.selectedTool}
            onSelectTool={(tool: ToolType) => setTimelineState(p => ({ ...p, selectedTool: tool }))}
            fps={state.fps}
            currentFrame={state.playhead.frame}
            isPlaying={state.playhead.isPlaying}
            onPlay={()       => setTimelineState(p => ({ ...p, playhead: { ...p.playhead, isPlaying: true } }))}
            onPause={()      => setTimelineState(p => ({ ...p, playhead: { ...p.playhead, isPlaying: false } }))}
            onStop={()       => setTimelineState(p => ({ ...p, playhead: { frame: 0, isPlaying: false } }))}
            onStepBack={()   => setTimelineState(p => ({ ...p, playhead: { ...p.playhead, frame: Math.max(0, p.playhead.frame - 1) } }))}
            onStepForward={() => setTimelineState(p => ({ ...p, playhead: { ...p.playhead, frame: Math.min(p.duration - 1, p.playhead.frame + 1) } }))}
            zoom={state.zoom / BASE_ZOOM}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            onZoomFit={handleZoomFit}
            onSyncToAE={handleSyncToAE}
            syncStatus={syncStatus}
          />

          {/* ── Timeline ── */}
          <Timeline
            tracks={state.tracks}
            playheadFrame={state.playhead.frame}
            duration={state.duration}
            fps={state.fps}
            zoom={state.zoom}
            scrollX={state.scrollX}
            scrollY={state.scrollY}
            selectedClipIds={state.selectedClipIds}
            selectedTool={state.selectedTool}
            inPoint={state.inPoint}
            outPoint={state.outPoint}
            onSeek={handleSeek}
            onScrollX={x => setTimelineState(p => ({ ...p, scrollX: x }))}
            onScrollY={y => setTimelineState(p => ({ ...p, scrollY: y }))}
            onSelectClip={handleSelectClip}
            onMoveClip={handleMoveClip}
            onTrimClipAbsolute={handleTrimClipAbsolute}
            onSlipClip={handleSlipClip}
            onSlideClip={handleSlideClip}
            onRollClip={handleRollClip}
            onRazorClip={handleRazorClip}
            onClipAction={handleClipAction}
            onToggleMute={handleToggleMute}
            onToggleSolo={handleToggleSolo}
            onToggleLock={handleToggleLock}
            onToggleVisible={handleToggleVisible}
            onToggleCollapse={handleToggleCollapse}
            onAddTrack={handleAddTrack}
            onZoomChange={handleZoomChange}
            onToggleProperties={handleToggleProperties}
            onMoveKeyframe={handleMoveKeyframe}
            onSelectKeyframe={handleSelectKeyframe}
            onAddKeyframe={handleAddKeyframe}
            onDeleteKeyframe={handleDeleteKeyframe}
            onChangeKeyframeEasing={handleChangeKeyframeEasing}
            onOpenComp={handleOpenComp}
          />

          {/* ── AE Bridge Console ── */}
          <AEBridgePanel logs={logs} onClear={clearLogs} />
        </div>
      </div>

      {/* ── Add Layer Modal ── */}
      {showAddLayerModal && (
        <AddLayerModal
          fps={FPS}
          totalDuration={activeComp.duration}
          onConfirm={handleAddLayerConfirm}
          onClose={() => setShowAddLayerModal(false)}
        />
      )}
    </div>
  );
}
