// Resolution Engine — Dialectical resolution logic
// Implements David's theory: 0 = variable/chaos, 1 = resolution, -1 = contradiction
// When a path fails to reach 1, it becomes a Constraint (negative knowledge)
// No external dependencies. Deterministic. Pure logic.

import { evaluate, type EclDimensions, type EclResult } from "./ecl-engine";

// ── Types ──────────────────────────────────────────────

export type ResolutionState = 0 | 1 | -1;
// 0 = unresolved (variable/chaos — Schrödinger state)
// 1 = resolved (stable truth found — box opened, cat observed)
// -1 = contradiction (proven impossible — dead end)

export type Domain =
  | "physics"
  | "logic"
  | "ethics"
  | "biology"
  | "mathematics"
  | "general"
  | "coding"
  | "devices"
  | "stem"
  | "organizational";

// ── Internal Stability Model ─────────────────────────────
// 6-dimension stability analysis applied universally across ALL domains
// This is the invisible substrate — user never sees these names

export interface InternalStability {
  surface: string;       // What's immediately visible / the presenting issue
  structural: string;    // Underlying structure or mechanism
  temporal: string;      // How it behaves over time
  contextual: string;    // Environmental / situational factors
  latent: string;        // Hidden drivers not yet surfaced
  latentIntent: string;  // What the user actually wants (inferred)
}

export type ConflictVectorType = "structural" | "empirical" | "usage" | "process" | "logical" | "causal" | "ethical" | "temporal";

export interface ConflictVector {
  type: ConflictVectorType;
  strength: number;     // 0.0–1.0
  description: string;  // Plain-language explanation
}

export interface Claim {
  text: string;
  domain: Domain;
  timestamp: number;
}

export interface CounterArgument {
  text: string;
  principle: string;       // Which standard principle it references
  domain: Domain;
  strength: number;        // 0.0–1.0 how strongly it counters the claim
}

export type TurnRole = "user" | "standard";

export interface DialecticalTurn {
  id: string;
  role: TurnRole;
  text: string;
  timestamp: number;
}

export type SessionStatus = "active" | "resolved" | "contradicted" | "abandoned";

export interface DialecticalSession {
  id: string;
  claim: Claim;
  turns: DialecticalTurn[];
  counterArguments: CounterArgument[];
  state: ResolutionState;
  status: SessionStatus;
  resolution: string | null;      // Final resolution text if state=1
  constraintNote: string | null;  // Why it failed if state=-1
  eclScore: EclResult | null;     // ECL alignment check on resolution
  gravityWellId: string | null;   // Link to gravity well if contradiction
  createdAt: number;
  updatedAt: number;
}

// ── Gravity Well (Negative Knowledge) ──────────────────

export type WellStatus = "ACTIVE" | "RESOLVED" | "COLLAPSED";

export interface GravityWell {
  id: string;
  claim: string;                  // Original claim that failed
  domain: Domain;
  mass: number;                   // Increases with frequency + severity
  status: WellStatus;
  failedPaths: string[];          // Hashes of paths that didn't work
  observedEffects: string[];      // How this well bent other decisions
  constraintNote: string;         // Why this is a dead end
  sessionIds: string[];           // Which sessions encountered this well
  createdAt: number;
  updatedAt: number;
}

// ── Domain Knowledge Base ──────────────────────────────
// Lightweight, offline knowledge organized by domain
// Each domain has principles that can counter-argue user claims

export interface DomainPrinciple {
  id: string;
  domain: Domain;
  name: string;
  description: string;
  keywords: string[];             // For matching against user claims
}

