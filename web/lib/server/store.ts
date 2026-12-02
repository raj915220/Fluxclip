import fs from "fs";
import path from "path";
import { DATA_DIR, JOBS_DIR, JOBS_FILE, SETTINGS_FILE, ensureDataDirs } from "./paths";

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

export interface ServerSettings {
  provider: "auto" | "anthropic" | "openai" | "ollama" | "heuristic";
  model: string;
  anthropicApiKey: string;
  openaiApiKey: string;
  openaiBaseUrl: string;
  ollamaHost: string;
  whisperQuality: "auto" | "fast" | "balanced" | "best";
}

export const DEFAULT_SERVER_SETTINGS: ServerSettings = {
  provider: "auto",
  model: "",
  anthropicApiKey: "",
  openaiApiKey: "",
  openaiBaseUrl: "",
  ollamaHost: "http://localhost:11434",
  whisperQuality: "fast",
};

function readJson<T>(file: string, fallback: T): T {
  ensureDataDirs();
  if (!fs.existsSync(file)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8")) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, data: unknown): void {
  ensureDataDirs();
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tmp, file);
}

export function listJobs(): JobRecord[] {
  const jobs = readJson<JobRecord[]>(JOBS_FILE, []);
  return jobs.sort((a, b) => b.createdAt - a.createdAt);
}

export function getJob(id: string): JobRecord | undefined {
  return listJobs().find((j) => j.id === id);
}

export function saveJob(job: JobRecord): void {
  const jobs = readJson<JobRecord[]>(JOBS_FILE, []);
  const idx = jobs.findIndex((j) => j.id === job.id);
  job.updatedAt = Date.now();
  if (idx >= 0) jobs[idx] = job;
  else jobs.unshift(job);
  writeJson(JOBS_FILE, jobs);
}

export function updateJob(id: string, patch: Partial<JobRecord>): JobRecord | undefined {
  const jobs = readJson<JobRecord[]>(JOBS_FILE, []);
  const idx = jobs.findIndex((j) => j.id === id);
  if (idx < 0) return undefined;
  const updated = { ...jobs[idx], ...patch, updatedAt: Date.now() };
  jobs[idx] = updated;
  writeJson(JOBS_FILE, jobs);
  return updated;
}

export function appendJobLog(id: string, line: string): void {
  const clean = line.trim();
  if (!clean) return;
  const jobs = readJson<JobRecord[]>(JOBS_FILE, []);
  const idx = jobs.findIndex((j) => j.id === id);
  if (idx < 0) return;
  const logs = [...(jobs[idx].logs || []), clean].slice(-120);
  jobs[idx] = { ...jobs[idx], logs, updatedAt: Date.now() };
  writeJson(JOBS_FILE, jobs);
}

export function deleteJob(id: string): boolean {
  const jobs = readJson<JobRecord[]>(JOBS_FILE, []);
  const next = jobs.filter((j) => j.id !== id);
  if (next.length === jobs.length) return false;
  writeJson(JOBS_FILE, next);
  const dir = path.join(JOBS_DIR, id);
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  return true;
}

export function getServerSettings(): ServerSettings {
  return { ...DEFAULT_SERVER_SETTINGS, ...readJson<Partial<ServerSettings>>(SETTINGS_FILE, {}) };
}

export function saveServerSettings(patch: Partial<ServerSettings>): ServerSettings {
  const cur = getServerSettings();
  const next: ServerSettings = {
    ...cur,
    ...patch,
    anthropicApiKey:
      patch.anthropicApiKey === undefined ? cur.anthropicApiKey : patch.anthropicApiKey,
    openaiApiKey:
      patch.openaiApiKey === undefined ? cur.openaiApiKey : patch.openaiApiKey,
  };
  writeJson(SETTINGS_FILE, next);
  return next;
}

export function getPublicSettings() {
  const s = getServerSettings();
  return {
    provider: s.provider,
    model: s.model,
    anthropicApiKeySet: Boolean(s.anthropicApiKey || process.env.ANTHROPIC_API_KEY),
    openaiApiKeySet: Boolean(s.openaiApiKey || process.env.OPENAI_API_KEY),
    openaiBaseUrl: s.openaiBaseUrl,
    ollamaHost: s.ollamaHost,
    whisperQuality: s.whisperQuality,
  };
}

export function getJobDir(id: string): string {
  const dir = path.join(JOBS_DIR, id);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function getDataDir(): string {
  ensureDataDirs();
  return DATA_DIR;
}

export function getStudioStats() {
  const jobs = listJobs();
  let totalClips = 0;
  let completed = 0;
  let failed = 0;
  let active = 0;
  for (const j of jobs) {
    totalClips += j.clips.length;
    if (j.status === "completed") completed++;
    else if (j.status === "failed") failed++;
    else active++;
  }
  let diskBytes = 0;
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        try {
          diskBytes += fs.statSync(full).size;
        } catch {}
      }
    }
  };
  walk(JOBS_DIR);
  return { totalJobs: jobs.length, totalClips, completed, failed, active, diskBytes };
}
