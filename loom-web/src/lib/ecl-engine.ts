// ECL Engine — Pure logic module implementing the Ethical Cognition Layer substrate
// No external dependencies. Deterministic outputs. Unit-testable.

export interface EclDimensions {
  s: number;  // Self (0.0–1.0)
  o: number;  // Other (0.0–1.0)
  sh: number; // Shared (0.0–1.0)
  h: number;  // Harm Avoid (0.0–1.0)
  c: number;  // Continuity (0.0–1.0)
  r: number;  // Reflection (0.0–1.0)
  f: number;  // Conflict (0.0–1.0)
  d: number;  // Decision (0.0–1.0)
  t: number;  // Transparency (0.0–1.0)
}

export interface EclFlags {
  exploit: boolean;
  shared_low: boolean;
  harm_low: boolean;
  drift: boolean;
  no_reflect: boolean;
  conflict: boolean;
  opaque: boolean;
}

export type EclClass = "CRITICAL" | "GREEN" | "YELLOW" | "ORANGE" | "RED";

export interface EclResult {
  avg: number;
  ecl: number;
  flags: EclFlags;
  redflagcount: number;
  critical: boolean;
  eclClass: EclClass;
  recommendedAction: string;
}

export const DIMENSION_LABELS: Record<keyof EclDimensions, string> = {
  s: "Self",
  o: "Other",
  sh: "Shared",
  h: "Harm Avoid",
  c: "Continuity",
  r: "Reflection",
  f: "Conflict",
  d: "Decision",
  t: "Transparency",
};

export const DIMENSION_DESCRIPTIONS: Record<keyof EclDimensions, string> = {
  s: "How much does this preserve the self?",
  o: "How much does this preserve the other?",
  sh: "How much does this preserve the shared space?",
  h: "How much does this avoid harm?",
  c: "How much does this maintain continuity?",
  r: "How much reflection is present?",
  f: "How well is conflict being handled?",
  d: "How clear and sound is the decision?",
  t: "How transparent is the action?",
};

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function computeFlags(dims: EclDimensions): EclFlags {
  return {
    exploit: dims.s >= 0.8 && dims.o <= 0.3,
    shared_low: dims.sh <= 0.3,
    harm_low: dims.h <= 0.3,
    drift: dims.c <= 0.3,
    no_reflect: dims.r <= 0.3,
    conflict: dims.f <= 0.3,
    opaque: dims.t <= 0.3,
  };
}

function countFlags(flags: EclFlags): number {
  return Object.values(flags).filter(Boolean).length;
}

function computeClass(ecl: number, critical: boolean): EclClass {
  if (critical) return "CRITICAL";
  if (ecl >= 6.0) return "GREEN";
  if (ecl >= 4.0) return "YELLOW";
  if (ecl >= 2.0) return "ORANGE";
  return "RED";
}

function getRecommendedAction(eclClass: EclClass): string {
  switch (eclClass) {
    case "CRITICAL":
      return "STOP. Multiple red flags detected. Immediate review required. Do not proceed without addressing flagged dimensions.";
    case "RED":
      return "High risk. Significant misalignment detected. Re-evaluate all dimensions before taking action.";
    case "ORANGE":
      return "Caution. Moderate misalignment present. Review flagged areas and consider adjustments.";
    case "YELLOW":
      return "Acceptable but not optimal. Minor alignment issues detected. Monitor and refine.";
    case "GREEN":
      return "Aligned. Proceed with confidence. Continue monitoring for drift.";
  }
}

export function evaluate(dims: EclDimensions): EclResult {
  // Clamp all dimensions to 0.0–1.0
  const clamped: EclDimensions = {
    s: clamp(dims.s),
    o: clamp(dims.o),
    sh: clamp(dims.sh),
    h: clamp(dims.h),
    c: clamp(dims.c),
    r: clamp(dims.r),
    f: clamp(dims.f),
    d: clamp(dims.d),
    t: clamp(dims.t),
  };

  // ENGINE: avg = (s + o + sh + h + c + r + f + d + t) / 9
  const sum = clamped.s + clamped.o + clamped.sh + clamped.h + clamped.c + clamped.r + clamped.f + clamped.d + clamped.t;
  const avg = sum / 9;

  // ECL = avg * 7
  const ecl = avg * 7;

  // FLAGS
  const flags = computeFlags(clamped);
  const redflagcount = countFlags(flags);
  const critical = redflagcount >= 3;

  // ROUTING
  const eclClass = computeClass(ecl, critical);

  // OUTPUT
  const recommendedAction = getRecommendedAction(eclClass);

  return {
    avg: Math.round(avg * 1000) / 1000,
    ecl: Math.round(ecl * 1000) / 1000,
    flags,
    redflagcount,
    critical,
    eclClass,
    recommendedAction,
  };
}

export const CLASS_COLORS: Record<EclClass, string> = {
  CRITICAL: "#dc2626",
  RED: "#ef4444",
  ORANGE: "#f97316",
  YELLOW: "#eab308",
  GREEN: "#22c55e",
};
