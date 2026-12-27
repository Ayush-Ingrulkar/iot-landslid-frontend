import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, Droplets, Gauge, CloudRain, Waves, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { RiskBadge } from "@/components/risk-badge";
import { fetchLiveSensors, type RiskLevel } from "@/lib/landslide-api";

export interface SensorReadings {
  rainfall: number;      // mm in last 24h
  soilMoisture: number;  // % (0-100)
  tilt: number;          // degrees
  vibration: number;     // 0-10 index
}

export interface SensorAssessment {
  risk: RiskLevel;
  score: number; // 0..1
  readings: SensorReadings;
}

const DEFAULTS: SensorReadings = { rainfall: 0, soilMoisture: 0, tilt: 0, vibration: 0 };
const POLL_MS = 5000;

// Simple weighted fusion of sensor signals -> 0..1 risk score
export function scoreSensors(r: SensorReadings): SensorAssessment {
  const norm = {
    rainfall: clamp(r.rainfall / 200),       // 200mm/24h = max
    soilMoisture: clamp(r.soilMoisture / 100),
    tilt: clamp(r.tilt / 15),                // 15° = max
    vibration: clamp(r.vibration / 10),
  };
  const score = clamp(
    0.30 * norm.rainfall +
    0.30 * norm.soilMoisture +
    0.25 * norm.tilt +
    0.15 * norm.vibration,
  );
  const risk: RiskLevel = score > 0.65 ? "high" : score > 0.35 ? "moderate" : "safe";
  return { risk, score, readings: r };
}

function clamp(v: number) { return Math.max(0, Math.min(1, v)); }

type Status = "connecting" | "live" | "waiting" | "error";

export function SensorPanel({
  onAssess,
  onChange,
}: {
  onAssess?: (a: SensorAssessment) => void;
  onChange?: (a: SensorAssessment) => void;
}) {
  const [r, setR] = useState<SensorReadings>(DEFAULTS);
  const [status, setStatus] = useState<Status>("connecting");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const assessment = useMemo(() => scoreSensors(r), [r]);

  // Emit live readings to parent on every change so other components
  // (e.g. CombinedPredictionCard) can use the latest sensor values.
  useEffect(() => { onChange?.(assessment); }, [assessment, onChange]);

  const poll = useCallback(async () => {
    try {
      const live = await fetchLiveSensors();
      console.log("LIVE SENSOR DATA:", live);
      if (live) {
        setR({
          rainfall: live.rainfall,
          soilMoisture: live.soilMoisture,
          tilt: live.tilt,
          vibration: live.vibration,
        });
        setLastUpdated(live.updatedAt ?? new Date().toLocaleTimeString());
        setStatus("live");
      } else {
        setStatus("waiting");
      }
    } catch {
      setStatus("error");
    }
  }, []);

  const pollRef = useRef(poll);
  pollRef.current = poll;

  useEffect(() => {
    pollRef.current();
    const id = setInterval(() => pollRef.current(), POLL_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <section className="rounded-2xl border bg-card p-6 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Live IoT Sensor Readings</h2>
          <p className="text-sm text-muted-foreground">
            Continuously streamed from on-site sensors. Risk is computed by fusing rainfall, soil moisture, slope tilt and vibration.
          </p>
        </div>
        <RiskBadge level={assessment.risk} />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <StatusPill status={status} />
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          {lastUpdated && <span>Updated {lastUpdated}</span>}
          <button
            onClick={poll}
            className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-medium hover:bg-accent"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Reading icon={<CloudRain className="h-4 w-4" />} label="Rainfall (last 24h)" unit="mm" value={r.rainfall} />
        <Reading icon={<Droplets className="h-4 w-4" />} label="Soil moisture" unit="%" value={r.soilMoisture} />
        <Reading icon={<Gauge className="h-4 w-4" />} label="Slope tilt" unit="°" value={r.tilt} />
        <Reading icon={<Waves className="h-4 w-4" />} label="Ground vibration" unit="idx" value={r.vibration} />
      </div>

      <div className="mt-5 flex items-center justify-between rounded-xl border bg-background p-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Sensor risk score</p>
          <p className="font-mono text-2xl font-bold tabular-nums">{(assessment.score * 100).toFixed(0)}%</p>
        </div>
        <button
          onClick={() => onAssess?.(assessment)}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Activity className="h-4 w-4" /> Use this reading
        </button>
      </div>
    </section>
  );
}

function StatusPill({ status }: { status: Status }) {
  const map: Record<Status, { text: string; cls: string; icon: React.ReactNode }> = {
    connecting: { text: "Connecting…", cls: "bg-muted text-muted-foreground", icon: <RefreshCw className="h-3.5 w-3.5 animate-spin" /> },
    live: { text: "Live", cls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400", icon: <Wifi className="h-3.5 w-3.5" /> },
    waiting: { text: "Waiting for device data", cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400", icon: <Wifi className="h-3.5 w-3.5" /> },
    error: { text: "Connection error", cls: "bg-destructive/15 text-destructive", icon: <WifiOff className="h-3.5 w-3.5" /> },
  };
  const s = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${s.cls}`}>
      {s.icon} {s.text}
    </span>
  );
}

function Reading({
  icon, label, unit, value,
}: {
  icon: React.ReactNode; label: string; unit: string; value: number;
}) {
  return (
    <div className="rounded-xl border bg-background p-4">
      <div className="mb-1 flex items-center gap-1.5 text-sm font-medium">
        <span className="text-primary">{icon}</span> {label}
      </div>
      <p className="font-mono text-2xl font-bold tabular-nums">
        {Number.isFinite(value) ? value : 0}
        <span className="ml-1 text-sm font-normal text-muted-foreground">{unit}</span>
      </p>
    </div>
  );
}
