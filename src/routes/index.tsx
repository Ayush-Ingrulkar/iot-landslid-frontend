import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Activity, Layers, MapPin, Mountain, RefreshCw, Search } from "lucide-react";
import { fetchRegionAlerts, type RegionAlert, type RiskLevel } from "@/lib/landslide-api";
import { RiskBadge, RiskPulse } from "@/components/risk-badge";
import { PredictionPanel } from "@/components/prediction-panel";
import { SensorPanel, scoreSensors, type SensorAssessment } from "@/components/sensor-panel";
import { CombinedPredictionCard } from "@/components/combined-prediction-card";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Landslide Alert — Real-time Risk Monitoring" },
      { name: "description", content: "Real-time landslide risk signals for vulnerable regions, powered by a U-Net satellite-imagery model." },
    ],
  }),
});

const riskOrder: Record<RiskLevel, number> = { high: 0, moderate: 1, safe: 2 };

function Index() {
  const [regions, setRegions] = useState<RegionAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RiskLevel | "all">("all");
  const [sensors, setSensors] = useState<SensorAssessment>(() =>
    scoreSensors({ rainfall: 40, soilMoisture: 55, tilt: 2, vibration: 1.5 }),
  );
  const combinedRef = useRef<HTMLElement>(null);

  function scrollToCombined() {
    combinedRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function load() {
    setLoading(true);
    try {
      const data = await fetchRegionAlerts();
      setRegions(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const counts = useMemo(() => ({
    high: regions.filter((r) => r.risk === "high").length,
    moderate: regions.filter((r) => r.risk === "moderate").length,
    safe: regions.filter((r) => r.risk === "safe").length,
  }), [regions]);

  const visible = useMemo(() => {
    return regions
      .filter((r) => filter === "all" || r.risk === filter)
      .filter((r) => (r.name + r.state).toLowerCase().includes(query.toLowerCase()))
      .sort((a, b) => riskOrder[a.risk] - riskOrder[b.risk] || b.probability - a.probability);
  }, [regions, filter, query]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-card/60 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Mountain className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight">Landslide Alert</p>
              <p className="text-xs text-muted-foreground leading-tight">U-Net powered risk monitoring</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={scrollToCombined}
              className="hidden sm:inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <Layers className="h-3.5 w-3.5" /> Show Combined Prediction
            </button>
            <button
              onClick={load}
              className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm hover:bg-secondary"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        <section>
          <h1 className="text-3xl font-bold tracking-tight">Real-time landslide risk signals</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Live status for monitored regions. Signals are computed from satellite imagery by the trained U-Net segmentation model and refreshed continuously.
          </p>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <SummaryCard label="High risk" value={counts.high} level="high" />
          <SummaryCard label="Moderate" value={counts.moderate} level="moderate" />
          <SummaryCard label="Safe" value={counts.safe} level="safe" />
        </section>

        <section className="rounded-2xl border bg-card shadow-sm">
          <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              <h2 className="font-semibold">Monitored regions</h2>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search region…"
                  className="w-full rounded-md border bg-background py-1.5 pl-8 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring sm:w-56"
                />
              </div>
              <div className="flex rounded-md border bg-background p-0.5 text-xs">
                {(["all", "high", "moderate", "safe"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`rounded px-2.5 py-1 capitalize transition ${
                      filter === f ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <ul className="divide-y">
            {loading && regions.length === 0 && (
              <li className="p-6 text-center text-sm text-muted-foreground">Loading regions…</li>
            )}
            {visible.map((r) => (
              <li key={r.id} className="flex items-center gap-4 p-4 transition hover:bg-secondary/40">
                <RiskPulse level={r.risk} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-semibold">{r.name}</p>
                    <span className="text-xs text-muted-foreground">· {r.state}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {r.lat.toFixed(2)}, {r.lon.toFixed(2)}
                    </span>
                    <span>Affected area: {r.affectedAreaKm2.toFixed(1)} km²</span>
                  </div>
                </div>
                <div className="hidden w-40 sm:block">
                  <ProbabilityBar value={r.probability} level={r.risk} />
                </div>
                <RiskBadge level={r.risk} />
              </li>
            ))}
            {!loading && visible.length === 0 && (
              <li className="p-6 text-center text-sm text-muted-foreground">No regions match your filter.</li>
            )}
          </ul>
        </section>

        <PredictionPanel />

        <SensorPanel onChange={setSensors} onAssess={() => { setSensors(s => s); scrollToCombined(); }} />

        <CombinedPredictionCard ref={combinedRef} sensors={sensors} />

        <footer className="pb-8 pt-4 text-center text-xs text-muted-foreground">
          Predictions provided by a trained U-Net segmentation model. Configure <code className="rounded bg-secondary px-1 py-0.5">VITE_MODEL_API_URL</code> to connect your deployed backend.
        </footer>
      </main>
    </div>
  );
}

function SummaryCard({ label, value, level }: { label: string; value: number; level: RiskLevel }) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <RiskPulse level={level} />
      </div>
      <p className="mt-2 text-3xl font-bold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">regions</p>
    </div>
  );
}

function ProbabilityBar({ value, level }: { value: number; level: RiskLevel }) {
  const color = level === "high" ? "var(--risk-high)" : level === "moderate" ? "var(--risk-moderate)" : "var(--risk-safe)";
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full transition-all" style={{ width: `${value * 100}%`, backgroundColor: color }} />
      </div>
      <span className="w-10 text-right font-mono text-xs tabular-nums text-muted-foreground">{(value * 100).toFixed(0)}%</span>
    </div>
  );
}
