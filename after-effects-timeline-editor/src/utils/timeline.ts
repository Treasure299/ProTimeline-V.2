import type { Clip, Track, Thumbnail, AudioSample, KeyframeProperty, LayerType, Composition, AEProject, TimelineState } from "../types/timeline";

export function framesToTime(frames: number, fps: number): string {
  const totalSeconds = Math.floor(frames / fps);
  const f = Math.floor(frames % fps);
  const s = totalSeconds % 60;
  const m = Math.floor(totalSeconds / 60) % 60;
  const h = Math.floor(totalSeconds / 3600);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}

export function timeToFrames(time: string, fps: number): number {
  const parts = time.split(":").map(Number);
  return parts[0] * 3600 * fps + parts[1] * 60 * fps + parts[2] * fps + parts[3];
}

export function generateColorFromIndex(index: number): string {
  const colors = [
    "#4C7BF4", // blue
    "#E8624A", // red-orange
    "#5DBD7E", // green
    "#C874D9", // purple
    "#F0A843", // amber
    "#4CC4D4", // cyan
    "#F06292", // pink
    "#7986CB", // indigo
    "#4DB6AC", // teal
    "#FF8A65", // deep orange
  ];
  return colors[index % colors.length];
}

export function generateAudioSamples(count: number): AudioSample[] {
  const samples: AudioSample[] = [];
  let prev = 0.5;
  for (let i = 0; i < count; i++) {
    const delta = (Math.random() - 0.5) * 0.3;
    prev = Math.max(0.05, Math.min(0.95, prev + delta));
    samples.push({ value: prev });
  }
  return samples;
}

export function generateThumbnails(count: number): Thumbnail[] {
  return Array.from({ length: count }, (_, i) => ({
    time: i,
    dataUrl: `thumb_${i}`,
  }));
}

export function clampClip(clip: Clip, trackDuration: number): Clip {
  const start = Math.max(0, clip.start);
  const end = Math.min(trackDuration, clip.start + clip.duration);
  return { ...clip, start, duration: end - start };
}

export function detectCollision(a: Clip, b: Clip): boolean {
  if (a.id === b.id) return false;
  return a.start < b.start + b.duration && a.start + a.duration > b.start;
}

export function snapToGrid(value: number, grid: number): number {
  return Math.round(value / grid) * grid;
}

// ── Default keyframe properties for a video clip ──────────────────────────────
function makeVideoProperties(clipStart: number, clipDur: number): KeyframeProperty[] {
  return [
    {
      name: "Position",
      color: "#4C7BF4",
      expanded: false,
      keyframes: [
        { id: `kf_pos_1`, frame: clipStart + 0,              value: [960, 540], easing: "bezier",  selected: false },
        { id: `kf_pos_2`, frame: clipStart + Math.round(clipDur * 0.4), value: [960, 540], easing: "bezier",  selected: false },
        { id: `kf_pos_3`, frame: clipStart + clipDur - 1,    value: [960, 540], easing: "ease-out", selected: false },
      ],
    },
    {
      name: "Scale",
      color: "#5DBD7E",
      expanded: false,
      keyframes: [
        { id: `kf_scl_1`, frame: clipStart + 0,              value: 100, easing: "linear",  selected: false },
        { id: `kf_scl_2`, frame: clipStart + clipDur - 1,    value: 100, easing: "linear",  selected: false },
      ],
    },
    {
      name: "Opacity",
      color: "#F0A843",
      expanded: false,
      keyframes: [
        { id: `kf_op_1`, frame: clipStart + 0,               value: 0,   easing: "ease-in", selected: false },
        { id: `kf_op_2`, frame: clipStart + 15,              value: 100, easing: "bezier",  selected: false },
        { id: `kf_op_3`, frame: clipStart + clipDur - 15,    value: 100, easing: "bezier",  selected: false },
        { id: `kf_op_4`, frame: clipStart + clipDur - 1,     value: 0,   easing: "ease-out",selected: false },
      ],
    },
    {
      name: "Rotation",
      color: "#C874D9",
      expanded: false,
      keyframes: [],
    },
  ];
}

