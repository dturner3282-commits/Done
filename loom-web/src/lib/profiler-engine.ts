// Internal Stability Profiler Engine
// Implements the monolith-style profiling system for building user baseline fingerprints
// No external dependencies. All processing is local. No cloud.

// ── Types ──────────────────────────────────────────────

export interface ProfileMetrics {
  S: number;   // Stability (0–10)
  Cl: number;  // Clarity (0–10)
  C: number;   // Coherence (0–10)
  M: number;   // Motivation (0–10)
  N: number;   // Noise / Distraction (0–10)
  E: number;   // Emotional Load (0–10)
  U: number;   // Uncertainty (0–10)
  T: number;   // Pressure / Time Decay (0–10)
  Tr: number;  // Self-Trust (0–10)
  A: number;   // Agency / Control (0–10)
  D: number;   // Drift (0–10)
  R: number;   // Resilience (0–10)
}

export interface SelfStateSnapshot {
  internalState: string;      // 3-5 sentences describing current state
  stableElements: string;     // What feels stable
  unstableElements: string;   // What feels unstable/uncertain
  activePressures: string;    // Active pressures/constraints
  optimizingFor: string;      // What they're trying to optimize
}

export interface InternalSignals {
  strongSignals: string;      // Signals that feel strong
  weakSignals: string;        // Signals that feel weak
  conflicts: string;          // Conflicts or contradictions
  patterns: string;           // Patterns noticed in self
}

export interface ModelInputs {
  afraid: string;             // What are you afraid might happen?
  hope: string;               // What do you hope will happen?
  aligned: string;            // What outcome would feel aligned?
  misaligned: string;         // What outcome would feel misaligned?
}

export type ShapeClassification =
  | "Anchor"       // High stability, low drift — grounded
  | "Spiral"       // High drift + high noise — cycling patterns
  | "Lattice"      // High coherence + clarity — structured thinking
  | "Waveform"     // Oscillating metrics — emotional rhythm
  | "Fragment"     // Low coherence, high noise — scattered
  | "Convergence"  // Most metrics trending toward center — aligning
  | "Divergence";  // Metrics spread wide — expanding/exploring

export interface NormalizedVector {
  S: number;   // 0–1
  Cl: number;
  C: number;
  M: number;
  N: number;
  E: number;
  U: number;
  T: number;
  Tr: number;
  A: number;
  D: number;
  R: number;
}

export interface StabilityFingerprint {
  stabilityCore: number;      // Average of S, Tr, R — core stability cluster
  driftSignature: number;     // D weighted by N — how much drift amplified by noise
  pressureCurve: number;      // T weighted by E — pressure amplified by emotional load
  coherencePattern: number;   // C weighted by Cl — coherence amplified by clarity
  noiseMap: number;           // N weighted by U — noise amplified by uncertainty
  agencyProfile: number;      // A weighted by M — agency amplified by motivation
}

export interface StabilityProfile {
  id: string;
  name: string;               // Profile name (e.g., "Tyler - March 2026")
  selfState: SelfStateSnapshot;
  metrics: ProfileMetrics;
  signals: InternalSignals;
  modelInputs: ModelInputs;
  // Computed outputs
  normalizedVector: NormalizedVector;
  fingerprint: StabilityFingerprint;
  shape: ShapeClassification;
  summary: string;
  createdAt: number;
  updatedAt: number;
}

// ── Metric Labels ──────────────────────────────────────

export const METRIC_LABELS: Record<keyof ProfileMetrics, string> = {
  S: "Stability",
  Cl: "Clarity",
  C: "Coherence",
  M: "Motivation",
  N: "Noise / Distraction",
  E: "Emotional Load",
  U: "Uncertainty",
  T: "Pressure / Time Decay",
  Tr: "Self-Trust",
  A: "Agency / Control",
  D: "Drift",
  R: "Resilience",
};

