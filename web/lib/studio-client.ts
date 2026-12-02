export type JobMode = "prompt" | "youtube" | "upload";
export type JobStatus = "queued" | "processing" | "completed" | "failed";
export type JobStage = "downloading" | "transcribing" | "analyzing" | "rendering" | "completed" | "failed";
export type AspectRatio = "9:16" | "16:9" | "1:1" | "4:5";
export type LayoutMode = "auto" | "crop" | "fit";
export type VideoStyle = "cinematic_3d" | "realistic" | "animation" | "documentary" | "educational";
export type CaptionStyle = "opus" | "neon" | "minimal" | "bold" | "fire" | "boxed" | "none";

export interface JobSettings {
  duration: 15 | 30 | 45 | 60;
  numClips: number;
  aspect: AspectRatio;
  layout?: LayoutMode;
  wordsPerCaption?: number;
  style: VideoStyle;
  voice: string;
  language: string;
  captionStyle: CaptionStyle;
  backgroundMusic: boolean;
  headline: boolean;
  prompt?: string;
}

export interface GeneratedClip {
  id: string;
  idx: number;
  title: string;
  headline?: string;
  caption?: string;
  description?: string;
  hashtags?: string[];
  start: number;
  end: number;
  duration: number;
  score?: number;
  transcript?: string;
  version?: number;
  aspect?: AspectRatio;
  captionStyle?: CaptionStyle;
  filename: string;
  srtFilename?: string;
  thumbnailFilename?: string;
  videoUrl: string;
  downloadUrl: string;
  srtUrl?: string;
  thumbnailUrl?: string;
}

export interface StudioStats {
  totalJobs: number;
  totalClips: number;
  completed: number;
  failed: number;
  active: number;
  diskBytes: number;
}

export interface JobRecord {
  id: string;
  mode: JobMode;
  title: string;
  source: string;
  status: JobStatus;
  stage: JobStage;
  progress: number;
  message: string;
  error?: string;
  troubleshooting?: string;
  logs: string[];
  settings: JobSettings;
  clips: GeneratedClip[];
  createdAt: number;
  updatedAt: number;
}

export interface PublicSettings {
  provider: "auto" | "anthropic" | "openai" | "ollama" | "heuristic";
  model: string;
  anthropicApiKeySet: boolean;
  openaiApiKeySet: boolean;
  openaiBaseUrl: string;
  ollamaHost: string;
  whisperQuality: "auto" | "fast" | "balanced" | "best";
}

export interface McpToolInfo {
  name: string;
  description: string;
}

export const DEFAULT_JOB_SETTINGS: JobSettings = {
  duration: 30,
  numClips: 1,
  aspect: "9:16",
  layout: "auto",
  wordsPerCaption: 3,
  style: "cinematic_3d",
  voice: "Microsoft David Desktop",
  language: "en",
  captionStyle: "opus",
  backgroundMusic: true,
  headline: true,
};

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.detail || `${res.status} ${res.statusText}`);
  }
  return data as T;
}

export const studioApi = {
  health: () =>
    req<{ ok: boolean; ffmpeg: boolean; fluxclipCli: boolean; fluxclipMcp: boolean; provider: string }>(
      "/api/health",
    ),
  listJobs: () => req<{ jobs: JobRecord[]; stats?: StudioStats }>("/api/jobs").then((r) => r.jobs),
  listJobsWithStats: () => req<{ jobs: JobRecord[]; stats: StudioStats }>("/api/jobs"),
  clearFailedJobs: () => req<{ removed: number; stats: StudioStats }>("/api/jobs", { method: "DELETE" }),
  reRenderClip: (
    jobId: string,
    clipId: string,
    patch: {
      title?: string;
      start?: number;
      end?: number;
      captionStyle?: CaptionStyle;
      aspect?: AspectRatio;
      headline?: boolean;
    },
  ) =>
    req<{ job: JobRecord }>(`/api/jobs/${jobId}/clips/${clipId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).then((r) => r.job),
  getJob: (id: string) => req<{ job: JobRecord }>(`/api/jobs/${id}`).then((r) => r.job),
  createJob: (payload: { mode: JobMode; title?: string; source: string; settings: JobSettings }) =>
    req<{ job: JobRecord }>("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then((r) => r.job),
  uploadJob: async (file: File, title: string, settings: JobSettings): Promise<JobRecord> => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("title", title);
    fd.append("settings", JSON.stringify(settings));
    const data = await req<{ job: JobRecord }>("/api/jobs", { method: "POST", body: fd });
    return data.job;
  },
  retryJob: (id: string) => req<{ job: JobRecord }>(`/api/jobs/${id}`, { method: "POST" }).then((r) => r.job),
  deleteJob: (id: string) => req<{ ok: boolean }>(`/api/jobs/${id}`, { method: "DELETE" }),
  getSettings: () => req<PublicSettings>("/api/studio-settings"),
  saveSettings: (patch: Record<string, string>) =>
    req<PublicSettings>("/api/studio-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }),
  getMcpTools: () => req<{ connected: boolean; tools: McpToolInfo[]; error?: string }>("/api/mcp-tools"),
};
