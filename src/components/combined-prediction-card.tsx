import { forwardRef, useEffect, useRef, useState } from "react";
import { Upload, Loader2, Layers, Satellite, Activity, RotateCcw } from "lucide-react";
import {
  predictCombined,
  type CombinedPredictionResult,
  type CombinedRisk,
} from "@/lib/landslide-api";
import type { SensorAssessment } from "@/components/sensor-panel";
import { cn } from "@/lib/utils";

interface Props {
  sensors: SensorAssessment;
}

type Recommendation = "SAFE" | "MONITOR" | "WARNING" | "EVACUATE";

const riskTheme: Record<CombinedRisk, { label: string; bg: string; border: string; text: string; dot: string; bar: string }> = {
  LOW: {
    label: "Low",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/40",
    text: "text-emerald-600 dark:text-emerald-400",
    dot: "bg-emerald-500",
    bar: "bg-emerald-500",
  },
  MEDIUM: {
    label: "Medium",
    bg: "bg-amber-500/10",
    border: "border-amber-500/40",
    text: "text-amber-600 dark:text-amber-400",
    dot: "bg-amber-500",
    bar: "bg-amber-500",
  },
  HIGH: {
    label: "High",
    bg: "bg-red-500/10",
    border: "border-red-500/40",
    text: "text-red-600 dark:text-red-400",
    dot: "bg-red-500",
    bar: "bg-red-500",
  },
};

function recommendationFor(risk: CombinedRisk, probability: number, sensorScore: number): Recommendation {
  if (risk === "HIGH" && (probability > 0.85 || sensorScore > 0.8)) return "EVACUATE";
  if (risk === "HIGH") return "WARNING";
  if (risk === "MEDIUM") return "MONITOR";
  return "SAFE";
}

const recoCopy: Record<Recommendation, string> = {
  SAFE: "Conditions are stable. Continue routine monitoring.",
  MONITOR: "Elevated indicators. Increase observation frequency and alert local teams.",
  WARNING: "High landslide likelihood. Restrict access to slope-adjacent zones and prepare response units.",
  EVACUATE: "Critical risk detected. Evacuate vulnerable population from the affected area immediately.",
};