export const METRIC_DESCRIPTIONS: Record<keyof ProfileMetrics, string> = {
  S: "How stable do you feel right now? (0 = chaotic, 10 = rock solid)",
  Cl: "How clear is your thinking? (0 = foggy, 10 = crystal clear)",
  C: "How coherent are your thoughts and actions? (0 = scattered, 10 = unified)",
  M: "How motivated are you? (0 = no drive, 10 = fully driven)",
  N: "How much noise/distraction is present? (0 = silent, 10 = overwhelmed)",
  E: "How heavy is your emotional load? (0 = light, 10 = crushing)",
  U: "How uncertain do things feel? (0 = certain, 10 = completely unknown)",
  T: "How much time pressure are you under? (0 = none, 10 = critical)",
  Tr: "How much do you trust yourself right now? (0 = none, 10 = absolute)",
  A: "How much control/agency do you have? (0 = none, 10 = full control)",
  D: "How much drift from your path? (0 = on track, 10 = completely lost)",
  R: "How resilient do you feel? (0 = fragile, 10 = unbreakable)",
};

export const METRIC_KEYS: (keyof ProfileMetrics)[] = [
  "S", "Cl", "C", "M", "N", "E", "U", "T", "Tr", "A", "D", "R",
];

// ── Shape Descriptions ─────────────────────────────────

export const SHAPE_DESCRIPTIONS: Record<ShapeClassification, string> = {
  Anchor: "Grounded and stable. High stability with low drift. A strong foundation to build from.",
  Spiral: "Cycling patterns detected. High drift amplified by noise. You may be looping through the same patterns.",
  Lattice: "Structured and clear. High coherence with good clarity. Your thinking is well-organized.",
  Waveform: "Rhythmic oscillation. Your metrics are moving in waves — emotional rhythm is present but variable.",
  Fragment: "Scattered state. Low coherence with high noise. Multiple signals competing for attention.",
  Convergence: "Coming together. Most of your metrics are trending toward center — you are aligning.",
  Divergence: "Expanding outward. Your metrics are spread wide — you are exploring or processing many things at once.",
};

// ── Computation Functions ──────────────────────────────

function clamp010(v: number): number {
  return Math.max(0, Math.min(10, v));
}

export function normalizeMetrics(metrics: ProfileMetrics): NormalizedVector {
  return {
    S: clamp010(metrics.S) / 10,
    Cl: clamp010(metrics.Cl) / 10,
    C: clamp010(metrics.C) / 10,
    M: clamp010(metrics.M) / 10,
    N: clamp010(metrics.N) / 10,
    E: clamp010(metrics.E) / 10,
    U: clamp010(metrics.U) / 10,
    T: clamp010(metrics.T) / 10,
    Tr: clamp010(metrics.Tr) / 10,
    A: clamp010(metrics.A) / 10,
    D: clamp010(metrics.D) / 10,
    R: clamp010(metrics.R) / 10,
  };
}

export function computeFingerprint(nv: NormalizedVector): StabilityFingerprint {
  return {
    stabilityCore: (nv.S + nv.Tr + nv.R) / 3,
    driftSignature: nv.D * (0.5 + nv.N * 0.5), // Drift amplified by noise
    pressureCurve: nv.T * (0.5 + nv.E * 0.5),   // Pressure amplified by emotional load
    coherencePattern: nv.C * (0.5 + nv.Cl * 0.5), // Coherence amplified by clarity
    noiseMap: nv.N * (0.5 + nv.U * 0.5),         // Noise amplified by uncertainty
    agencyProfile: nv.A * (0.5 + nv.M * 0.5),    // Agency amplified by motivation
  };
}

export function classifyShape(nv: NormalizedVector, fp: StabilityFingerprint): ShapeClassification {
  // Anchor: High stability core, low drift
  if (fp.stabilityCore > 0.7 && fp.driftSignature < 0.3) return "Anchor";

  // Spiral: High drift + high noise
  if (fp.driftSignature > 0.5 && fp.noiseMap > 0.5) return "Spiral";

  // Lattice: High coherence + clarity
  if (fp.coherencePattern > 0.6 && nv.Cl > 0.6) return "Lattice";

  // Fragment: Low coherence, high noise
  if (nv.C < 0.4 && nv.N > 0.6) return "Fragment";

  // Check for convergence vs divergence
  const values = Object.values(nv);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  const stdDev = Math.sqrt(variance);

  // Convergence: Low spread — metrics clustering together
  if (stdDev < 0.15) return "Convergence";

  // Divergence: High spread — metrics spread wide
  if (stdDev > 0.3) return "Divergence";

  // Waveform: Default — oscillating, rhythmic
  return "Waveform";
}

