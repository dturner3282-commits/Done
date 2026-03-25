import { useState, useEffect, useCallback } from "react";
import {
  type StabilityProfile,
  type ProfileMetrics,
  type SelfStateSnapshot,
  type InternalSignals,
  type ModelInputs,
  type SystemCapability,
  METRIC_LABELS,
  METRIC_DESCRIPTIONS,
  METRIC_KEYS,
  SHAPE_DESCRIPTIONS,
  DEFAULT_METRICS,
  EMPTY_SELF_STATE,
  EMPTY_SIGNALS,
  EMPTY_MODEL_INPUTS,
  buildProfile,
  getCapabilitiesByCategory,
} from "./lib/profiler-engine";
import {
  saveProfile,
  getAllProfiles,
  deleteProfile,
  exportProfileAsJSON,
} from "./lib/profiler-storage";
import {
  User,
  Sliders,
  Radio,
  Target,
  Fingerprint,
  Wrench,
  History,
  Trash2,
  ChevronRight,
  ChevronDown,
  Download,
  Plus,
  Eye,
} from "lucide-react";

// ── Types ──────────────────────────────────────────────
type PScreen =
  | "home"
  | "step1-self"
  | "step2-metrics"
  | "step3-signals"
  | "step4-model"
  | "result"
  | "profiles"
  | "profile-detail"
  | "capabilities";

// ── Helpers ────────────────────────────────────────────
function formatDate(ts: number): string {
  return new Date(ts).toLocaleString();
}

function metricColor(value: number): string {
  if (value >= 7) return "#22c55e";
  if (value >= 4) return "#eab308";
  return "#dc2626";
}

function fpBarColor(value: number, inverted: boolean = false): string {
  const v = inverted ? 1 - value : value;
  if (v >= 0.6) return "#22c55e";
  if (v >= 0.35) return "#eab308";
  return "#dc2626";
}

// ── Main Component ─────────────────────────────────────
export default function ProfilerApp() {
  // Main profiler component
  const [screen, setScreen] = useState<PScreen>("home");
  const [profiles, setProfiles] = useState<StabilityProfile[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<StabilityProfile | null>(null);

  // Wizard state
  const [profileName, setProfileName] = useState("");
  const [selfState, setSelfState] = useState<SelfStateSnapshot>({ ...EMPTY_SELF_STATE });
  const [metrics, setMetrics] = useState<ProfileMetrics>({ ...DEFAULT_METRICS });
  const [signals, setSignals] = useState<InternalSignals>({ ...EMPTY_SIGNALS });
  const [modelInputs, setModelInputs] = useState<ModelInputs>({ ...EMPTY_MODEL_INPUTS });
  const [builtProfile, setBuiltProfile] = useState<StabilityProfile | null>(null);

  const loadProfiles = useCallback(async () => {
    const p = await getAllProfiles();
    setProfiles(p);
  }, []);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  // ── Navigation ──
  function goHome() {
    setScreen("home");
  }

  function startNewProfile() {
    setProfileName("");
    setSelfState({ ...EMPTY_SELF_STATE });
    setMetrics({ ...DEFAULT_METRICS });
    setSignals({ ...EMPTY_SIGNALS });
    setModelInputs({ ...EMPTY_MODEL_INPUTS });
    setBuiltProfile(null);
    setScreen("step1-self");
  }

  function goProfiles() {
    loadProfiles();
    setScreen("profiles");
  }

  function goCapabilities() {
    setScreen("capabilities");
  }

  function goProfileDetail(profile: StabilityProfile) {
    setSelectedProfile(profile);
    setScreen("profile-detail");
  }

  // ── Actions ──
  async function handleBuildProfile() {
    const name = profileName.trim() || `Profile ${new Date().toLocaleDateString()}`;
    const profile = buildProfile(name, selfState, metrics, signals, modelInputs);
    await saveProfile(profile);
    setBuiltProfile(profile);
    setScreen("result");
    await loadProfiles();
  }

  async function handleDeleteProfile(id: string) {
    await deleteProfile(id);
    await loadProfiles();
    if (selectedProfile?.id === id) {
      setScreen("profiles");
    }
  }

  async function handleExportProfile(id: string) {
    const json = await exportProfileAsJSON(id);
    if (json) {
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `loom-profile-${id}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  }

  // ── Render ──
  return (
    <div className="flex-1 overflow-y-auto">
      {screen === "home" && (
        <HomeScreen
          profileCount={profiles.length}
          onNewProfile={startNewProfile}
          onViewProfiles={goProfiles}
          onViewCapabilities={goCapabilities}
        />
      )}
      {screen === "step1-self" && (
        <Step1SelfState
          profileName={profileName}
          setProfileName={setProfileName}
          selfState={selfState}
          setSelfState={setSelfState}
          onNext={() => setScreen("step2-metrics")}
          onBack={goHome}
        />
      )}
      {screen === "step2-metrics" && (
        <Step2Metrics
          metrics={metrics}
          setMetrics={setMetrics}
          onNext={() => setScreen("step3-signals")}
          onBack={() => setScreen("step1-self")}
        />
      )}
      {screen === "step3-signals" && (
        <Step3Signals
          signals={signals}
          setSignals={setSignals}
          onNext={() => setScreen("step4-model")}
          onBack={() => setScreen("step2-metrics")}
        />
      )}
      {screen === "step4-model" && (
        <Step4Model
          modelInputs={modelInputs}
          setModelInputs={setModelInputs}
          onBuild={handleBuildProfile}
          onBack={() => setScreen("step3-signals")}
        />
      )}
      {screen === "result" && builtProfile && (
        <ResultScreen
          profile={builtProfile}
          onHome={goHome}
          onProfiles={goProfiles}
          onExport={() => handleExportProfile(builtProfile.id)}
        />
      )}
      {screen === "profiles" && (
        <ProfilesScreen
          profiles={profiles}
          onSelect={goProfileDetail}
          onNew={startNewProfile}
          onDelete={handleDeleteProfile}
        />
      )}
      {screen === "profile-detail" && selectedProfile && (
        <ProfileDetailScreen
          profile={selectedProfile}
          onBack={goProfiles}
          onDelete={handleDeleteProfile}
          onExport={() => handleExportProfile(selectedProfile.id)}
        />
      )}
      {screen === "capabilities" && (
        <CapabilitiesScreen onBack={goHome} />
      )}

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-gray-900 border-t border-gray-800 px-2 py-2 flex justify-around">
        <button
          onClick={goHome}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded transition-colors ${
            screen === "home" || screen.startsWith("step") || screen === "result"
              ? "text-amber-400"
              : "text-gray-500"
          }`}
        >
          <Fingerprint size={18} />
          <span className="text-xs">Profiler</span>
        </button>
        <button
          onClick={goProfiles}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded transition-colors ${
            screen === "profiles" || screen === "profile-detail"
              ? "text-amber-400"
              : "text-gray-500"
          }`}
        >
          <History size={18} />
          <span className="text-xs">Profiles ({profiles.length})</span>
        </button>
        <button
          onClick={goCapabilities}
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded transition-colors ${
            screen === "capabilities" ? "text-amber-400" : "text-gray-500"
          }`}
        >
          <Wrench size={18} />
          <span className="text-xs">System</span>
        </button>
      </nav>
    </div>
  );
}