function makeNullProperties(clipStart: number, clipDur: number): KeyframeProperty[] {
  return [
    {
      name: "Position",
      color: "#4C7BF4",
      expanded: false,
      keyframes: [
        { id: `kf_np_1`, frame: clipStart,                   value: [960, 540], easing: "bezier",  selected: false },
        { id: `kf_np_2`, frame: clipStart + Math.round(clipDur * 0.5), value: [1100, 400], easing: "bezier", selected: false },
        { id: `kf_np_3`, frame: clipStart + clipDur - 1,    value: [960, 540], easing: "bezier",  selected: false },
      ],
    },
    {
      name: "Scale",
      color: "#5DBD7E",
      expanded: false,
      keyframes: [
        { id: `kf_ns_1`, frame: clipStart,                   value: 100, easing: "linear", selected: false },
        { id: `kf_ns_2`, frame: clipStart + clipDur - 1,    value: 110, easing: "linear", selected: false },
      ],
    },
    {
      name: "Rotation",
      color: "#C874D9",
      expanded: false,
      keyframes: [
        { id: `kf_nr_1`, frame: clipStart,                   value: 0,   easing: "linear", selected: false },
        { id: `kf_nr_2`, frame: clipStart + clipDur - 1,    value: 45,  easing: "linear", selected: false },
      ],
    },
  ];
}

function makeTextProperties(clipStart: number, clipDur: number): KeyframeProperty[] {
  return [
    {
      name: "Position",
      color: "#4C7BF4",
      expanded: false,
      keyframes: [
        { id: `kf_tp_1`, frame: clipStart,                   value: [960, 900], easing: "ease-out", selected: false },
        { id: `kf_tp_2`, frame: clipStart + 20,              value: [960, 850], easing: "bezier",   selected: false },
      ],
    },
    {
      name: "Opacity",
      color: "#F0A843",
      expanded: false,
      keyframes: [
        { id: `kf_to_1`, frame: clipStart,                   value: 0,   easing: "ease-in", selected: false },
        { id: `kf_to_2`, frame: clipStart + 12,              value: 100, easing: "bezier",  selected: false },
        { id: `kf_to_3`, frame: clipStart + clipDur - 12,    value: 100, easing: "bezier",  selected: false },
        { id: `kf_to_4`, frame: clipStart + clipDur - 1,     value: 0,   easing: "ease-out",selected: false },
      ],
    },
    {
      name: "Scale",
      color: "#5DBD7E",
      expanded: false,
      keyframes: [
        { id: `kf_ts_1`, frame: clipStart,                   value: 80,  easing: "ease-out", selected: false },
        { id: `kf_ts_2`, frame: clipStart + 12,              value: 100, easing: "bezier",   selected: false },
      ],
    },
  ];
}

function makeAdjProperties(clipStart: number): KeyframeProperty[] {
  return [
    {
      name: "Opacity",
      color: "#F0A843",
      expanded: false,
      keyframes: [
        { id: `kf_ao_1`, frame: clipStart,                   value: 80,  easing: "linear", selected: false },
        { id: `kf_ao_2`, frame: clipStart + 30,              value: 100, easing: "linear", selected: false },
      ],
    },
    {
      name: "Effects",
      color: "#4CC4D4",
      expanded: false,
      keyframes: [],
    },
  ];
}

function makeClip(
  id: string,
  trackId: string,
  name: string,
  start: number,
  duration: number,
  colorIdx: number,
  layerType: LayerType,
  extra: Partial<Clip> = {}
): Clip {
  const color = extra.color ?? generateColorFromIndex(colorIdx);
  let properties: KeyframeProperty[] = [];

  switch (layerType) {
    case "null":       properties = makeNullProperties(start, duration); break;
    case "text":       properties = makeTextProperties(start, duration); break;
    case "adjustment": properties = makeAdjProperties(start); break;
    case "video":
    case "solid":
    case "shape":      properties = makeVideoProperties(start, duration); break;
    default:           properties = []; break;
  }

  return {
    id,
    trackId,
    name,
    start,
    duration,
    inPoint: 0,
    outPoint: duration,
    sourceStart: 0,
    sourceDuration: duration + 200,
    color,
    layerType,
    thumbnails: [],
    audioSamples: layerType === "audio" ? generateAudioSamples(60) : [],
    hasVideo: layerType !== "audio",
    hasAudio: layerType === "video" || layerType === "audio",
    disabled: false,
    locked: false,
    aeLayerIndex: undefined,
    properties,
    propertiesExpanded: false,
    ...extra,
  };
}

