import { useEffect, useRef, useState } from "react";
import { Upload, Loader2, RotateCcw } from "lucide-react";
import { predictFromImage, type PredictionResult } from "@/lib/landslide-api";
import { RiskBadge } from "@/components/risk-badge";

export function PredictionPanel() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return setPreviewUrl(null);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function run(f: File) {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const r = await predictFromImage(f);
      setResult(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Prediction failed");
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

  return (
    <section className="rounded-2xl border bg-card p-6 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Run Landslide Prediction</h2>
          <p className="text-sm text-muted-foreground">
            Upload a satellite image patch. The U-Net model returns a binary mask highlighting predicted landslide zones.
          </p>
        </div>
        {(file || result) && (
          <button
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm hover:bg-secondary"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        )}
      </div>

      {!file && (
        <label
          htmlFor="img-input"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) { setFile(f); run(f); }
          }}
          className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border bg-secondary/40 px-6 py-12 text-center transition hover:border-primary/50 hover:bg-secondary"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Upload className="h-5 w-5" />
          </div>
          <div>
            <p className="font-medium">Drop a satellite image or click to upload</p>
            <p className="text-xs text-muted-foreground">PNG, JPG up to 10MB · processed at 256×256</p>
          </div>
        </label>
      )}
      <input
        id="img-input"
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) { setFile(f); run(f); }
        }}
      />

      {file && (
        <div className="grid gap-4 md:grid-cols-3">
          <Panel title="Input Image">
            {previewUrl && <img src={previewUrl} alt="Input satellite" className="aspect-square w-full rounded-lg object-cover" />}
          </Panel>
          <Panel title="Predicted Mask">
            {loading ? (
              <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-secondary text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : result ? (
              result.predictedMaskUrl ? (
                <img src={result.predictedMaskUrl} alt="Predicted mask" className="aspect-square w-full rounded-lg bg-black object-cover" />
              ) : (
                <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-secondary p-3 text-center text-xs text-muted-foreground">
                  Model returned probability only — no mask image provided by the backend.
                </div>
              )
            ) : (
              <div className="aspect-square w-full rounded-lg bg-secondary" />
            )}
          </Panel>
          <Panel title="Assessment">
            {loading && <p className="text-sm text-muted-foreground">Running inference…</p>}
            {error && <p className="text-sm text-destructive">{error}</p>}
            {result && (
              <div className="space-y-3">
                <RiskBadge level={result.risk} />
                <Stat label="Landslide probability" value={`${(result.probability * 100).toFixed(1)}%`} />
                <Stat label="Affected pixel ratio" value={`${(result.landslidePixelRatio * 100).toFixed(1)}%`} />
                <Stat label="Model" value={result.modelVersion} />
              </div>
            )}
          </Panel>
        </div>
      )}
    </section>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-background p-3">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
      {children}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono font-semibold">{value}</span>
    </div>
  );
}