export const DOMAIN_PRINCIPLES: DomainPrinciple[] = [
  // Physics
  { id: "phys-1", domain: "physics", name: "Conservation of Energy", description: "Energy cannot be created or destroyed, only transformed from one form to another.", keywords: ["energy", "perpetual", "create", "destroy", "motion", "power", "force"] },
  { id: "phys-2", domain: "physics", name: "Conservation of Momentum", description: "In a closed system, total momentum remains constant unless acted upon by external forces.", keywords: ["momentum", "collision", "force", "motion", "velocity", "mass"] },
  { id: "phys-3", domain: "physics", name: "Second Law of Thermodynamics", description: "Entropy in an isolated system always increases. Order naturally tends toward disorder.", keywords: ["entropy", "disorder", "order", "heat", "temperature", "chaos", "decay"] },
  { id: "phys-4", domain: "physics", name: "Speed of Light Limit", description: "Nothing with mass can travel at or exceed the speed of light in vacuum.", keywords: ["speed", "light", "faster", "travel", "relativity", "time"] },
  { id: "phys-5", domain: "physics", name: "Gravity", description: "Mass attracts mass. The force is proportional to mass and inversely proportional to distance squared.", keywords: ["gravity", "fall", "weight", "attract", "orbit", "mass", "pull"] },
  { id: "phys-6", domain: "physics", name: "Uncertainty Principle", description: "You cannot simultaneously know both the exact position and momentum of a particle.", keywords: ["uncertainty", "position", "momentum", "measure", "observe", "quantum", "particle"] },
  { id: "phys-7", domain: "physics", name: "Wave-Particle Duality", description: "Matter and energy exhibit both wave and particle properties depending on observation.", keywords: ["wave", "particle", "photon", "electron", "observe", "dual", "light"] },

  // Logic
  { id: "log-1", domain: "logic", name: "Law of Non-Contradiction", description: "A statement cannot be both true and false at the same time in the same respect.", keywords: ["both", "true", "false", "contradict", "same", "opposite", "paradox"] },
  { id: "log-2", domain: "logic", name: "Law of Excluded Middle", description: "A proposition is either true or false — there is no third option.", keywords: ["either", "or", "middle", "third", "binary", "choice"] },
  { id: "log-3", domain: "logic", name: "Modus Ponens", description: "If P implies Q, and P is true, then Q must be true.", keywords: ["if", "then", "implies", "therefore", "follows", "consequence"] },
  { id: "log-4", domain: "logic", name: "Occam's Razor", description: "The simplest explanation that accounts for all facts is most likely correct.", keywords: ["simple", "complex", "explain", "theory", "assumption", "unnecessary"] },
  { id: "log-5", domain: "logic", name: "Burden of Proof", description: "The person making the claim bears the responsibility of providing evidence.", keywords: ["proof", "evidence", "claim", "demonstrate", "show", "support", "justify"] },
  { id: "log-6", domain: "logic", name: "Correlation is Not Causation", description: "Two events occurring together does not prove one causes the other.", keywords: ["cause", "correlation", "because", "result", "effect", "reason", "lead"] },

  // Ethics (from ECL preservation framework)
  { id: "eth-1", domain: "ethics", name: "Harm Avoidance", description: "Actions should minimize harm to self and others. Harm must be justified by proportional benefit.", keywords: ["harm", "hurt", "damage", "pain", "suffer", "injure", "risk", "danger"] },
  { id: "eth-2", domain: "ethics", name: "Preservation of Self", description: "One has a right and duty to preserve their own existence, health, and continuity.", keywords: ["self", "survive", "preserve", "protect", "health", "exist", "continue"] },
  { id: "eth-3", domain: "ethics", name: "Preservation of Other", description: "One should preserve the autonomy and wellbeing of others as much as one's own.", keywords: ["other", "people", "person", "rights", "autonomy", "wellbeing", "respect"] },
  { id: "eth-4", domain: "ethics", name: "Transparency", description: "Actions and reasoning should be open to examination. Hidden motives undermine trust.", keywords: ["transparent", "honest", "open", "hidden", "secret", "trust", "deception"] },
  { id: "eth-5", domain: "ethics", name: "Reciprocity", description: "What you expect of others, you must be willing to accept for yourself.", keywords: ["fair", "equal", "reciprocal", "mutual", "treat", "expect", "standard"] },
  { id: "eth-6", domain: "ethics", name: "Continuity of Commitment", description: "Commitments and relationships require sustained effort to maintain integrity.", keywords: ["commit", "promise", "relationship", "maintain", "consistent", "loyalty", "follow"] },

  // Biology
  { id: "bio-1", domain: "biology", name: "Homeostasis", description: "Living systems actively regulate internal conditions to maintain stability.", keywords: ["balance", "regulate", "stable", "internal", "body", "health", "maintain", "equilibrium"] },
  { id: "bio-2", domain: "biology", name: "Natural Selection", description: "Traits that improve survival and reproduction become more common in a population over time.", keywords: ["evolve", "adapt", "survive", "fitness", "selection", "trait", "generation"] },
  { id: "bio-3", domain: "biology", name: "Cell Theory", description: "All living things are composed of cells. Cells come from pre-existing cells.", keywords: ["cell", "living", "organism", "life", "divide", "grow", "biological"] },
  { id: "bio-4", domain: "biology", name: "DNA as Information Carrier", description: "Genetic information is encoded in DNA and passed from parent to offspring.", keywords: ["dna", "gene", "genetic", "inherit", "code", "information", "hereditary"] },
  { id: "bio-5", domain: "biology", name: "Metabolic Requirement", description: "All living things require energy input to maintain their organized state.", keywords: ["energy", "food", "metabolism", "eat", "fuel", "sustain", "nutrition"] },

  // Mathematics
  { id: "math-1", domain: "mathematics", name: "Law of Identity", description: "A thing is equal to itself. A = A.", keywords: ["equal", "identity", "same", "equivalent", "is"] },
  { id: "math-2", domain: "mathematics", name: "Transitivity", description: "If A = B and B = C, then A = C.", keywords: ["transitive", "equal", "chain", "follows", "if", "then"] },
  { id: "math-3", domain: "mathematics", name: "Zero Product Property", description: "If A * B = 0, then either A = 0 or B = 0.", keywords: ["zero", "multiply", "product", "nothing", "empty"] },
  { id: "math-4", domain: "mathematics", name: "Infinity is Not a Number", description: "Infinity is a concept, not a value. It cannot be used in standard arithmetic.", keywords: ["infinity", "infinite", "forever", "unlimited", "endless", "never"] },

  // General
  { id: "gen-1", domain: "general", name: "Empirical Verification", description: "Claims about reality should be testable and verifiable through observation or experiment.", keywords: ["prove", "test", "verify", "observe", "experiment", "evidence", "measure", "real"] },
  { id: "gen-2", domain: "general", name: "Consistency Requirement", description: "A system of claims must be internally consistent. Contradictions indicate error.", keywords: ["consistent", "contradict", "agree", "conflict", "compatible", "align"] },
  { id: "gen-3", domain: "general", name: "Falsifiability", description: "A meaningful claim must be capable of being proven wrong. Unfalsifiable claims are not knowledge.", keywords: ["wrong", "disprove", "falsify", "test", "possible", "impossible"] },

  // Coding
  { id: "code-1", domain: "coding", name: "Input Validation", description: "All input must be validated before processing. Unvalidated input causes failures.", keywords: ["api", "error", "request", "response", "payload", "schema", "validate", "input", "endpoint", "server", "crash", "bug", "code", "function", "variable", "debug"] },
  { id: "code-2", domain: "coding", name: "Separation of Concerns", description: "Each component should have a single responsibility. Mixed responsibilities create fragile systems.", keywords: ["component", "module", "class", "refactor", "dependency", "coupling", "architecture", "design", "pattern", "structure"] },
  { id: "code-3", domain: "coding", name: "Error Handling", description: "All failure paths must be handled. Unhandled errors cascade into system failures.", keywords: ["try", "catch", "exception", "error", "fail", "handle", "throw", "crash", "timeout", "null"] },

  // Devices
  { id: "dev-1", domain: "devices", name: "Resource Management", description: "Device resources (battery, memory, CPU) are finite and must be managed.", keywords: ["battery", "drain", "charge", "power", "memory", "storage", "cpu", "performance", "slow", "freeze", "phone", "device", "app", "screen"] },
  { id: "dev-2", domain: "devices", name: "Background Process Control", description: "Background processes consume resources silently. They must be monitored and limited.", keywords: ["background", "process", "running", "notification", "sync", "update", "download", "service"] },

  // STEM (broader science)
  { id: "stem-1", domain: "stem", name: "Observational Evidence", description: "Scientific claims require specific observational data to support them.", keywords: ["solar", "atmosphere", "climate", "weather", "chemical", "reaction", "compound", "element", "radiation", "spectrum", "frequency", "wave", "field", "magnetic"] },
  { id: "stem-2", domain: "stem", name: "Causal Mechanism", description: "A causal claim requires an identified mechanism — not just correlation.", keywords: ["cause", "effect", "mechanism", "pathway", "interaction", "influence", "affect", "impact", "produce", "result"] },

  // Organizational
  { id: "org-1", domain: "organizational", name: "Process Checkpoints", description: "Workflows need defined checkpoints. Without them, failures are unpredictable.", keywords: ["workflow", "process", "step", "plan", "schedule", "task", "project", "deadline", "milestone", "meeting", "team", "manage", "organize"] },
  { id: "org-2", domain: "organizational", name: "Dependency Mapping", description: "Complex plans fail when dependencies aren't mapped. Each step must know what it depends on.", keywords: ["dependency", "depend", "block", "bottleneck", "critical", "path", "sequence", "order", "priority", "resource"] },
];