// ── Mock track data with full Phase 2 layer types ─────────────────────────────
export function createMockTracks(): Track[] {

  // ── Track 1: Null Object (camera controller) ────────────────────────────
  const nullClip = makeClip("null1_c1", "null1", "CAM_CTRL (Null)", 0, 590, 6, "null", {
    color: "#888",
    aeLayerIndex: 1,
  });

  const trackNull: Track = {
    id: "null1",
    name: "CAM_CTRL",
    type: "video",
    layerType: "null",
    height: 44,
    muted: false,
    solo: false,
    locked: false,
    visible: true,
    collapsed: false,
    clips: [nullClip],
  };

  // ── Track 2: Adjustment Layer ───────────────────────────────────────────
  const adjClip = makeClip("adj1_c1", "adj1", "Color Grade (Adj)", 0, 590, 4, "adjustment", {
    color: "#4CC4D4",
    aeLayerIndex: 2,
  });

  const trackAdj: Track = {
    id: "adj1",
    name: "Color Grade",
    type: "video",
    layerType: "adjustment",
    height: 44,
    muted: false,
    solo: false,
    locked: false,
    visible: true,
    collapsed: false,
    clips: [adjClip],
  };

  // ── Track 3: Text Layer ─────────────────────────────────────────────────
  const textClip1 = makeClip("text1_c1", "text1", "Title: 'New York City'", 10, 120, 3, "text", {
    color: "#C874D9",
    aeLayerIndex: 3,
    parentId: "null1_c1",
  });
  const textClip2 = makeClip("text1_c2", "text1", "Subtitle: '2024'", 200, 90, 3, "text", {
    color: "#C874D9",
    aeLayerIndex: 3,
  });

  const trackText: Track = {
    id: "text1",
    name: "Title Text",
    type: "video",
    layerType: "text",
    height: 56,
    muted: false,
    solo: false,
    locked: false,
    visible: true,
    collapsed: false,
    clips: [textClip1, textClip2],
  };

  // ── Track 4: Video 1 (main footage) ────────────────────────────────────
  const v1c1 = makeClip("v1c1", "v1", "Interview_Shot_A.mp4", 0, 180, 0, "video", {
    aeLayerIndex: 4,
    parentId: "null1_c1",
    sourceDuration: 300,
  });
  const v1c2 = makeClip("v1c2", "v1", "B-Roll_City.mp4", 185, 120, 1, "video", {
    aeLayerIndex: 4,
    sourceDuration: 240,
  });
  const v1c3 = makeClip("v1c3", "v1", "Interview_Shot_B.mp4", 310, 150, 0, "video", {
    aeLayerIndex: 4,
    sourceDuration: 280,
  });
  const v1c4 = makeClip("v1c4", "v1", "Closing_Shot.mp4", 465, 120, 1, "video", {
    aeLayerIndex: 4,
    sourceDuration: 220,
  });

  const trackV1: Track = {
    id: "v1",
    name: "V1 – Main",
    type: "video",
    layerType: "video",
    height: 80,
    muted: false,
    solo: false,
    locked: false,
    visible: true,
    collapsed: false,
    clips: [v1c1, v1c2, v1c3, v1c4],
  };

  // ── Track 5: Video 2 (B-roll overlay) ──────────────────────────────────
  const v2c1 = makeClip("v2c1", "v2", "Drone_Footage.mp4", 80, 100, 4, "video", {
    aeLayerIndex: 5,
    sourceDuration: 200,
  });
  const v2c2 = makeClip("v2c2", "v2", "CutAway_Office.mp4", 350, 80, 5, "video", {
    aeLayerIndex: 5,
    sourceDuration: 150,
  });

  const trackV2: Track = {
    id: "v2",
    name: "V2 – B-Roll",
    type: "video",
    layerType: "video",
    height: 72,
    muted: false,
    solo: false,
    locked: false,
    visible: true,
    collapsed: false,
    clips: [v2c1, v2c2],
  };

  // ── Track 6: Solid (background) ─────────────────────────────────────────
  const solidClip = makeClip("solid1_c1", "solid1", "BG Solid (Black)", 0, 590, 7, "solid", {
    color: "#2a2a2a",
    aeLayerIndex: 6,
    sourceDuration: 790,
  });

  const trackSolid: Track = {
    id: "solid1",
    name: "BG Solid",
    type: "video",
    layerType: "solid",
    height: 56,
    muted: false,
    solo: false,
    locked: true,
    visible: true,
    collapsed: false,
    clips: [solidClip],
  };

  // ── Track 7: Audio 1 (main dialogue) ───────────────────────────────────
  const a1c1 = makeClip("a1c1", "a1", "Interview_Audio_A.wav", 0, 180, 0, "audio", {
    color: "#5DBD7E",
    aeLayerIndex: 7,
    hasVideo: false,
    hasAudio: true,
    audioSamples: generateAudioSamples(120),
    properties: [],
  });
  const a1c2 = makeClip("a1c2", "a1", "Interview_Audio_B.wav", 310, 150, 0, "audio", {
    color: "#5DBD7E",
    aeLayerIndex: 7,
    hasVideo: false,
    hasAudio: true,
    audioSamples: generateAudioSamples(100),
    properties: [],
  });

  const trackA1: Track = {
    id: "a1",
    name: "A1 – Dialogue",
    type: "audio",
    layerType: "audio",
    height: 60,
    muted: false,
    solo: false,
    locked: false,
    visible: true,
    collapsed: false,
    clips: [a1c1, a1c2],
  };

  // ── Track 8: Audio 2 (music bed) ───────────────────────────────────────
  const a2c1 = makeClip("a2c1", "a2", "Music_Underscore.mp3", 0, 590, 2, "audio", {
    color: "#4CC4D4",
    aeLayerIndex: 8,
    hasVideo: false,
    hasAudio: true,
    audioSamples: generateAudioSamples(200),
    properties: [
      {
        name: "Opacity",
        color: "#F0A843",
        expanded: false,
        keyframes: [
          { id: "kf_mu_1", frame: 0,   value: 0,   easing: "ease-in",  selected: false },
          { id: "kf_mu_2", frame: 20,  value: 80,  easing: "bezier",   selected: false },
          { id: "kf_mu_3", frame: 560, value: 80,  easing: "bezier",   selected: false },
          { id: "kf_mu_4", frame: 589, value: 0,   easing: "ease-out", selected: false },
        ],
      },
    ],
  });

  const trackA2: Track = {
    id: "a2",
    name: "A2 – Music",
    type: "audio",
    layerType: "audio",
    height: 60,
    muted: false,
    solo: false,
    locked: false,
    visible: true,
    collapsed: false,
    clips: [a2c1],
  };

  return [trackNull, trackAdj, trackText, trackV1, trackV2, trackSolid, trackA1, trackA2];
}