export const CombinedPredictionCard = forwardRef<HTMLElement, Props>(function CombinedPredictionCard(
  { sensors },
  ref,
) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<CombinedPredictionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return setPreviewUrl(null);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function run() {
    if (!file) {
      setError("Upload a satellite image first.");
      inputRef.current?.click();
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const r = await predictCombined(file, sensors.readings);
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Combined prediction failed");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setFile(null);
    setResult(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  // Contribution breakdown: how much each signal pushed the score.
  // Weights match the typical fusion (image 0.6, sensors 0.4); displayed as % of total.
  const imageWeight = 0.6;
  const sensorWeight = 0.4;
  const imageContribRaw = (result?.probability ?? 0) * imageWeight;
  const sensorContribRaw = sensors.score * sensorWeight;
  const totalContrib = imageContribRaw + sensorContribRaw || 1;
  const imagePct = (imageContribRaw / totalContrib) * 100;
  const sensorPct = (sensorContribRaw / totalContrib) * 100;

  const theme = result ? riskTheme[result.combinedRisk] : null;
  const reco = result ? recommendationFor(result.combinedRisk, result.probability, sensors.score) : null;

  return (
    <section
      ref={ref}
      className="rounded-2xl border bg-card p-6 shadow-sm scroll-mt-20"
      aria-labelledby="combined-prediction-title"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="combined-prediction-title" className="flex items-center gap-2 text-lg font-semibold">
            <Layers className="h-5 w-5 text-primary" /> Combined Prediction
          </h2>
          <p className="text-sm text-muted-foreground">
            Fuses the U-Net satellite mask with live IoT sensor readings into a single risk level using the backend's <code className="rounded bg-secondary px-1 py-0.5 text-xs">combined_risk</code>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(file || result) && (
            <button
              onClick={reset}
              className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm hover:bg-secondary"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          )}
          <button
            onClick={run}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
            {loading ? "Analyzing…" : "Show Combined Prediction"}
          </button>
        </div>
      </div>

      {!file && (
        <label
          htmlFor="combined-img-input"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) setFile(f);
          }}
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-secondary/40 px-6 py-8 text-center transition hover:border-primary/50 hover:bg-secondary"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Upload className="h-4 w-4" />
          </div>
          <p className="text-sm font-medium">Drop a satellite image or click to upload</p>
          <p className="text-xs text-muted-foreground">Then press “Show Combined Prediction” to fuse with sensors</p>
        </label>
      )}
      <input
        id="combined-img-input"
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setFile(f);
        }}
      />

      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}

      {(file || result) && (
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border bg-background p-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Input Image</p>
            {previewUrl ? (
              <img src={previewUrl} alt="Input satellite" className="aspect-square w-full rounded-lg object-cover" />
            ) : (
              <div className="aspect-square w-full rounded-lg bg-secondary" />
            )}
          </div>

          <div className="rounded-xl border bg-background p-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Predicted Mask</p>
            {loading ? (
              <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-secondary text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : result?.predictedMaskUrl ? (
              <img src={result.predictedMaskUrl} alt="Predicted mask" className="aspect-square w-full rounded-lg bg-black object-cover" />
            ) : (
              <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-secondary p-3 text-center text-xs text-muted-foreground">
                {result ? "Backend returned no mask." : "Press the button to run fusion."}
              </div>
            )}
          </div>

          <div className="rounded-xl border bg-background p-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Sensor Readings</p>
            <ul className="space-y-1.5 text-sm">
              <SensorRow label="Rainfall (24h)" value={`${sensors.readings.rainfall} mm`} />
              <SensorRow label="Soil moisture" value={`${sensors.readings.soilMoisture} %`} />
              <SensorRow label="Slope tilt" value={`${sensors.readings.tilt} °`} />
              <SensorRow label="Vibration" value={`${sensors.readings.vibration} idx`} />
              <SensorRow label="Sensor score" value={`${(sensors.score * 100).toFixed(0)} %`} highlight />
            </ul>
          </div>
        </div>
      )}

      {result && theme && reco && (
        <div className={cn("mt-5 rounded-2xl border p-5", theme.bg, theme.border)}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className={cn("relative inline-flex h-3 w-3")}>
                <span className={cn("absolute inline-flex h-full w-full animate-ping rounded-full opacity-60", theme.dot)} />
                <span className={cn("relative inline-flex h-3 w-3 rounded-full", theme.dot)} />
              </span>
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Combined risk</p>
                <p className={cn("text-2xl font-bold", theme.text)}>{theme.label.toUpperCase()}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Landslide probability</p>
              <p className="font-mono text-2xl font-bold tabular-nums">{(result.probability * 100).toFixed(1)}%</p>
            </div>
            <span className={cn("rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset", theme.bg, theme.text, theme.border)}>
              Recommendation: {reco}
            </span>
          </div>

          <p className="mt-3 text-sm">{recoCopy[reco]}</p>

          <div className="mt-5 space-y-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Contribution breakdown</p>
            <ContributionBar
              icon={<Satellite className="h-3.5 w-3.5" />}
              label="Satellite Image AI"
              percent={imagePct}
              detail={`prob ${(result.probability * 100).toFixed(0)}% · w ${imageWeight}`}
            />
            <ContributionBar
              icon={<Activity className="h-3.5 w-3.5" />}
              label="IoT Sensors"
              percent={sensorPct}
              detail={`score ${(sensors.score * 100).toFixed(0)}% · w ${sensorWeight}`}
            />
          </div>
        </div>
      )}
    </section>
  );
});

function SensorRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <li className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={cn("font-mono", highlight && "font-semibold")}>{value}</span>
    </li>
  );
}

function ContributionBar({ icon, label, percent, detail }: { icon: React.ReactNode; label: string; percent: number; detail: string }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span className="text-primary">{icon}</span> {label}
        </span>
        <span className="font-mono tabular-nums text-muted-foreground">
          {percent.toFixed(0)}% · {detail}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.max(2, percent)}%` }} />
      </div>
    </div>
  );
}