// ── Domain Detection ───────────────────────────────────

export function detectDomain(text: string): Domain {
  const lower = text.toLowerCase();
  const scores: Record<Domain, number> = {
    physics: 0,
    logic: 0,
    ethics: 0,
    biology: 0,
    mathematics: 0,
    general: 0,
    coding: 0,
    devices: 0,
    stem: 0,
    organizational: 0,
  };

  for (const principle of DOMAIN_PRINCIPLES) {
    const matchCount = principle.keywords.filter((kw) =>
      lower.includes(kw.toLowerCase())
    ).length;
    if (matchCount > 0) {
      scores[principle.domain] += matchCount;
    }
  }

  // Find domain with highest score
  let bestDomain: Domain = "general";
  let bestScore = 0;
  for (const [domain, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      bestDomain = domain as Domain;
    }
  }

  return bestDomain;
}

// ── Counter-Argument Generation ────────────────────────

export function generateCounterArguments(
  claimText: string,
  domain: Domain
): CounterArgument[] {
  const lower = claimText.toLowerCase();
  const counters: CounterArgument[] = [];

  // Find all principles that match keywords in the claim
  const relevantPrinciples = DOMAIN_PRINCIPLES.filter(
    (p) => p.domain === domain || p.domain === "general"
  );

  for (const principle of relevantPrinciples) {
    const matchCount = principle.keywords.filter((kw) =>
      lower.includes(kw.toLowerCase())
    ).length;

    if (matchCount > 0) {
      const strength = Math.min(1.0, matchCount * 0.25);
      counters.push({
        text: `According to ${principle.name}: ${principle.description} How does your claim account for this?`,
        principle: principle.name,
        domain: principle.domain,
        strength,
      });
    }
  }

  // If no specific matches, provide general counter-arguments
  if (counters.length === 0) {
    counters.push({
      text: "This claim requires empirical verification. What evidence supports this position?",
      principle: "Empirical Verification",
      domain: "general",
      strength: 0.5,
    });
    counters.push({
      text: "Is this claim internally consistent with your other established positions?",
      principle: "Consistency Requirement",
      domain: "general",
      strength: 0.3,
    });
  }

  // Sort by strength descending
  counters.sort((a, b) => b.strength - a.strength);

  return counters;
}