// ─── Helper: make a minimal TimelineState ─────────────────────────────────────
function makeTimelineState(tracks: Track[], duration: number, fps: number): TimelineState {
  return {
    tracks,
    playhead: { frame: 0, isPlaying: false },
    duration,
    fps,
    zoom: 2.5,
    scrollX: 0,
    scrollY: 0,
    selectedClipIds: [],
    selectedKeyframeIds: [],
    selectedTool: "select",
    inPoint: null,
    outPoint: null,
  };
}

// ─── Precomp: Title Card Comp ─────────────────────────────────────────────────
function createTitleCardComp(): Composition {
  const dur = 120; // 4 seconds at 30fps
  const fps = 30;

  const bgSolid = makeClip("tc_bg", "tc_track_bg", "BG Solid (Dark)", 0, dur, 7, "solid", {
    color: "#1a1a2e", aeLayerIndex: 1, sourceDuration: dur + 100,
  });
  const trackBg: Track = {
    id: "tc_track_bg", name: "BG", type: "video", layerType: "solid",
    height: 44, muted: false, solo: false, locked: true, visible: true, collapsed: false,
    clips: [bgSolid],
  };

  const logoText = makeClip("tc_logo", "tc_track_logo", "Logo Text", 10, 80, 3, "text", {
    color: "#C874D9", aeLayerIndex: 2,
  });
  const subtitleText = makeClip("tc_sub", "tc_track_logo", "Subtitle", 30, 70, 3, "text", {
    color: "#a78bfa", aeLayerIndex: 3,
  });
  const trackLogo: Track = {
    id: "tc_track_logo", name: "Title Text", type: "video", layerType: "text",
    height: 56, muted: false, solo: false, locked: false, visible: true, collapsed: false,
    clips: [logoText, subtitleText],
  };

  const glowNull = makeClip("tc_glow", "tc_track_null", "Glow Ctrl", 0, dur, 6, "null", {
    color: "#888", aeLayerIndex: 4,
  });
  const trackNull: Track = {
    id: "tc_track_null", name: "GLOW_CTRL", type: "video", layerType: "null",
    height: 44, muted: false, solo: false, locked: false, visible: true, collapsed: false,
    clips: [glowNull],
  };

  const bgMusic = makeClip("tc_mus", "tc_track_mus", "Sting_Music.wav", 0, dur, 4, "audio", {
    color: "#4CC4D4", hasVideo: false, hasAudio: true,
    audioSamples: generateAudioSamples(80), properties: [], aeLayerIndex: 5,
  });
  const trackMus: Track = {
    id: "tc_track_mus", name: "SFX", type: "audio", layerType: "audio",
    height: 56, muted: false, solo: false, locked: false, visible: true, collapsed: false,
    clips: [bgMusic],
  };

  return {
    id: "comp_title_card",
    name: "Title_Card_Precomp",
    width: 1920, height: 1080, fps, duration: dur,
    backgroundColor: "#1a1a2e",
    timelineState: makeTimelineState([trackNull, trackLogo, trackBg, trackMus], dur, fps),
    childCompIds: [],
    parentCompId: "comp_main",
    aeProjectItemIndex: 2,
    thumbnail: "#a78bfa",
  };
}