export function generateSummary(
  fp: StabilityFingerprint,
  shape: ShapeClassification,
  _nv: NormalizedVector
): string {
  const parts: string[] = [];

  // Shape intro
  parts.push(`Profile shape: ${shape}.`);

  // Stability core
  if (fp.stabilityCore > 0.7) {
    parts.push("Core stability is strong — solid foundation for reasoning.");
  } else if (fp.stabilityCore > 0.4) {
    parts.push("Core stability is moderate — functional but could be strengthened.");
  } else {
    parts.push("Core stability is low — internal grounding needs attention before complex reasoning.");
  }

  // Drift
  if (fp.driftSignature > 0.5) {
    parts.push("Significant drift detected — you may be moving away from your intended path.");
  } else if (fp.driftSignature > 0.3) {
    parts.push("Some drift present — minor course corrections may be needed.");
  }

  // Pressure
  if (fp.pressureCurve > 0.6) {
    parts.push("High pressure load — time and emotional factors are weighing heavily.");
  } else if (fp.pressureCurve > 0.3) {
    parts.push("Moderate pressure — manageable but present.");
  }

  // Agency
  if (fp.agencyProfile > 0.6) {
    parts.push("Strong agency — you feel in control and motivated to act.");
  } else if (fp.agencyProfile < 0.3) {
    parts.push("Low agency detected — you may feel unable to influence outcomes.");
  }

  // Noise
  if (fp.noiseMap > 0.5) {
    parts.push("High noise environment — filtering signal from noise is a priority.");
  }

  // Overall alignment readiness
  const alignmentScore = (fp.stabilityCore + fp.coherencePattern + fp.agencyProfile) / 3;
  if (alignmentScore > 0.6) {
    parts.push("Overall: Good conditions for dialectical reasoning and alignment work.");
  } else if (alignmentScore > 0.35) {
    parts.push("Overall: Conditions are workable but suboptimal for deep reasoning.");
  } else {
    parts.push("Overall: Current state may impair reasoning quality. Consider stabilizing first.");
  }

  return parts.join(" ");
}

export function buildProfile(
  name: string,
  selfState: SelfStateSnapshot,
  metrics: ProfileMetrics,
  signals: InternalSignals,
  modelInputs: ModelInputs,
  existingId?: string
): StabilityProfile {
  const nv = normalizeMetrics(metrics);
  const fp = computeFingerprint(nv);
  const shape = classifyShape(nv, fp);
  const summary = generateSummary(fp, shape, nv);
  const now = Date.now();

  return {
    id: existingId ?? `prof-${now.toString(36)}-${Math.random().toString(36).substring(2, 7)}`,
    name,
    selfState,
    metrics,
    signals,
    modelInputs,
    normalizedVector: nv,
    fingerprint: fp,
    shape,
    summary,
    createdAt: now,
    updatedAt: now,
  };
}

// ── Default / Empty States ─────────────────────────────

export const DEFAULT_METRICS: ProfileMetrics = {
  S: 5, Cl: 5, C: 5, M: 5, N: 5, E: 5, U: 5, T: 5, Tr: 5, A: 5, D: 5, R: 5,
};

export const EMPTY_SELF_STATE: SelfStateSnapshot = {
  internalState: "",
  stableElements: "",
  unstableElements: "",
  activePressures: "",
  optimizingFor: "",
};

export const EMPTY_SIGNALS: InternalSignals = {
  strongSignals: "",
  weakSignals: "",
  conflicts: "",
  patterns: "",
};

export const EMPTY_MODEL_INPUTS: ModelInputs = {
  afraid: "",
  hope: "",
  aligned: "",
  misaligned: "",
};

// ── System Capabilities Registry ───────────────────────
// What the system can actually do — tools, processes, domains

export interface SystemCapability {
  id: string;
  name: string;
  category: "tool" | "process" | "domain" | "storage" | "analysis";
  description: string;
  status: "available" | "planned" | "requires-profile";
  details: string[];
}