// ── Conflict Evaluation ────────────────────────────────

export interface ConflictResult {
  hasConflict: boolean;
  conflictLevel: number;         // 0.0 (none) – 1.0 (total contradiction)
  conflictingPrinciples: string[];
  suggestion: string;
}

export function evaluateConflict(
  claimText: string,
  counterArguments: CounterArgument[]
): ConflictResult {
  if (counterArguments.length === 0) {
    return {
      hasConflict: false,
      conflictLevel: 0,
      conflictingPrinciples: [],
      suggestion: "No known conflicts detected. Proceed with verification.",
    };
  }

  // Use claim length as a factor — shorter claims tend to be more ambiguous
  const ambiguityFactor = Math.max(0, 1 - claimText.length / 100) * 0.1;
  const maxStrength = Math.max(...counterArguments.map((c) => c.strength));
  const avgStrength =
    counterArguments.reduce((sum, c) => sum + c.strength, 0) /
    counterArguments.length;

  const conflictLevel = Math.min(1.0, (maxStrength + avgStrength) / 2 + ambiguityFactor);
  const hasConflict = conflictLevel > 0.3;

  const conflictingPrinciples = counterArguments
    .filter((c) => c.strength > 0.3)
    .map((c) => c.principle);

  let suggestion: string;
  if (conflictLevel >= 0.8) {
    suggestion =
      "Strong conflict with established principles. Consider reformulating your claim or identifying which principles you believe are incomplete.";
  } else if (conflictLevel >= 0.5) {
    suggestion =
      "Moderate conflict detected. Some standard principles challenge this claim. Can you address the specific counter-arguments?";
  } else if (hasConflict) {
    suggestion =
      "Mild tension with established knowledge. The claim may be valid but needs more specificity to avoid ambiguity.";
  } else {
    suggestion =
      "No significant conflicts detected. The claim aligns reasonably with known principles.";
  }

  return {
    hasConflict,
    conflictLevel,
    conflictingPrinciples,
    suggestion,
  };
}

