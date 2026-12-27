// Client for the U-Net landslide-detection model backend.
// Set VITE_MODEL_API_URL to your deployed model endpoint (e.g. a FastAPI/Flask
// server wrapping the trained U-Net). When unset, mock data is returned so the
// UI works end-to-end during development.

export type RiskLevel = "safe" | "moderate" | "high";

export interface RegionAlert {
  id: string;
  name: string;
  state: string;
  lat: number;
  lon: number;
  risk: RiskLevel;
  probability: number; // 0..1
  affectedAreaKm2: number;
  updatedAt: string; // ISO
}

export interface PredictionResult {
  risk: RiskLevel;
  probability: number;
  landslidePixelRatio: number;
  predictedMaskUrl: string; // data URL or remote URL
  modelVersion: string;
  processedAt: string;
  combinedRisk?: CombinedRisk;
}

export type CombinedRisk = "LOW" | "MEDIUM" | "HIGH";

export interface SensorPayload {
  rainfall: number;
  soilMoisture: number;
  tilt: number;
  vibration: number;
}

export interface CombinedPredictionResult {
  probability: number;
  predictedMaskUrl: string;
  combinedRisk: CombinedRisk;
  modelVersion: string;
  processedAt: string;
}

// Point this to your running FastAPI U-Net server.
// Default: local dev server at http://127.0.0.1:8000
// Override at build time with VITE_MODEL_API_URL.
const API_URL =
  (import.meta.env.VITE_MODEL_API_URL as string | undefined) ??
  "https://landslide-backend-y612.onrender.com";

// Live IoT sensor backend (continuously updated by on-site devices).
// Override at build time with VITE_IOT_API_URL.
const IOT_API_URL =
  (import.meta.env.VITE_IOT_API_URL as string | undefined) ??
  "https://landslide-iot-backend.onrender.com";

export interface LiveSensorReadings {
  rainfall: number;
  soilMoisture: number;
  tilt: number;
  vibration: number;
  updatedAt?: string;
}

function pickNumber(obj: Record<string, unknown>, keys: string[], fallback = 0): number {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "number" && !Number.isNaN(v)) return v;
    if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) return Number(v);
  }
  return fallback;
}

// Fetch the latest live sensor reading from the IoT backend (/sensor-data).
// Returns null when no device has reported any data yet.
export async function fetchLiveSensors(): Promise<LiveSensorReadings | null> {
  // Use our same-origin server proxy to avoid CORS issues with the IoT backend.
  const response = await fetch(`/api/iot-sensors`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`Live sensor fetch failed (${response.status})`);

  const data = await response.json();
  if (!data || typeof data !== "object" || Object.keys(data).length === 0) {
    return null;
  }
  const obj = data as Record<string, unknown>;

  // The IoT backend reports tilt as separate tilt_x / tilt_y axes; derive the
  // overall tilt magnitude when a single "tilt" field isn't present.
  const tiltX = pickNumber(obj, ["tilt_x", "tiltX"], NaN);
  const tiltY = pickNumber(obj, ["tilt_y", "tiltY"], NaN);
  const tiltDirect = pickNumber(obj, ["tilt", "tilt_angle", "slope", "inclination", "angle"], NaN);
  const tilt = !Number.isNaN(tiltDirect)
    ? tiltDirect
    : Math.sqrt((Number.isNaN(tiltX) ? 0 : tiltX) ** 2 + (Number.isNaN(tiltY) ? 0 : tiltY) ** 2);

  return {
    rainfall: pickNumber(obj, ["rainfall", "rain", "rainfall_mm", "precipitation"]),
    soilMoisture: pickNumber(obj, ["soilMoisture", "soil_moisture", "moisture", "soil"]),
    tilt,
    vibration: pickNumber(obj, ["vibration", "vibration_index", "vib", "seismic"]),
    updatedAt:
      typeof obj.updatedAt === "string"
        ? obj.updatedAt
        : typeof obj.timestamp === "string"
          ? obj.timestamp
          : typeof obj.time === "string"
            ? obj.time
            : undefined,
  };
}

const MOCK_REGIONS: RegionAlert[] = [
  { id: "wayanad", name: "Wayanad", state: "Kerala", lat: 11.69, lon: 76.13, risk: "high", probability: 0.87, affectedAreaKm2: 12.4, updatedAt: new Date().toISOString() },
  { id: "chamoli", name: "Chamoli", state: "Uttarakhand", lat: 30.41, lon: 79.32, risk: "high", probability: 0.81, affectedAreaKm2: 9.1, updatedAt: new Date().toISOString() },
  { id: "darjeeling", name: "Darjeeling", state: "West Bengal", lat: 27.04, lon: 88.26, risk: "moderate", probability: 0.58, affectedAreaKm2: 4.7, updatedAt: new Date().toISOString() },
  { id: "kodagu", name: "Kodagu", state: "Karnataka", lat: 12.42, lon: 75.74, risk: "moderate", probability: 0.49, affectedAreaKm2: 3.2, updatedAt: new Date().toISOString() },
  { id: "shimla", name: "Shimla", state: "Himachal Pradesh", lat: 31.10, lon: 77.17, risk: "moderate", probability: 0.53, affectedAreaKm2: 5.8, updatedAt: new Date().toISOString() },
  { id: "munnar", name: "Munnar", state: "Kerala", lat: 10.09, lon: 77.06, risk: "safe", probability: 0.18, affectedAreaKm2: 0.4, updatedAt: new Date().toISOString() },
  { id: "ooty", name: "Ooty", state: "Tamil Nadu", lat: 11.41, lon: 76.69, risk: "safe", probability: 0.21, affectedAreaKm2: 0.6, updatedAt: new Date().toISOString() },
  { id: "gangtok", name: "Gangtok", state: "Sikkim", lat: 27.33, lon: 88.61, risk: "high", probability: 0.76, affectedAreaKm2: 7.3, updatedAt: new Date().toISOString() },
];