// ─── Precomp: Lower Third Comp ────────────────────────────────────────────────
function createLowerThirdComp(): Composition {
  const dur = 90;
  const fps = 30;

  const ltBg = makeClip("lt_bg", "lt_track_bg", "Lower Third BG", 0, dur, 5, "solid", {
    color: "#1e2040", aeLayerIndex: 1, sourceDuration: dur + 60,
  });
  const trackBg: Track = {
    id: "lt_track_bg", name: "BG Bar", type: "video", layerType: "solid",
    height: 44, muted: false, solo: false, locked: false, visible: true, collapsed: false,
    clips: [ltBg],
  };

  const nameText = makeClip("lt_name", "lt_track_text", "Name Label", 5, 75, 3, "text", {
    color: "#C874D9", aeLayerIndex: 2,
  });
  const roleText = makeClip("lt_role", "lt_track_text", "Role Label", 15, 65, 0, "text", {
    color: "#4C7BF4", aeLayerIndex: 3,
  });
  const trackText: Track = {
    id: "lt_track_text", name: "Text Layers", type: "video", layerType: "text",
    height: 56, muted: false, solo: false, locked: false, visible: true, collapsed: false,
    clips: [nameText, roleText],
  };

  const adjGrade = makeClip("lt_adj", "lt_track_adj", "Color Correction", 0, dur, 4, "adjustment", {
    color: "#4CC4D4", aeLayerIndex: 4,
  });
  const trackAdj: Track = {
    id: "lt_track_adj", name: "Grade", type: "video", layerType: "adjustment",
    height: 44, muted: false, solo: false, locked: false, visible: true, collapsed: false,
    clips: [adjGrade],
  };

  return {
    id: "comp_lower_third",
    name: "Lower_Third_Precomp",
    width: 1920, height: 1080, fps, duration: dur,
    backgroundColor: "#0d0d1a",
    timelineState: makeTimelineState([trackAdj, trackText, trackBg], dur, fps),
    childCompIds: [],
    parentCompId: "comp_main",
    aeProjectItemIndex: 3,
    thumbnail: "#4CC4D4",
  };
}

// ─── Precomp: End Card Comp ───────────────────────────────────────────────────
function createEndCardComp(): Composition {
  const dur = 150;
  const fps = 30;

  const bg = makeClip("ec_bg", "ec_track_bg", "End BG", 0, dur, 7, "solid", {
    color: "#0d0d0d", aeLayerIndex: 1, sourceDuration: dur + 80,
  });
  const trackBg: Track = {
    id: "ec_track_bg", name: "BG", type: "video", layerType: "solid",
    height: 44, muted: false, solo: false, locked: true, visible: true, collapsed: false,
    clips: [bg],
  };

  const logo = makeClip("ec_logo", "ec_track_logo", "Logo", 20, 100, 0, "video", {
    color: "#4C7BF4", aeLayerIndex: 2, sourceDuration: dur + 100,
  });
  const cta = makeClip("ec_cta", "ec_track_cta", "CTA Text", 40, 90, 3, "text", {
    color: "#C874D9", aeLayerIndex: 3,
  });
  const trackLogo: Track = {
    id: "ec_track_logo", name: "Outro Elements", type: "video", layerType: "video",
    height: 72, muted: false, solo: false, locked: false, visible: true, collapsed: false,
    clips: [logo],
  };
  const trackCta: Track = {
    id: "ec_track_cta", name: "CTA", type: "video", layerType: "text",
    height: 56, muted: false, solo: false, locked: false, visible: true, collapsed: false,
    clips: [cta],
  };

  const outroAudio = makeClip("ec_aud", "ec_track_aud", "Outro_Music.mp3", 0, dur, 2, "audio", {
    color: "#5DBD7E", hasVideo: false, hasAudio: true,
    audioSamples: generateAudioSamples(100), properties: [], aeLayerIndex: 4,
  });
  const trackAud: Track = {
    id: "ec_track_aud", name: "Music", type: "audio", layerType: "audio",
    height: 56, muted: false, solo: false, locked: false, visible: true, collapsed: false,
    clips: [outroAudio],
  };

  return {
    id: "comp_end_card",
    name: "End_Card_Precomp",
    width: 1920, height: 1080, fps, duration: dur,
    backgroundColor: "#0d0d0d",
    timelineState: makeTimelineState([trackLogo, trackCta, trackBg, trackAud], dur, fps),
    childCompIds: [],
    parentCompId: "comp_main",
    aeProjectItemIndex: 4,
    thumbnail: "#5DBD7E",
  };
}