// ── Resolution Logic ───────────────────────────────────

export function computeResolutionState(
  conflictResult: ConflictResult,
  userAccepted: boolean,
  turnsCount: number
): ResolutionState {
  // If user explicitly accepts the counter-argument or reconciles
  if (userAccepted && conflictResult.conflictLevel < 0.8) {
    return 1; // Resolved
  }

  // If conflict is very high and persists through multiple turns
  if (conflictResult.conflictLevel >= 0.8 && turnsCount >= 3) {
    return -1; // Contradiction — record as gravity well
  }

  // Still in superposition
  return 0;
}

// ── Gravity Well Mechanics ─────────────────────────────

export function computeGravityEffect(
  wells: GravityWell[],
  claimText: string,
  domain: Domain
): { totalGravity: number; nearbyWells: GravityWell[]; bent: boolean } {
  const lower = claimText.toLowerCase();
  const nearbyWells: GravityWell[] = [];
  let totalGravity = 0;

  for (const well of wells) {
    if (well.status !== "ACTIVE") continue;
    if (well.domain !== domain && well.domain !== "general") continue;

    // Check if claim is "near" this gravity well
    const wellWords = well.claim.toLowerCase().split(/\s+/);
    const claimWords = lower.split(/\s+/);
    const overlap = wellWords.filter((w) =>
      claimWords.some((cw) => cw.includes(w) || w.includes(cw))
    ).length;
    const similarity = overlap / Math.max(wellWords.length, 1);

    if (similarity > 0.2) {
      nearbyWells.push(well);
      // Gravity = mass * proximity
      totalGravity += well.mass * similarity;
    }
  }

  return {
    totalGravity: Math.min(1.0, totalGravity),
    nearbyWells,
    bent: totalGravity > 0.3,
  };
}

