export type ToolType =
  | "select"
  | "razor"
  | "ripple"
  | "roll"
  | "slip"
  | "slide"
  | "hand"
  | "zoom";

export type LayerType =
  | "video"
  | "audio"
  | "null"
  | "solid"
  | "text"
  | "adjustment"
  | "shape"
  | "precomp";   // ← NEW: pre-composition clip type

export type EasingType = "linear" | "bezier" | "hold" | "ease-in" | "ease-out";

export type PropertyName =
  | "Position"
  | "Scale"
  | "Rotation"
  | "Opacity"
  | "AnchorPoint"
  | "Effects"
  | "Custom";

export interface Keyframe {
  id: string;
  frame: number;            // frame in composition time
  value: number | number[]; // property value at this keyframe
  easing: EasingType;
  selected: boolean;
}

export interface KeyframeProperty {
  name: PropertyName | string;
  color: string;
  keyframes: Keyframe[];
  expanded: boolean;
}

export interface Thumbnail {
  time: number;
  dataUrl: string;
}

export interface AudioSample {
  value: number; // 0-1
}

export interface Clip {
  id: string;
  trackId: string;
  name: string;
  start: number;            // in frames (position on parent timeline)
  duration: number;         // in frames
  inPoint: number;          // source in point
  outPoint: number;         // source out point
  sourceStart: number;
  sourceDuration: number;
  color: string;
  layerType: LayerType;
  thumbnails: Thumbnail[];
  audioSamples: AudioSample[];
  hasVideo: boolean;
  hasAudio: boolean;
  disabled: boolean;
  locked: boolean;
  aeLayerIndex?: number;
  parentId?: string;
  label?: string;
  properties: KeyframeProperty[];
  propertiesExpanded: boolean;
  // ── Precomp-specific ─────────────────────────────────────────────────────
  linkedCompId?: string;    // if this clip IS a precomp, references Composition.id
}

export interface Track {
  id: string;
  name: string;
  type: "video" | "audio";
  layerType: LayerType;
  height: number;
  muted: boolean;
  solo: boolean;
  locked: boolean;
  visible: boolean;
  clips: Clip[];
  collapsed: boolean;
}

export interface PlayheadState {
  frame: number;
  isPlaying: boolean;
}

export interface TimelineState {
  tracks: Track[];
  playhead: PlayheadState;
  duration: number;
  fps: number;
  zoom: number;
  scrollX: number;
  scrollY: number;
  selectedClipIds: string[];
  selectedKeyframeIds: string[];
  selectedTool: ToolType;
  inPoint: number | null;
  outPoint: number | null;
}

// ─── Composition System ───────────────────────────────────────────────────────

export interface Composition {
  id: string;               // unique comp ID (matches AE comp ID)
  name: string;             // e.g. "Main_Sequence", "Title_Precomp"
  width: number;
  height: number;
  fps: number;
  duration: number;         // total frames
  backgroundColor: string;  // comp bg color
  timelineState: TimelineState;
  // Nested comps that are used as precomp clips inside this comp
  childCompIds: string[];
  parentCompId?: string;    // if this comp is used inside another comp
  aeProjectItemIndex?: number; // AE project panel item index
  thumbnail?: string;       // comp thumbnail color for the clip badge
}

// The full project — a map of all compositions
export interface AEProject {
  compositions: Record<string, Composition>;
  rootCompId: string;       // the "main" / top-level comp
  activeCompId: string;
}

// Navigation breadcrumb entry
export interface CompNavEntry {
  compId: string;
  compName: string;
  // frame on the PARENT timeline where the precomp clip starts
  // (used to restore playhead position when navigating back)
  parentPlayheadFrame: number;
}