export async function fetchRegionAlerts(): Promise<RegionAlert[]> {
  // Regions are local/mock — U-Net server only handles /predict.
  await new Promise((r) => setTimeout(r, 300));
  return MOCK_REGIONS;
}

export async function predictFromImage(file: File): Promise<PredictionResult> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_URL}/predict`, {
    method: "POST",
    body: formData,
    headers: { "ngrok-skip-browser-warning": "true" },
  });

  if (!response.ok) {
    throw new Error(`Prediction failed (${response.status})`);
  }

  const data = await response.json();
  console.log("U-Net response:", data);

  // Normalize whatever shape your FastAPI returns into PredictionResult.
  const probability: number =
    data.probability ?? data.landslide_probability ?? data.score ?? data.confidence ?? 0;
  const landslidePixelRatio: number =
    data.landslidePixelRatio ?? data.pixel_ratio ?? data.mask_ratio ?? probability * 0.4;
  const risk: RiskLevel =
    data.risk ?? (probability > 0.7 ? "high" : probability > 0.4 ? "moderate" : "safe");

  // Mask may come back as a URL, a relative path, or a base64 PNG string.
  let predictedMaskUrl: string =
    data.predictedMaskUrl ?? data.mask_url ?? data.mask ?? "";
  if (predictedMaskUrl && predictedMaskUrl.startsWith("/")) {
    predictedMaskUrl = `${API_URL}${predictedMaskUrl}`;
  } else if (predictedMaskUrl && !predictedMaskUrl.startsWith("http") && !predictedMaskUrl.startsWith("data:")) {
    predictedMaskUrl = `data:image/png;base64,${predictedMaskUrl}`;
  }

  return {
    risk,
    probability,
    landslidePixelRatio,
    predictedMaskUrl,
    modelVersion: data.modelVersion ?? data.model_version ?? "unet",
    processedAt: data.processedAt ?? new Date().toISOString(),
    combinedRisk: normalizeCombinedRisk(data.combined_risk ?? data.combinedRisk),
  };
}

function normalizeCombinedRisk(v: unknown): CombinedRisk | undefined {
  if (typeof v !== "string") return undefined;
  const u = v.toUpperCase();
  if (u === "LOW" || u === "MEDIUM" || u === "HIGH") return u;
  return undefined;
}

export async function predictCombined(
  file: File,
  sensors: SensorPayload,
): Promise<CombinedPredictionResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("rainfall", String(sensors.rainfall));
  formData.append("soil_moisture", String(sensors.soilMoisture));
  formData.append("tilt", String(sensors.tilt));
  formData.append("vibration", String(sensors.vibration));

  const response = await fetch(`${API_URL}/predict`, {
    method: "POST",
    body: formData,
    headers: { "ngrok-skip-browser-warning": "true" },
  });

  if (!response.ok) throw new Error(`Combined prediction failed (${response.status})`);

  const data = await response.json();
  console.log("Combined prediction response:", data);

  const probability: number =
    data.probability ?? data.landslide_probability ?? data.score ?? 0;

  let predictedMaskUrl: string =
    data.predictedMaskUrl ?? data.mask_url ?? data.mask ?? "";
  if (predictedMaskUrl && predictedMaskUrl.startsWith("/")) {
    predictedMaskUrl = `${API_URL}${predictedMaskUrl}`;
  } else if (predictedMaskUrl && !predictedMaskUrl.startsWith("http") && !predictedMaskUrl.startsWith("data:")) {
    predictedMaskUrl = `data:image/png;base64,${predictedMaskUrl}`;
  }

  const combinedRisk =
    normalizeCombinedRisk(data.combined_risk ?? data.combinedRisk) ??
    (probability > 0.7 ? "HIGH" : probability > 0.4 ? "MEDIUM" : "LOW");

  return {
    probability,
    predictedMaskUrl,
    combinedRisk,
    modelVersion: data.modelVersion ?? data.model_version ?? "unet",
    processedAt: data.processedAt ?? new Date().toISOString(),
  };
}


async function generateMockMask(file: File): Promise<string> {
  const img = await fileToImage(file);
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < data.data.length; i += 4) {
    const r = data.data[i], g = data.data[i + 1], b = data.data[i + 2];
    const brightness = (r + g + b) / 3;
    const isLandslide = brightness > 110 && brightness < 200 && Math.abs(r - g) < 35;
    const v = isLandslide ? 255 : 0;
    data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
    data.data[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  return canvas.toDataURL("image/png");
}

function fileToImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