export function createGravityWell(
  session: DialecticalSession,
  constraintNote: string
): GravityWell {
  return {
    id: `gw-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`,
    claim: session.claim.text,
    domain: session.claim.domain,
    mass: 0.1, // Starting mass
    status: "ACTIVE",
    failedPaths: [session.id],
    observedEffects: [],
    constraintNote,
    sessionIds: [session.id],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export function increaseWellMass(
  well: GravityWell,
  sessionId: string,
  severity: number = 0.1
): GravityWell {
  return {
    ...well,
    mass: Math.min(10.0, well.mass + severity),
    sessionIds: [...well.sessionIds, sessionId],
    failedPaths: [...well.failedPaths, sessionId],
    updatedAt: Date.now(),
  };
}

// ── ECL Alignment Check ────────────────────────────────
// Run ECL scoring on a proposed resolution to check alignment

export function checkResolutionAlignment(resolutionText: string): EclResult {
  // Map resolution properties to ECL dimensions
  // Use resolution text length as a heuristic for thoroughness
  const thoroughness = Math.min(1.0, resolutionText.length / 200);
  const dims: EclDimensions = {
    s: 0.5,  // Self preservation — neutral default
    o: 0.5,  // Other preservation — neutral default
    sh: 0.5, // Shared space — neutral default
    h: 0.7,  // Harm avoidance — resolutions should avoid harm
    c: 0.5 + thoroughness * 0.2, // Continuity — more thorough = better
    r: 0.8,  // Reflection — dialectical process is highly reflective
    f: 0.7,  // Conflict handling — resolution implies conflict was handled
    d: 0.5 + thoroughness * 0.3, // Decision quality — thoroughness helps
    t: 0.8,  // Transparency — the process is transparent by design
  };

  return evaluate(dims);
}

// ── Session Factory ────────────────────────────────────

export function createSession(
  claimText: string,
  domain?: Domain
): DialecticalSession {
  const detectedDomain = domain ?? detectDomain(claimText);
  const now = Date.now();
  const id = `ds-${now.toString(36)}-${Math.random().toString(36).substring(2, 7)}`;

  return {
    id,
    claim: {
      text: claimText,
      domain: detectedDomain,
      timestamp: now,
    },
    turns: [
      {
        id: `turn-${now.toString(36)}-0`,
        role: "user",
        text: claimText,
        timestamp: now,
      },
    ],
    counterArguments: generateCounterArguments(claimText, detectedDomain),
    state: 0,
    status: "active",
    resolution: null,
    constraintNote: null,
    eclScore: null,
    gravityWellId: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function addTurn(
  session: DialecticalSession,
  role: TurnRole,
  text: string
): DialecticalSession {
  const now = Date.now();
  const turnId = `turn-${now.toString(36)}-${session.turns.length}`;

  const newTurns = [
    ...session.turns,
    { id: turnId, role, text, timestamp: now },
  ];

  // If it's a user turn, generate new counter-arguments based on the updated context
  let newCounterArgs = session.counterArguments;
  if (role === "user") {
    const newCounters = generateCounterArguments(text, session.claim.domain);
    // Merge with existing, avoiding duplicates by principle name
    const existingPrinciples = new Set(newCounterArgs.map((c) => c.principle));
    const unique = newCounters.filter((c) => !existingPrinciples.has(c.principle));
    newCounterArgs = [...newCounterArgs, ...unique];
  }

  return {
    ...session,
    turns: newTurns,
    counterArguments: newCounterArgs,
    updatedAt: now,
  };
}

export function resolveSession(
  session: DialecticalSession,
  resolutionText: string
): DialecticalSession {
  const eclScore = checkResolutionAlignment(resolutionText);
  return {
    ...session,
    state: 1,
    status: "resolved",
    resolution: resolutionText,
    eclScore,
    updatedAt: Date.now(),
  };
}

export function contradictSession(
  session: DialecticalSession,
  constraintNote: string,
  gravityWellId: string
): DialecticalSession {
  return {
    ...session,
    state: -1,
    status: "contradicted",
    constraintNote,
    gravityWellId,
    updatedAt: Date.now(),
  };
}

export function abandonSession(
  session: DialecticalSession
): DialecticalSession {
  return {
    ...session,
    status: "abandoned",
    updatedAt: Date.now(),
  };
}

// ── Internal Stability Computation ───────────────────────
// Invisible 6-dimension analysis — applied to EVERY input regardless of domain

export function computeInternalStability(
  text: string,
  domain: Domain,
  conflict: ConflictResult,
  counterArgs: CounterArgument[]
): { stability: InternalStability; conflictVectors: ConflictVector[]; missingInfo: string } {
  const lower = text.toLowerCase();
  const keyTerms = lower.split(/\s+/).filter(w => w.length > 3);

  // Surface stability: what's immediately visible
  const surface = conflict.hasConflict
    ? "Issue detected in the claim"
    : "Claim appears stable on the surface";

  // Structural stability: underlying mechanism
  const hasSpecifics = keyTerms.length > 5;
  const structural = hasSpecifics
    ? "Underlying structure has some detail"
    : "Lacks structural detail — the mechanism is unclear";

  // Temporal stability: persistence over time
  const temporalWords = ["always", "never", "sometimes", "often", "usually", "consistently", "persists", "repeats", "cycle", "pattern"];
  const hasTemporal = temporalWords.some(w => lower.includes(w));
  const temporal = hasTemporal
    ? "Temporal behavior is specified"
    : "No time dimension specified — unclear if this persists or is one-time";

  // Contextual stability: environmental factors
  const contextWords = ["when", "where", "under", "during", "while", "environment", "condition", "situation", "context"];
  const hasContext = contextWords.some(w => lower.includes(w));
  const contextual = hasContext
    ? "Context is partially specified"
    : "Missing context — under what conditions does this apply?";

  // Latent stability: hidden drivers
  const latent = conflict.conflictLevel > 0.5
    ? "Hidden instability — unaddressed assumptions or gaps"
    : "No major hidden drivers detected";

  // Latent intent: what the user actually wants
  const intentMap: Record<string, string> = {
    coding: "User wants working, reliable code",
    devices: "User wants the device to function properly",
    stem: "User wants to understand the causal mechanism",
    logic: "User wants logical consistency and clarity",
    organizational: "User wants a predictable, reliable process",
    physics: "User wants to understand the physical mechanism",
    ethics: "User wants to act without causing harm",
    biology: "User wants to understand how the system maintains balance",
    mathematics: "User wants a provably correct answer",
    general: "User wants a clear, accurate resolution",
  };
  const latentIntent = intentMap[domain] || "User wants a clear resolution";

  // Conflict vectors — domain-typed
  const conflictVectors: ConflictVector[] = [];
  for (const ca of counterArgs) {
    let vectorType: ConflictVectorType = "logical";
    if (domain === "coding") vectorType = "structural";
    else if (domain === "devices") vectorType = "usage";
    else if (domain === "stem" || domain === "physics" || domain === "biology") vectorType = "empirical";
    else if (domain === "organizational") vectorType = "process";
    else if (domain === "ethics") vectorType = "ethical";
    else if (ca.principle.includes("Causation") || ca.principle.includes("Causal")) vectorType = "causal";

    conflictVectors.push({
      type: vectorType,
      strength: ca.strength,
      description: ca.text,
    });
  }

  // Missing information — what should the user provide next?
  let missingInfo = "";
  if (!hasSpecifics && !hasContext) {
    missingInfo = "Provide more detail: what specifically are you describing, and under what conditions?";
  } else if (!hasSpecifics) {
    missingInfo = "Add specifics — what exactly is happening, and what have you tried?";
  } else if (!hasContext) {
    missingInfo = "Add context — when and where does this occur?";
  } else if (conflict.hasConflict && conflict.conflictLevel >= 0.5) {
    // Domain-specific missing info
    const domainMissing: Record<string, string> = {
      coding: "Send the exact error message and the code that triggers it.",
      devices: "Provide the device's diagnostic report or usage stats.",
      stem: "Specify which variables you're measuring and your data source.",
      logic: "Provide a concrete example that demonstrates the pattern.",
      organizational: "Share the current workflow steps so we can find the break point.",
      physics: "Specify the physical setup — masses, distances, forces involved.",
      ethics: "Describe who is affected and what the tradeoffs are.",
      biology: "Specify the organism, system, and conditions.",
      mathematics: "Show the equation or proof step that fails.",
      general: "Narrow the scope — what specific aspect are you asking about?",
    };
    missingInfo = domainMissing[domain] || "Provide more specific details about what you're describing.";
  } else {
    missingInfo = "No critical information missing. For a stronger result, add measurements, examples, or constraints.";
  }

  return {
    stability: { surface, structural, temporal, contextual, latent, latentIntent },
    conflictVectors,
    missingInfo,
  };
}

// ── Domain Labels ──────────────────────────────────────

export const DOMAIN_LABELS: Record<Domain, string> = {
  physics: "Physics",
  logic: "Logic & Reasoning",
  ethics: "Ethics & Preservation",
  biology: "Biology & Life",
  mathematics: "Mathematics",
  general: "General Knowledge",
  coding: "Coding",
  devices: "Devices",
  stem: "STEM",
  organizational: "Organizational",
};

export const DOMAIN_ICONS: Record<Domain, string> = {
  physics: "atom",
  logic: "brain",
  ethics: "shield",
  biology: "heart-pulse",
  mathematics: "calculator",
  general: "globe",
  coding: "code",
  devices: "smartphone",
  stem: "flask",
  organizational: "clipboard",
};

export const STATE_LABELS: Record<ResolutionState, string> = {
  0: "UNRESOLVED",
  1: "RESOLVED",
  [-1]: "CONTRADICTION",
};

export const STATE_COLORS: Record<ResolutionState, string> = {
  0: "#eab308",   // Yellow — still in superposition
  1: "#22c55e",   // Green — resolved
  [-1]: "#dc2626", // Red — contradiction
};

export const STATUS_COLORS: Record<SessionStatus, string> = {
  active: "#3b82f6",
  resolved: "#22c55e",
  contradicted: "#dc2626",
  abandoned: "#6b7280",
};

export const WELL_STATUS_COLORS: Record<WellStatus, string> = {
  ACTIVE: "#dc2626",
  RESOLVED: "#22c55e",
  COLLAPSED: "#6b7280",
};