// ── Screen: Home ───────────────────────────────────────
function HomeScreen({
  profileCount,
  onNewProfile,
  onViewProfiles,
  onViewCapabilities,
}: {
  profileCount: number;
  onNewProfile: () => void;
  onViewProfiles: () => void;
  onViewCapabilities: () => void;
}) {
  return (
    <div className="p-4 max-w-lg mx-auto pb-20">
      <div className="mt-6 mb-6">
        <h2 className="text-lg font-semibold text-amber-400 mb-1">INTERNAL STABILITY PROFILER</h2>
        <p className="text-sm text-gray-500">
          Build a baseline fingerprint of your internal stability. The system maps your current state
          across 12 dimensions, computes your stability fingerprint, and classifies your profile shape.
          All data stays on your device.
        </p>
      </div>

      {/* New Profile CTA */}
      <button
        onClick={onNewProfile}
        className="w-full bg-amber-600 hover:bg-amber-500 text-white font-semibold py-4 rounded-lg transition-colors flex items-center justify-center gap-2 mb-4"
      >
        <Plus size={18} />
        Build New Profile
      </button>

      {/* Quick Links */}
      <div className="space-y-3">
        {profileCount > 0 && (
          <button
            onClick={onViewProfiles}
            className="w-full bg-gray-800 hover:bg-gray-700 text-gray-200 py-3 rounded-lg transition-colors flex items-center justify-between px-4"
          >
            <div className="flex items-center gap-2">
              <History size={16} className="text-amber-400" />
              <span className="text-sm font-medium">Saved Profiles ({profileCount})</span>
            </div>
            <ChevronRight size={16} className="text-gray-500" />
          </button>
        )}

        <button
          onClick={onViewCapabilities}
          className="w-full bg-gray-800 hover:bg-gray-700 text-gray-200 py-3 rounded-lg transition-colors flex items-center justify-between px-4"
        >
          <div className="flex items-center gap-2">
            <Wrench size={16} className="text-amber-400" />
            <span className="text-sm font-medium">System Capabilities</span>
          </div>
          <ChevronRight size={16} className="text-gray-500" />
        </button>
      </div>

      {/* How It Works */}
      <div className="mt-6 p-4 bg-gray-900 rounded-lg border border-gray-800">
        <h3 className="text-sm font-semibold text-gray-400 mb-3">THE PROFILING PROCESS</h3>
        <div className="space-y-2 text-xs text-gray-500">
          <div className="flex items-start gap-2">
            <span className="text-amber-400 font-bold shrink-0">1.</span>
            <div><span className="text-gray-300 font-medium">Self-State Snapshot</span> — Describe your current internal state in your own words</div>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-amber-400 font-bold shrink-0">2.</span>
            <div><span className="text-gray-300 font-medium">Numeric Metrics</span> — Rate 12 stability dimensions from 0-10</div>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-amber-400 font-bold shrink-0">3.</span>
            <div><span className="text-gray-300 font-medium">Internal Signals</span> — Map strong/weak signals, conflicts, and patterns</div>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-amber-400 font-bold shrink-0">4.</span>
            <div><span className="text-gray-300 font-medium">Model Inputs</span> — Define fears, hopes, and alignment boundaries</div>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-amber-400 font-bold shrink-0">=</span>
            <div><span className="text-gray-300 font-medium">Fingerprint</span> — System computes your stability core, drift signature, pressure curve, coherence pattern, noise map, agency profile, and shape classification</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Screen: Step 1 — Self-State Snapshot ───────────────
function Step1SelfState({
  profileName,
  setProfileName,
  selfState,
  setSelfState,
  onNext,
  onBack,
}: {
  profileName: string;
  setProfileName: (v: string) => void;
  selfState: SelfStateSnapshot;
  setSelfState: (v: SelfStateSnapshot) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  function updateField(field: keyof SelfStateSnapshot, value: string) {
    setSelfState({ ...selfState, [field]: value });
  }

  return (
    <div className="p-4 max-w-lg mx-auto pb-20">
      <div className="flex items-center justify-between mt-4 mb-4">
        <div>
          <h2 className="text-base font-semibold text-amber-400 flex items-center gap-2">
            <User size={18} />
            STEP 1: SELF-STATE SNAPSHOT
          </h2>
          <p className="text-xs text-gray-500 mt-1">Your words. No interpretation. Just capture.</p>
        </div>
        <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-300 underline">
          Back
        </button>
      </div>

      <div className="space-y-4">
        {/* Profile Name */}
        <div>
          <label className="block text-xs font-semibold text-gray-400 mb-1">PROFILE NAME (optional)</label>
          <input
            type="text"
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 text-sm"
            placeholder="e.g., Tyler - March 2026"
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
          />
        </div>

        {/* Internal State */}
        <div>
          <label className="block text-xs font-semibold text-gray-400 mb-1">
            Describe your current internal state (3-5 sentences)
          </label>
          <textarea
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-none text-sm"
            rows={4}
            placeholder="How do you feel right now? What's going on internally?"
            value={selfState.internalState}
            onChange={(e) => updateField("internalState", e.target.value)}
          />
        </div>

        {/* Stable */}
        <div>
          <label className="block text-xs font-semibold text-gray-400 mb-1">
            What feels stable right now?
          </label>
          <textarea
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-none text-sm"
            rows={2}
            placeholder="What's solid, grounded, reliable..."
            value={selfState.stableElements}
            onChange={(e) => updateField("stableElements", e.target.value)}
          />
        </div>

        {/* Unstable */}
        <div>
          <label className="block text-xs font-semibold text-gray-400 mb-1">
            What feels unstable or uncertain?
          </label>
          <textarea
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-none text-sm"
            rows={2}
            placeholder="What's shaky, unclear, changing..."
            value={selfState.unstableElements}
            onChange={(e) => updateField("unstableElements", e.target.value)}
          />
        </div>

        {/* Pressures */}
        <div>
          <label className="block text-xs font-semibold text-gray-400 mb-1">
            What pressures or constraints are active?
          </label>
          <textarea
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-none text-sm"
            rows={2}
            placeholder="Deadlines, obligations, health, money, relationships..."
            value={selfState.activePressures}
            onChange={(e) => updateField("activePressures", e.target.value)}
          />
        </div>

        {/* Optimizing For */}
        <div>
          <label className="block text-xs font-semibold text-gray-400 mb-1">
            What are you trying to optimize for?
          </label>
          <textarea
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-none text-sm"
            rows={2}
            placeholder="What outcome or state are you working toward?"
            value={selfState.optimizingFor}
            onChange={(e) => updateField("optimizingFor", e.target.value)}
          />
        </div>
      </div>

      <button
        onClick={onNext}
        className="mt-6 w-full bg-amber-600 hover:bg-amber-500 text-white font-semibold py-3 rounded-lg transition-colors"
      >
        Next: Numeric Metrics
      </button>
    </div>
  );
}

// ── Screen: Step 2 — Numeric Metrics ───────────────────
function Step2Metrics({
  metrics,
  setMetrics,
  onNext,
  onBack,
}: {
  metrics: ProfileMetrics;
  setMetrics: (v: ProfileMetrics) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  function setMetric(key: keyof ProfileMetrics, value: number) {
    setMetrics({ ...metrics, [key]: value });
  }

  return (
    <div className="p-4 max-w-lg mx-auto pb-20">
      <div className="flex items-center justify-between mt-4 mb-4">
        <div>
          <h2 className="text-base font-semibold text-amber-400 flex items-center gap-2">
            <Sliders size={18} />
            STEP 2: NUMERIC METRICS
          </h2>
          <p className="text-xs text-gray-500 mt-1">Rate each dimension 0-10. Be honest, not aspirational.</p>
        </div>
        <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-300 underline">
          Back
        </button>
      </div>

      <div className="space-y-4">
        {METRIC_KEYS.map((key) => (
          <div key={key} className="bg-gray-900 rounded-lg p-3 border border-gray-800">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm font-semibold text-gray-200">
                {METRIC_LABELS[key]}
              </span>
              <span
                className="text-lg font-bold font-mono w-8 text-right"
                style={{ color: metricColor(metrics[key]) }}
              >
                {metrics[key]}
              </span>
            </div>
            <p className="text-xs text-gray-500 mb-2">{METRIC_DESCRIPTIONS[key]}</p>
            <input
              type="range"
              min={0}
              max={10}
              step={1}
              value={metrics[key]}
              onChange={(e) => setMetric(key, parseInt(e.target.value))}
              className="w-full accent-amber-500"
            />
            <div className="flex justify-between text-xs text-gray-600 mt-0.5">
              <span>0</span>
              <span>5</span>
              <span>10</span>
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={onNext}
        className="mt-6 w-full bg-amber-600 hover:bg-amber-500 text-white font-semibold py-3 rounded-lg transition-colors"
      >
        Next: Internal Signals
      </button>
    </div>
  );
}

// ── Screen: Step 3 — Internal Signals ──────────────────
function Step3Signals({
  signals,
  setSignals,
  onNext,
  onBack,
}: {
  signals: InternalSignals;
  setSignals: (v: InternalSignals) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  function updateField(field: keyof InternalSignals, value: string) {
    setSignals({ ...signals, [field]: value });
  }

  return (
    <div className="p-4 max-w-lg mx-auto pb-20">
      <div className="flex items-center justify-between mt-4 mb-4">
        <div>
          <h2 className="text-base font-semibold text-amber-400 flex items-center gap-2">
            <Radio size={18} />
            STEP 3: INTERNAL SIGNALS
          </h2>
          <p className="text-xs text-gray-500 mt-1">What signals are you receiving from yourself?</p>
        </div>
        <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-300 underline">
          Back
        </button>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-green-400 mb-1">
            Signals that feel STRONG
          </label>
          <textarea
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-none text-sm"
            rows={3}
            placeholder="What internal signals are loud, clear, persistent..."
            value={signals.strongSignals}
            onChange={(e) => updateField("strongSignals", e.target.value)}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-red-400 mb-1">
            Signals that feel WEAK
          </label>
          <textarea
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-none text-sm"
            rows={3}
            placeholder="What signals are faint, uncertain, easy to ignore..."
            value={signals.weakSignals}
            onChange={(e) => updateField("weakSignals", e.target.value)}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-yellow-400 mb-1">
            Conflicts or contradictions
          </label>
          <textarea
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-none text-sm"
            rows={3}
            placeholder="Where do your signals disagree? What feels contradictory?"
            value={signals.conflicts}
            onChange={(e) => updateField("conflicts", e.target.value)}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-blue-400 mb-1">
            Patterns you notice in yourself
          </label>
          <textarea
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-none text-sm"
            rows={3}
            placeholder="Recurring behaviors, reactions, tendencies..."
            value={signals.patterns}
            onChange={(e) => updateField("patterns", e.target.value)}
          />
        </div>
      </div>

      <button
        onClick={onNext}
        className="mt-6 w-full bg-amber-600 hover:bg-amber-500 text-white font-semibold py-3 rounded-lg transition-colors"
      >
        Next: Model Inputs
      </button>
    </div>
  );
}

// ── Screen: Step 4 — Model Inputs ──────────────────────
function Step4Model({
  modelInputs,
  setModelInputs,
  onBuild,
  onBack,
}: {
  modelInputs: ModelInputs;
  setModelInputs: (v: ModelInputs) => void;
  onBuild: () => void;
  onBack: () => void;
}) {
  function updateField(field: keyof ModelInputs, value: string) {
    setModelInputs({ ...modelInputs, [field]: value });
  }

  return (
    <div className="p-4 max-w-lg mx-auto pb-20">
      <div className="flex items-center justify-between mt-4 mb-4">
        <div>
          <h2 className="text-base font-semibold text-amber-400 flex items-center gap-2">
            <Target size={18} />
            STEP 4: MODEL INPUTS
          </h2>
          <p className="text-xs text-gray-500 mt-1">Define the boundaries of your internal model.</p>
        </div>
        <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-300 underline">
          Back
        </button>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-red-400 mb-1">
            What are you afraid might happen?
          </label>
          <textarea
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-none text-sm"
            rows={3}
            placeholder="The worst case scenario you're trying to avoid..."
            value={modelInputs.afraid}
            onChange={(e) => updateField("afraid", e.target.value)}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-green-400 mb-1">
            What do you hope will happen?
          </label>
          <textarea
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-none text-sm"
            rows={3}
            placeholder="The best case outcome you're working toward..."
            value={modelInputs.hope}
            onChange={(e) => updateField("hope", e.target.value)}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-emerald-400 mb-1">
            What outcome would feel &quot;aligned&quot;?
          </label>
          <textarea
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-none text-sm"
            rows={3}
            placeholder="When would you feel like things are on the right track?"
            value={modelInputs.aligned}
            onChange={(e) => updateField("aligned", e.target.value)}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-orange-400 mb-1">
            What outcome would feel &quot;misaligned&quot;?
          </label>
          <textarea
            className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 resize-none text-sm"
            rows={3}
            placeholder="When would you feel like something went wrong?"
            value={modelInputs.misaligned}
            onChange={(e) => updateField("misaligned", e.target.value)}
          />
        </div>
      </div>

      <button
        onClick={onBuild}
        className="mt-6 w-full bg-amber-600 hover:bg-amber-500 text-white font-semibold py-4 rounded-lg transition-colors text-lg"
      >
        Build Stability Profile
      </button>
    </div>
  );
}

// ── Screen: Result (Fingerprint Output) ────────────────
function ResultScreen({
  profile,
  onHome,
  onProfiles,
  onExport,
}: {
  profile: StabilityProfile;
  onHome: () => void;
  onProfiles: () => void;
  onExport: () => void;
}) {
  const fp = profile.fingerprint;
  const nv = profile.normalizedVector;

  return (
    <div className="p-4 max-w-lg mx-auto pb-20">
      <div className="mt-4 mb-4">
        <h2 className="text-base font-semibold text-amber-400 flex items-center gap-2">
          <Fingerprint size={18} />
          STABILITY FINGERPRINT
        </h2>
        <p className="text-xs text-gray-500 mt-1">{profile.name} — {formatDate(profile.createdAt)}</p>
      </div>

      {/* Shape Classification */}
      <div className="bg-amber-950/50 border border-amber-800 rounded-lg p-4 mb-4">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-2xl font-bold text-amber-400">{profile.shape}</span>
        </div>
        <p className="text-sm text-amber-200/80">{SHAPE_DESCRIPTIONS[profile.shape]}</p>
      </div>

      {/* Fingerprint Bars */}
      <div className="bg-gray-900 rounded-lg p-4 border border-gray-800 mb-4">
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">FINGERPRINT COMPONENTS</h3>
        <div className="space-y-3">
          <FingerprintBar label="Stability Core" value={fp.stabilityCore} description="S + Self-Trust + Resilience" />
          <FingerprintBar label="Drift Signature" value={fp.driftSignature} inverted description="Drift x Noise" />
          <FingerprintBar label="Pressure Curve" value={fp.pressureCurve} inverted description="Pressure x Emotional Load" />
          <FingerprintBar label="Coherence Pattern" value={fp.coherencePattern} description="Coherence x Clarity" />
          <FingerprintBar label="Noise Map" value={fp.noiseMap} inverted description="Noise x Uncertainty" />
          <FingerprintBar label="Agency Profile" value={fp.agencyProfile} description="Agency x Motivation" />
        </div>
      </div>

      {/* Normalized Vector */}
      <div className="bg-gray-900 rounded-lg p-4 border border-gray-800 mb-4">
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">NORMALIZED VECTOR (0-1)</h3>
        <div className="grid grid-cols-4 gap-2">
          {METRIC_KEYS.map((key) => (
            <div key={key} className="text-center bg-gray-800 rounded p-2">
              <div className="text-xs text-gray-500">{key}</div>
              <div
                className="text-sm font-bold font-mono"
                style={{ color: metricColor(nv[key] * 10) }}
              >
                {nv[key].toFixed(2)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Summary */}
      <div className="bg-gray-900 rounded-lg p-4 border border-gray-800 mb-4">
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">SUMMARY</h3>
        <p className="text-sm text-gray-300">{profile.summary}</p>
      </div>

      {/* Actions */}
      <div className="space-y-2">
        <button
          onClick={onExport}
          className="w-full bg-gray-800 hover:bg-gray-700 text-gray-200 py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2 text-sm"
        >
          <Download size={14} />
          Export as JSON
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onHome}
            className="bg-gray-800 hover:bg-gray-700 text-gray-300 py-2.5 rounded-lg transition-colors text-sm"
          >
            New Profile
          </button>
          <button
            onClick={onProfiles}
            className="bg-amber-700 hover:bg-amber-600 text-white py-2.5 rounded-lg transition-colors text-sm"
          >
            View All Profiles
          </button>
        </div>
      </div>
    </div>
  );
}

function FingerprintBar({
  label,
  value,
  inverted = false,
  description,
}: {
  label: string;
  value: number;
  inverted?: boolean;
  description: string;
}) {
  const pct = Math.min(100, Math.max(0, value * 100));
  const color = fpBarColor(value, inverted);

  return (
    <div>
      <div className="flex items-center justify-between mb-0.5">
        <span className="text-xs font-medium text-gray-300">{label}</span>
        <span className="text-xs font-mono" style={{ color }}>
          {value.toFixed(2)}
        </span>
      </div>
      <div className="text-xs text-gray-600 mb-1">{description}</div>
      <div className="w-full bg-gray-800 rounded-full h-2">
        <div
          className="h-2 rounded-full transition-all"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

// ── Screen: Profiles List ──────────────────────────────
function ProfilesScreen({
  profiles,
  onSelect,
  onNew,
  onDelete,
}: {
  profiles: StabilityProfile[];
  onSelect: (p: StabilityProfile) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="p-4 max-w-lg mx-auto pb-20">
      <div className="flex items-center justify-between mt-4 mb-4">
        <h2 className="text-base font-semibold text-amber-400">SAVED PROFILES</h2>
        <button
          onClick={onNew}
          className="flex items-center gap-1 px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded text-sm font-medium transition-colors"
        >
          <Plus size={14} />
          New
        </button>
      </div>

      {profiles.length === 0 ? (
        <div className="text-center py-12">
          <Fingerprint size={48} className="mx-auto text-gray-700 mb-3" />
          <p className="text-gray-500 text-sm">No profiles yet</p>
          <p className="text-gray-600 text-xs mt-1">Build your first stability fingerprint</p>
        </div>
      ) : (
        <div className="space-y-2">
          {profiles.map((p) => (
            <div
              key={p.id}
              className="bg-gray-900 rounded-lg p-3 border border-gray-800 flex items-center justify-between"
            >
              <button
                onClick={() => onSelect(p)}
                className="flex-1 text-left"
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-900/50 text-amber-400">
                    {p.shape}
                  </span>
                  <span className="text-sm text-gray-200 font-medium">{p.name}</span>
                </div>
                <div className="text-xs text-gray-500">
                  Core: {p.fingerprint.stabilityCore.toFixed(2)} | {formatDate(p.createdAt)}
                </div>
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(p.id); }}
                className="p-2 text-gray-600 hover:text-red-400 transition-colors"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Screen: Profile Detail ─────────────────────────────
function ProfileDetailScreen({
  profile,
  onBack,
  onDelete,
  onExport,
}: {
  profile: StabilityProfile;
  onBack: () => void;
  onDelete: (id: string) => void;
  onExport: () => void;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const fp = profile.fingerprint;
  const nv = profile.normalizedVector;

  function toggle(section: string) {
    setExpanded(expanded === section ? null : section);
  }

  return (
    <div className="p-4 max-w-lg mx-auto pb-20">
      <div className="flex items-center justify-between mt-4 mb-4">
        <div>
          <h2 className="text-base font-semibold text-amber-400">{profile.name}</h2>
          <p className="text-xs text-gray-500">{formatDate(profile.createdAt)}</p>
        </div>
        <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-300 underline">
          Back
        </button>
      </div>

      {/* Shape */}
      <div className="bg-amber-950/50 border border-amber-800 rounded-lg p-3 mb-4">
        <span className="text-xl font-bold text-amber-400">{profile.shape}</span>
        <p className="text-xs text-amber-200/80 mt-1">{SHAPE_DESCRIPTIONS[profile.shape]}</p>
      </div>

      {/* Fingerprint */}
      <div className="bg-gray-900 rounded-lg p-3 border border-gray-800 mb-3">
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">FINGERPRINT</h3>
        <div className="space-y-2">
          <FingerprintBar label="Stability Core" value={fp.stabilityCore} description="S + Tr + R" />
          <FingerprintBar label="Drift Signature" value={fp.driftSignature} inverted description="D x N" />
          <FingerprintBar label="Pressure Curve" value={fp.pressureCurve} inverted description="T x E" />
          <FingerprintBar label="Coherence Pattern" value={fp.coherencePattern} description="C x Cl" />
          <FingerprintBar label="Noise Map" value={fp.noiseMap} inverted description="N x U" />
          <FingerprintBar label="Agency Profile" value={fp.agencyProfile} description="A x M" />
        </div>
      </div>

      {/* Summary */}
      <div className="bg-gray-900 rounded-lg p-3 border border-gray-800 mb-3">
        <p className="text-sm text-gray-300">{profile.summary}</p>
      </div>

      {/* Collapsible Sections */}
      <div className="space-y-2 mb-4">
        {/* Self-State */}
        <CollapsibleSection
          title="Self-State Snapshot"
          expanded={expanded === "self"}
          onToggle={() => toggle("self")}
        >
          <div className="space-y-2 text-xs text-gray-300">
            {profile.selfState.internalState && (
              <div><span className="text-gray-500 font-semibold">Internal State:</span> {profile.selfState.internalState}</div>
            )}
            {profile.selfState.stableElements && (
              <div><span className="text-gray-500 font-semibold">Stable:</span> {profile.selfState.stableElements}</div>
            )}
            {profile.selfState.unstableElements && (
              <div><span className="text-gray-500 font-semibold">Unstable:</span> {profile.selfState.unstableElements}</div>
            )}
            {profile.selfState.activePressures && (
              <div><span className="text-gray-500 font-semibold">Pressures:</span> {profile.selfState.activePressures}</div>
            )}
            {profile.selfState.optimizingFor && (
              <div><span className="text-gray-500 font-semibold">Optimizing For:</span> {profile.selfState.optimizingFor}</div>
            )}
          </div>
        </CollapsibleSection>

        {/* Metrics */}
        <CollapsibleSection
          title="Raw Metrics (0-10)"
          expanded={expanded === "metrics"}
          onToggle={() => toggle("metrics")}
        >
          <div className="grid grid-cols-3 gap-2">
            {METRIC_KEYS.map((key) => (
              <div key={key} className="text-center bg-gray-800 rounded p-1.5">
                <div className="text-xs text-gray-500">{key}</div>
                <div className="text-sm font-bold" style={{ color: metricColor(profile.metrics[key]) }}>
                  {profile.metrics[key]}
                </div>
              </div>
            ))}
          </div>
        </CollapsibleSection>

        {/* Normalized Vector */}
        <CollapsibleSection
          title="Normalized Vector (0-1)"
          expanded={expanded === "vector"}
          onToggle={() => toggle("vector")}
        >
          <div className="grid grid-cols-4 gap-2">
            {METRIC_KEYS.map((key) => (
              <div key={key} className="text-center bg-gray-800 rounded p-1.5">
                <div className="text-xs text-gray-500">{key}</div>
                <div className="text-xs font-mono" style={{ color: metricColor(nv[key] * 10) }}>
                  {nv[key].toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        </CollapsibleSection>

        {/* Signals */}
        <CollapsibleSection
          title="Internal Signals"
          expanded={expanded === "signals"}
          onToggle={() => toggle("signals")}
        >
          <div className="space-y-2 text-xs text-gray-300">
            {profile.signals.strongSignals && (
              <div><span className="text-green-400 font-semibold">Strong:</span> {profile.signals.strongSignals}</div>
            )}
            {profile.signals.weakSignals && (
              <div><span className="text-red-400 font-semibold">Weak:</span> {profile.signals.weakSignals}</div>
            )}
            {profile.signals.conflicts && (
              <div><span className="text-yellow-400 font-semibold">Conflicts:</span> {profile.signals.conflicts}</div>
            )}
            {profile.signals.patterns && (
              <div><span className="text-blue-400 font-semibold">Patterns:</span> {profile.signals.patterns}</div>
            )}
          </div>
        </CollapsibleSection>

        {/* Model Inputs */}
        <CollapsibleSection
          title="Model Inputs"
          expanded={expanded === "model"}
          onToggle={() => toggle("model")}
        >
          <div className="space-y-2 text-xs text-gray-300">
            {profile.modelInputs.afraid && (
              <div><span className="text-red-400 font-semibold">Afraid:</span> {profile.modelInputs.afraid}</div>
            )}
            {profile.modelInputs.hope && (
              <div><span className="text-green-400 font-semibold">Hope:</span> {profile.modelInputs.hope}</div>
            )}
            {profile.modelInputs.aligned && (
              <div><span className="text-emerald-400 font-semibold">Aligned:</span> {profile.modelInputs.aligned}</div>
            )}
            {profile.modelInputs.misaligned && (
              <div><span className="text-orange-400 font-semibold">Misaligned:</span> {profile.modelInputs.misaligned}</div>
            )}
          </div>
        </CollapsibleSection>
      </div>

      {/* Actions */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={onExport}
          className="bg-gray-800 hover:bg-gray-700 text-gray-200 py-2.5 rounded-lg transition-colors flex items-center justify-center gap-1 text-sm"
        >
          <Download size={14} />
          Export JSON
        </button>
        <button
          onClick={() => onDelete(profile.id)}
          className="bg-red-900/50 hover:bg-red-800/50 text-red-400 py-2.5 rounded-lg transition-colors flex items-center justify-center gap-1 text-sm"
        >
          <Trash2 size={14} />
          Delete
        </button>
      </div>
    </div>
  );
}

function CollapsibleSection({
  title,
  expanded,
  onToggle,
  children,
}: {
  title: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-gray-900 rounded-lg border border-gray-800">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-3"
      >
        <span className="text-xs font-semibold text-gray-400 uppercase">{title}</span>
        {expanded ? <ChevronDown size={14} className="text-gray-500" /> : <ChevronRight size={14} className="text-gray-500" />}
      </button>
      {expanded && (
        <div className="px-3 pb-3">
          {children}
        </div>
      )}
    </div>
  );
}

// ── Screen: System Capabilities ────────────────────────
function CapabilitiesScreen({ onBack }: { onBack: () => void }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const grouped = getCapabilitiesByCategory();

  const categoryLabels: Record<string, { label: string; color: string }> = {
    tool: { label: "TOOLS", color: "text-emerald-400" },
    process: { label: "PROCESSES", color: "text-blue-400" },
    domain: { label: "KNOWLEDGE DOMAINS", color: "text-violet-400" },
    storage: { label: "STORAGE", color: "text-amber-400" },
    analysis: { label: "ANALYSIS", color: "text-cyan-400" },
  };

  function toggle(id: string) {
    setExpanded(expanded === id ? null : id);
  }

  return (
    <div className="p-4 max-w-lg mx-auto pb-20">
      <div className="flex items-center justify-between mt-4 mb-4">
        <div>
          <h2 className="text-base font-semibold text-amber-400 flex items-center gap-2">
            <Wrench size={18} />
            SYSTEM CAPABILITIES
          </h2>
          <p className="text-xs text-gray-500 mt-1">What this system can do — tools, processes, domains, and storage.</p>
        </div>
        <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-300 underline">
          Back
        </button>
      </div>

      {Object.entries(grouped).map(([category, caps]) => {
        const catInfo = categoryLabels[category] ?? { label: category.toUpperCase(), color: "text-gray-400" };
        return (
          <div key={category} className="mb-4">
            <h3 className={`text-xs font-bold uppercase tracking-wider mb-2 ${catInfo.color}`}>
              {catInfo.label}
            </h3>
            <div className="space-y-2">
              {caps.map((cap: SystemCapability) => (
                <CapabilityCard
                  key={cap.id}
                  cap={cap}
                  expanded={expanded === cap.id}
                  onToggle={() => toggle(cap.id)}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function CapabilityCard({
  cap,
  expanded,
  onToggle,
}: {
  cap: SystemCapability;
  expanded: boolean;
  onToggle: () => void;
}) {
  const statusColors: Record<string, string> = {
    available: "bg-green-900/50 text-green-400",
    planned: "bg-yellow-900/50 text-yellow-400",
    "requires-profile": "bg-amber-900/50 text-amber-400",
  };

  return (
    <div className="bg-gray-900 rounded-lg border border-gray-800">
      <button
        onClick={onToggle}
        className="w-full flex items-start justify-between p-3 text-left"
      >
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-medium text-gray-200">{cap.name}</span>
            <span className={`px-1.5 py-0.5 rounded text-xs font-bold uppercase ${statusColors[cap.status]}`}>
              {cap.status}
            </span>
          </div>
          <p className="text-xs text-gray-500">{cap.description}</p>
        </div>
        <div className="ml-2 mt-1">
          {expanded ? <ChevronDown size={14} className="text-gray-500" /> : <ChevronRight size={14} className="text-gray-500" />}
        </div>
      </button>
      {expanded && (
        <div className="px-3 pb-3 border-t border-gray-800 pt-2">
          <ul className="space-y-1">
            {cap.details.map((detail, i) => (
              <li key={i} className="text-xs text-gray-400 flex items-start gap-1.5">
                <Eye size={10} className="mt-0.5 text-gray-600 shrink-0" />
                {detail}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