// ─── Root: Main Sequence Comp ─────────────────────────────────────────────────
function createMainComp(titleCardId: string, lowerThirdId: string, endCardId: string): Composition {
  const fps = 30;
  const dur = 600;

  // Get regular tracks
  const regularTracks = createMockTracks();

  // Add precomp clips as a special track at the top
  const titleCardClip = makeClip("pc_title", "pc_track", "Title_Card_Precomp", 0, 120, 8, "precomp", {
    color: "#a78bfa",
    linkedCompId: titleCardId,
    aeLayerIndex: 9,
    sourceDuration: 120,
    hasVideo: true, hasAudio: true,
    properties: makeVideoProperties(0, 120),
  });

  const lowerThirdClip1 = makeClip("pc_lt1", "pc_track", "Lower_Third_Precomp", 155, 90, 9, "precomp", {
    color: "#4CC4D4",
    linkedCompId: lowerThirdId,
    aeLayerIndex: 10,
    sourceDuration: 90,
    hasVideo: true, hasAudio: false,
    properties: makeVideoProperties(155, 90),
  });

  const lowerThirdClip2 = makeClip("pc_lt2", "pc_track", "Lower_Third_Precomp", 320, 90, 9, "precomp", {
    color: "#4CC4D4",
    linkedCompId: lowerThirdId,
    aeLayerIndex: 10,
    sourceDuration: 90,
    hasVideo: true, hasAudio: false,
    properties: makeVideoProperties(320, 90),
  });

  const endCardClip = makeClip("pc_end", "pc_track", "End_Card_Precomp", 445, 150, 10, "precomp", {
    color: "#5DBD7E",
    linkedCompId: endCardId,
    aeLayerIndex: 11,
    sourceDuration: 150,
    hasVideo: true, hasAudio: true,
    properties: makeVideoProperties(445, 150),
  });

  const precompTrack: Track = {
    id: "pc_track",
    name: "PRECOMPS",
    type: "video",
    layerType: "precomp",
    height: 68,
    muted: false,
    solo: false,
    locked: false,
    visible: true,
    collapsed: false,
    clips: [titleCardClip, lowerThirdClip1, lowerThirdClip2, endCardClip],
  };

  const allTracks = [precompTrack, ...regularTracks];

  return {
    id: "comp_main",
    name: "Main_Sequence",
    width: 1920, height: 1080, fps, duration: dur,
    backgroundColor: "#141414",
    timelineState: makeTimelineState(allTracks, dur, fps),
    childCompIds: [titleCardId, lowerThirdId, endCardId],
    aeProjectItemIndex: 1,
    thumbnail: "#4C7BF4",
  };
}

// ─── PUBLIC: create the full AE project ───────────────────────────────────────
export function createMockProject(): AEProject {
  const titleCard  = createTitleCardComp();
  const lowerThird = createLowerThirdComp();
  const endCard    = createEndCardComp();
  const main       = createMainComp(titleCard.id, lowerThird.id, endCard.id);

  const compositions: Record<string, Composition> = {
    [main.id]:       main,
    [titleCard.id]:  titleCard,
    [lowerThird.id]: lowerThird,
    [endCard.id]:    endCard,
  };

  return {
    compositions,
    rootCompId: main.id,
    activeCompId: main.id,
  };
}