export const SYSTEM_CAPABILITIES: SystemCapability[] = [
  // Tools
  {
    id: "ecl-engine",
    name: "ECL Scoring Engine",
    category: "tool",
    description: "9-dimension ethical cognition layer scoring with flags, routing, and class output",
    status: "available",
    details: [
      "Dimensions: Self, Other, Shared, Harm Avoid, Continuity, Reflection, Conflict, Decision, Transparency",
      "Output: ECL score (0-7), class (GREEN/YELLOW/ORANGE/RED/CRITICAL), flags, recommended action",
      "Flags: exploit, shared_low, harm_low, drift, no_reflect, conflict, opaque",
      "Pure logic — no external dependencies, fully deterministic",
    ],
  },
  {
    id: "dialectic-engine",
    name: "Dialectical Resolution Engine",
    category: "tool",
    description: "Propose claims, counter-argue with domain logic, track conflicts, resolve or contradict",
    status: "available",
    details: [
      "States: 0 (unresolved/superposition), 1 (resolved/aligned), -1 (contradiction/dead end)",
      "Counter-arguments generated from 30+ universal principles",
      "Conflict evaluation with per-principle strength percentages",
      "Tri-view layout: Your Logic | Domain Logic | Resolution Status",
    ],
  },
  {
    id: "gravity-wells",
    name: "Gravity Well System",
    category: "tool",
    description: "Track dead ends with mass accumulation — failed paths repel future attempts",
    status: "available",
    details: [
      "Wells created from contradicted sessions",
      "Mass increases with repeated failures in same area",
      "Similar claims are warned when approaching existing wells",
      "Wells can be resolved (collapsed) when new evidence found",
    ],
  },
  {
    id: "profiler",
    name: "Internal Stability Profiler",
    category: "tool",
    description: "Build baseline fingerprint of user's internal stability across 12 dimensions",
    status: "available",
    details: [
      "12 metrics: Stability, Clarity, Coherence, Motivation, Noise, Emotional Load, Uncertainty, Pressure, Self-Trust, Agency, Drift, Resilience",
      "Self-state snapshot: 5 qualitative questions about current state",
      "Internal signals: strong/weak signals, conflicts, patterns",
      "Model inputs: fears, hopes, aligned/misaligned outcomes",
      "Output: Normalized vector, stability fingerprint, shape classification, summary",
    ],
  },
  // Processes
  {
    id: "domain-detection",
    name: "Domain Auto-Detection",
    category: "process",
    description: "Automatically identifies the logic domain of a claim from its content",
    status: "available",
    details: [
      "Domains: Physics, Logic & Reasoning, Ethics & Preservation, Biology & Life, Mathematics, General Knowledge",
      "Keyword-based detection with weighted scoring",
      "Manual override available — user can select domain explicitly",
    ],
  },
  {
    id: "ecl-alignment",
    name: "ECL Alignment Check",
    category: "process",
    description: "Run ECL scoring on proposed resolutions to verify alignment quality",
    status: "available",
    details: [
      "Automatic scoring when a dialectic session resolves",
      "Maps resolution properties to ECL dimensions",
      "Provides class and flag output for the resolution",
    ],
  },
  {
    id: "conflict-evaluation",
    name: "Conflict Evaluation",
    category: "process",
    description: "Evaluate tension between user claims and domain counter-arguments",
    status: "available",
    details: [
      "Per-principle strength scoring (0-100%)",
      "Aggregate conflict level calculation",
      "Gap analysis: identifies what's missing for resolution",
      "Suggestions for next steps based on conflict level",
    ],
  },
  {
    id: "shape-classification",
    name: "Shape Classification",
    category: "process",
    description: "Classify internal stability profiles into geometric archetypes",
    status: "available",
    details: [
      "7 shapes: Anchor, Spiral, Lattice, Waveform, Fragment, Convergence, Divergence",
      "Based on normalized vector statistics and fingerprint patterns",
      "Each shape maps to specific stability characteristics",
    ],
  },
  // Domains
  {
    id: "domain-physics",
    name: "Physics Principles",
    category: "domain",
    description: "Conservation of energy, thermodynamics, uncertainty, wave-particle duality, relativity",
    status: "available",
    details: [
      "Conservation of Energy — energy cannot be created or destroyed",
      "Second Law of Thermodynamics — entropy always increases",
      "Uncertainty Principle — cannot know position and momentum simultaneously",
      "Wave-Particle Duality — matter exhibits both wave and particle properties",
      "Relativity — spacetime is curved by mass-energy",
    ],
  },
  {
    id: "domain-logic",
    name: "Logic & Reasoning Principles",
    category: "domain",
    description: "Non-contradiction, excluded middle, identity, modus ponens, Occam's razor",
    status: "available",
    details: [
      "Law of Non-Contradiction — something cannot be true and false simultaneously",
      "Law of Excluded Middle — every proposition is either true or false",
      "Law of Identity — a thing is identical to itself",
      "Modus Ponens — if P then Q; P; therefore Q",
      "Occam's Razor — simplest explanation is preferred",
    ],
  },
  {
    id: "domain-ethics",
    name: "Ethics & Preservation Principles",
    category: "domain",
    description: "Harm reduction, autonomy, beneficence, reciprocity, sustainability",
    status: "available",
    details: [
      "Do No Harm — actions should minimize damage",
      "Autonomy — individuals have the right to self-determination",
      "Beneficence — actions should promote well-being",
      "Reciprocity — mutual exchange and fairness",
      "Sustainability — actions should not exhaust future capacity",
    ],
  },
  {
    id: "domain-biology",
    name: "Biology & Life Principles",
    category: "domain",
    description: "Homeostasis, natural selection, cell theory, genetic inheritance, metabolism",
    status: "available",
    details: [
      "Homeostasis — organisms maintain internal stability",
      "Natural Selection — traits that aid survival are propagated",
      "Cell Theory — all life is composed of cells",
      "Genetic Inheritance — traits are passed through DNA",
      "Metabolism — living things require energy to maintain order",
    ],
  },
  {
    id: "domain-math",
    name: "Mathematics Principles",
    category: "domain",
    description: "Mathematical induction, proof by contradiction, set theory axioms, infinity, completeness",
    status: "available",
    details: [
      "Mathematical Induction — prove for n=1, then for n+1",
      "Proof by Contradiction — assume opposite, derive impossibility",
      "Set Theory Axioms — foundation of mathematical structures",
      "Infinity — unbounded quantities and their properties",
      "Godel's Incompleteness — no system can prove all truths about itself",
    ],
  },
  // Storage
  {
    id: "local-storage",
    name: "On-Device Storage (IndexedDB)",
    category: "storage",
    description: "All data stored locally on your device — no cloud, no internet required",
    status: "available",
    details: [
      "ECL events stored in loom-ecl-db",
      "Dialectic sessions and gravity wells in loom-dialectic-db",
      "Stability profiles in loom-profiler-db",
      "Data persists across sessions and app restarts",
      "Export capability: all data available as JSON",
      "Full offline support via service worker",
    ],
  },
  // Analysis
  {
    id: "fingerprint-analysis",
    name: "Stability Fingerprint Analysis",
    category: "analysis",
    description: "Compute stability core, drift signature, pressure curve, coherence pattern, noise map, agency profile",
    status: "available",
    details: [
      "Stability Core = avg(Stability, Self-Trust, Resilience)",
      "Drift Signature = Drift × (0.5 + Noise × 0.5)",
      "Pressure Curve = Pressure × (0.5 + Emotional Load × 0.5)",
      "Coherence Pattern = Coherence × (0.5 + Clarity × 0.5)",
      "Noise Map = Noise × (0.5 + Uncertainty × 0.5)",
      "Agency Profile = Agency × (0.5 + Motivation × 0.5)",
    ],
  },
  {
    id: "profile-comparison",
    name: "Profile Comparison",
    category: "analysis",
    description: "Compare stability profiles over time to track changes in internal state",
    status: "planned",
    details: [
      "Side-by-side fingerprint comparison",
      "Delta tracking across all 12 dimensions",
      "Shape evolution timeline",
      "Planned for future release",
    ],
  },
];

// Group capabilities by category
export function getCapabilitiesByCategory(): Record<string, SystemCapability[]> {
  const grouped: Record<string, SystemCapability[]> = {};
  for (const cap of SYSTEM_CAPABILITIES) {
    if (!grouped[cap.category]) grouped[cap.category] = [];
    grouped[cap.category].push(cap);
  }
  return grouped;
}
