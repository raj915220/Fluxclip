import { spawn } from "child_process";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { FLUXCLIP_EXE, FLUXCLIP_ROOT, PYTHON_EXE, getEnrichedPath } from "./paths";
import {
  GeneratedClip,
  JobMode,
  JobRecord,
  JobSettings,
  appendJobLog,
  getJob,
  getJobDir,
  getServerSettings,
  saveJob,
  updateJob,
} from "./store";

const queue: string[] = [];
let activeCount = 0;
const MAX_CONCURRENT = 1;

function makeTroubleshooting(err: string, mode: JobMode): string {
  const low = err.toLowerCase();
  if (low.includes("ffmpeg") && low.includes("not found") || low.includes("ffprobe")) {
    return "FFmpeg/ffprobe was not found on PATH. Ensure FFmpeg is installed (winget install Gyan.FFmpeg) and restart the server.";
  }
  if (low.includes("llm request failed") || low.includes("402") || low.includes("usage credits") || low.includes("401") || low.includes("api key")) {
    return "Your AI provider returned an API/credits error. Add credits to your provider account or switch AI Provider to Offline Heuristic in Settings.";
  }
  if (low.includes("sign in to confirm") || low.includes("unable to download") || low.includes("video unavailable")) {
    return "YouTube blocked or could not download this URL. Try a different public YouTube video or upload the MP4 file directly.";
  }
  if (low.includes("no clips") || low.includes("too short")) {
    return "The source video may be shorter than the requested clip duration. Try selecting a shorter clip duration (15s or 30s).";
  }
  if (mode === "prompt") {
    return "Text-to-video rendering failed. Verify FFmpeg and FluxClip .venv are intact, then retry with a shorter script or Fast Whisper quality.";
  }
  return "Check the error log above. Verify the YouTube URL is public, FFmpeg is available, and try again.";
}

function runProcess(
  cmd: string,
  args: string[],
  opts: { cwd?: string; env?: Record<string, string | undefined>; onLine?: (line: string) => void },
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const enrichedPath = getEnrichedPath();
    const proc = spawn(cmd, args, {
      cwd: opts.cwd ?? FLUXCLIP_ROOT,
      env: { ...process.env, ...opts.env, PATH: enrichedPath, Path: enrichedPath, PYTHONIOENCODING: "utf-8" },
      windowsHide: true,
    });

    let stdout = "";
    let stderr = "";

    const handleChunk = (chunk: Buffer, isErr: boolean) => {
      const text = chunk.toString("utf-8");
      if (isErr) stderr += text;
      else stdout += text;
      if (opts.onLine) {
        for (const line of text.split(/\r?\n/)) {
          if (line.trim()) opts.onLine(line.trim());
        }
      }
    };

    proc.stdout.on("data", (c) => handleChunk(c, false));
    proc.stderr.on("data", (c) => handleChunk(c, true));
    proc.on("error", (err) => reject(err));
    proc.on("close", (code) => resolve({ code: code ?? 1, stdout, stderr }));
  });
}

function buildServerEnv(): Record<string, string> {
  const s = getServerSettings();
  const env: Record<string, string> = {};
  if (s.anthropicApiKey) env.ANTHROPIC_API_KEY = s.anthropicApiKey;
  if (s.openaiApiKey) env.OPENAI_API_KEY = s.openaiApiKey;
  if (s.openaiBaseUrl) env.OPENAI_BASE_URL = s.openaiBaseUrl;
  if (s.ollamaHost) env.OLLAMA_HOST = s.ollamaHost;
  if (s.model) env.FLUXCLIP_MODEL = s.model;
  return env;
}

function buildOfflineScript(topic: string, duration: number, style: string): string {
  const trimmed = topic.trim();
  const wordCount = trimmed.split(/\s+/).length;
  // If user pasted a full multi-sentence script, respect it directly
  if (wordCount >= 22) {
    return trimmed;
  }

  const styleTone: Record<string, string> = {
    cinematic_3d: "Imagine stepping into a world where every detail matters.",
    realistic: "Here is what actually happens when you look closely at the real story.",
    animation: "Picture this unfolding frame by frame right in front of you.",
    documentary: "Behind the headlines, there is a surprising truth few people notice.",
    educational: "Let's break this down into one clear insight you can use today.",
  };
  const opener = styleTone[style] ?? styleTone.educational;

  if (duration <= 15) {
    return `Most people overlook ${trimmed}. ${opener} Once you see how it works, everything clicks into place.`;
  }
  if (duration <= 30) {
    return `Here is something fascinating about ${trimmed}. ${opener} Most people assume it is complicated, yet the core principle is remarkably simple. When you focus on what actually drives results, the noise disappears and the real pattern stands out.`;
  }
  if (duration <= 45) {
    return `Have you ever wondered why ${trimmed} captures so much attention? ${opener} At first glance, it looks like an overnight shift. Look closer, though, and you will find three small decisions compounding over time. First, clarity beats speed. Second, consistency builds momentum when motivation fades. And third, the smallest details create the biggest contrast.`;
  }
  return `Let's talk about ${trimmed}, and why it matters more right now than ever before. ${opener} Most people start with the wrong assumption, chasing complexity instead of fundamentals. When you strip away the distractions, three truths remain. First, start with a clear hook that earns attention in the first three seconds. Second, build a rhythm that keeps viewers curious from one moment to the next. Finally, deliver a concrete payoff they will actually remember and share.`;
}

async function generateSeoMetadata(
  title: string,
  transcript: string,
  aspect: string,
): Promise<{ description: string; hashtags: string[] }> {
  const stopWords = new Set([
    "about", "after", "again", "because", "before", "being", "between", "could",
    "every", "first", "found", "going", "great", "never", "other", "people",
    "really", "right", "should", "since", "small", "something", "still", "their",
    "there", "these", "thing", "think", "those", "three", "through", "today",
    "under", "using", "where", "which", "while", "world", "would", "youre",
  ]);
  const words = `${title} ${transcript}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stopWords.has(w));
  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) ?? 0) + 1);
  const topKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([w]) => `#${w}`);

  const baseTags = aspect === "9:16" ? ["#Shorts", "#YouTubeShorts", "#Reels"] : ["#Video", "#Clips"];
  const fallbackTags = Array.from(new Set([...baseTags, ...topKeywords])).slice(0, 8);
  const snippet = transcript ? transcript.trim().slice(0, 220) : title;
  const fallbackDesc = `${title}\n\n${snippet}${transcript.length > 220 ? "..." : ""}\n\n${fallbackTags.join(" ")}`;

  const s = getServerSettings();
  const apiKey = s.openaiApiKey || process.env.OPENAI_API_KEY;
  const baseUrl = (s.openaiBaseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = s.model || "gpt-4o-mini";

  if (!apiKey || s.provider === "heuristic") {
    return { description: fallbackDesc, hashtags: fallbackTags };
  }

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content:
              'Return valid JSON only: {"description": "...", "hashtags": ["#Tag1", "#Tag2"]}. Write a concise, engaging YouTube description (2-3 lines) and 6 relevant hashtags.',
          },
          {
            role: "user",
            content: `Title: ${title}\nAspect: ${aspect}\nTranscript: ${transcript.slice(0, 800)}`,
          },
        ],
        temperature: 0.5,
      }),
    });
    if (!res.ok) return { description: fallbackDesc, hashtags: fallbackTags };
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const raw = data.choices?.[0]?.message?.content?.trim() || "";
    const jsonMatch = /\{[\s\S]*\}/.exec(raw);
    if (!jsonMatch) return { description: fallbackDesc, hashtags: fallbackTags };
    const parsed = JSON.parse(jsonMatch[0]) as { description?: string; hashtags?: string[] };
    const tags = Array.isArray(parsed.hashtags) && parsed.hashtags.length
      ? parsed.hashtags.map((t) => (t.startsWith("#") ? t : `#${t.replace(/\s+/g, "")}`)).slice(0, 8)
      : fallbackTags;
    const desc = parsed.description?.trim() ? `${parsed.description.trim()}\n\n${tags.join(" ")}` : fallbackDesc;
    return { description: desc, hashtags: tags };
  } catch {
    return { description: fallbackDesc, hashtags: fallbackTags };
  }
}

async function generateScriptWithLLM(
  topic: string,
  duration: number,
  style: string,
  language: string,
): Promise<string> {
  const s = getServerSettings();
  const apiKey = s.openaiApiKey || process.env.OPENAI_API_KEY;
  const baseUrl = (s.openaiBaseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = s.model || "gpt-4o-mini";

  if (!apiKey || s.provider === "heuristic") {
    return buildOfflineScript(topic, duration, style);
  }

  const targetWords = Math.max(25, Math.round((duration / 60) * 145));
  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content:
              "You write short-form spoken video scripts for YouTube Shorts and Instagram Reels. Output ONLY the spoken narration words—no stage directions, no hashtags, no emojis, no markdown.",
          },
          {
            role: "user",
            content: `Write a ${style.replace("_", " ")} narration script in language "${language}" about: ${topic}\nTarget length: about ${targetWords} words (~${duration} seconds spoken). Start with a strong hook in the first sentence and end with a memorable payoff.`,
          },
        ],
        temperature: 0.7,
      }),
    });
    if (!res.ok) {
      return buildOfflineScript(topic, duration, style);
    }
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = data.choices?.[0]?.message?.content?.trim();
    return content && content.length > 15 ? content : buildOfflineScript(topic, duration, style);
  } catch {
    return buildOfflineScript(topic, duration, style);
  }
}

async function synthesizeSpeechWav(
  text: string,
  voice: string,
  outWav: string,
  targetDuration: number,
): Promise<void> {
  const scriptPath = path.join(path.dirname(outWav), "tts.ps1");
  const safeText = text.replace(/'/g, "''");
  const safeVoice = voice.replace(/'/g, "''");
  // Rate -1..2 slightly adjusts pacing
  const rate = targetDuration <= 15 ? 1 : 0;
  const ps = [
    "Add-Type -AssemblyName System.Speech",
    "$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer",
    `$voices = $synth.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }`,
    `if ($voices -contains '${safeVoice}') { $synth.SelectVoice('${safeVoice}') }`,
    `$synth.Rate = ${rate}`,
    `$synth.SetOutputToWaveFile('${outWav.replace(/'/g, "''")}')`,
    `$synth.Speak('${safeText}')`,
    "$synth.Dispose()",
  ].join("\n");
  fs.writeFileSync(scriptPath, ps, "utf-8");

  const res = await runProcess("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath], {});
  if (res.code !== 0 || !fs.existsSync(outWav)) {
    throw new Error(`Speech synthesis failed: ${res.stderr || res.stdout}`);
  }
}

async function getMediaDuration(filePath: string): Promise<number> {
  const res = await runProcess(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", filePath],
    {},
  );
  const val = parseFloat(res.stdout.trim());
  return Number.isFinite(val) && val > 0 ? val : 15;
}

async function mixBackgroundMusic(speechWav: string, outWav: string, duration: number): Promise<void> {
  // Subtle warm harmonic ambient bed generated purely with FFmpeg filters, mixed at low level
  const res = await runProcess(
    "ffmpeg",
    [
      "-y",
      "-i",
      speechWav,
      "-f",
      "lavfi",
      "-t",
      duration.toFixed(2),
      "-i",
      "sine=frequency=110:sample_rate=44100",
      "-f",
      "lavfi",
      "-t",
      duration.toFixed(2),
      "-i",
      "sine=frequency=164.81:sample_rate=44100",
      "-filter_complex",
      "[1:a][2:a]amix=inputs=2:duration=shortest,lowpass=f=380,volume=0.045[bed];[0:a]apad[sp];[sp][bed]amix=inputs=2:duration=first:normalize=0[out]",
      "-map",
      "[out]",
      "-t",
      duration.toFixed(2),
      outWav,
    ],
    {},
  );
  if (res.code !== 0 || !fs.existsSync(outWav)) {
    // Fallback to raw speech if mix fails
    fs.copyFileSync(speechWav, outWav);
  }
}

function clipFileUrls(jobId: string, filename: string, srtFilename?: string, thumbnailFilename?: string, version = 1) {
  const base = `/api/jobs/${jobId}/file`;
  return {
    videoUrl: `${base}/${encodeURIComponent(filename)}?v=${version}`,
    downloadUrl: `${base}/${encodeURIComponent(filename)}?download=1&v=${version}`,
    srtUrl: srtFilename ? `${base}/${encodeURIComponent(srtFilename)}?download=1&v=${version}` : undefined,
    thumbnailUrl: thumbnailFilename ? `${base}/${encodeURIComponent(thumbnailFilename)}?v=${version}` : undefined,
  };
}

async function executePromptJob(job: JobRecord): Promise<void> {
  const jobDir = getJobDir(job.id);
  const { settings } = job;
  const serverSettings = getServerSettings();

  updateJob(job.id, {
    status: "processing",
    stage: "downloading",
    progress: 12,
    message: "Preparing script and AI voiceover…",
  });
  appendJobLog(job.id, "Generating script and synthesizing voiceover...");

  const script = await generateScriptWithLLM(job.source, settings.duration, settings.style, settings.language || "en");
  const speechWav = path.join(jobDir, "speech.wav");
  await synthesizeSpeechWav(script, settings.voice || "Microsoft David Desktop", speechWav, settings.duration);

  const speechDur = await getMediaDuration(speechWav);
  const finalDur = Math.max(5, Math.min(settings.duration, Math.max(speechDur + 0.8, Math.min(settings.duration, speechDur + 1.2))));

  const audioWav = path.join(jobDir, "audio.wav");
  if (settings.backgroundMusic) {
    appendJobLog(job.id, "Mixing subtle ambient background music...");
    await mixBackgroundMusic(speechWav, audioWav, finalDur);
  } else {
    fs.copyFileSync(speechWav, audioWav);
  }

  updateJob(job.id, {
    stage: "transcribing",
    progress: 38,
    message: "Generating styled visuals & preparing Whisper transcription…",
  });
  appendJobLog(job.id, `Rendering ${settings.style} visuals (${settings.aspect})...`);

  const baseMp4 = path.join(jobDir, "base.mp4");
  const visualsScript = path.join(FLUXCLIP_ROOT, "web", "lib", "server", "make_visuals.py");
  const visRes = await runProcess(
    PYTHON_EXE,
    [
      visualsScript,
      "--audio",
      audioWav,
      "--out",
      baseMp4,
      "--duration",
      finalDur.toFixed(2),
      "--aspect",
      settings.aspect,
      "--style",
      settings.style,
    ],
    { onLine: (l) => appendJobLog(job.id, l) },
  );
  if (visRes.code !== 0 || !fs.existsSync(baseMp4)) {
    throw new Error(`Visual generation failed: ${visRes.stderr || visRes.stdout}`);
  }

  updateJob(job.id, {
    stage: "analyzing",
    progress: 62,
    message: "Transcribing word-level timestamps with FluxClip Whisper…",
  });
  const quality = serverSettings.whisperQuality || "fast";
  const txRes = await runProcess(
    FLUXCLIP_EXE,
    ["transcribe", baseMp4, "--whisper-model", quality, ...(settings.language ? ["--language", settings.language] : [])],
    { env: buildServerEnv(), onLine: (l) => appendJobLog(job.id, l) },
  );
  if (txRes.code !== 0) {
    appendJobLog(job.id, `Whisper note: ${txRes.stderr}`);
  }

  updateJob(job.id, {
    stage: "rendering",
    progress: 78,
    message: `Rendering final MP4 with FluxClip (${settings.captionStyle} captions)…`,
  });

  const outFilename = "01_generated-short.mp4";
  const outMp4 = path.join(jobDir, outFilename);
  const renderArgs = [
    "render",
    baseMp4,
    "--start",
    "0",
    "--end",
    finalDur.toFixed(2),
    "-o",
    outMp4,
    "--title",
    job.title.slice(0, 60),
    "--whisper-model",
    quality,
    "--aspect",
    settings.aspect,
    "--layout",
    "fit",
    "--captions",
    settings.captionStyle,
  ];
  if (settings.wordsPerCaption) renderArgs.push("--words", String(settings.wordsPerCaption));
  if (!settings.headline) renderArgs.push("--no-headline");
  if (settings.language) renderArgs.push("--language", settings.language);

  const renderRes = await runProcess(FLUXCLIP_EXE, renderArgs, {
    env: buildServerEnv(),
    onLine: (l) => appendJobLog(job.id, l),
  });
  if (renderRes.code !== 0 || !fs.existsSync(outMp4)) {
    throw new Error(`FluxClip render failed: ${renderRes.stderr || renderRes.stdout}`);
  }

  const srtFilename = "01_generated-short.srt";
  const hasSrt = fs.existsSync(path.join(jobDir, srtFilename));
  const thumbFilename = "01_generated-short.jpg";
  const thumbPath = path.join(jobDir, thumbFilename);
  await runProcess(
    "ffmpeg",
    ["-y", "-ss", "0.5", "-i", outMp4, "-frames:v", "1", "-q:v", "3", thumbPath],
    {},
  );
  const hasThumb = fs.existsSync(thumbPath);

  const actualDur = await getMediaDuration(outMp4);
  const seo = await generateSeoMetadata(job.title, script, settings.aspect);
  const urls = clipFileUrls(job.id, outFilename, hasSrt ? srtFilename : undefined, hasThumb ? thumbFilename : undefined);
  const clip: GeneratedClip = {
    id: `${job.id}-1`,
    idx: 1,
    title: job.title,
    headline: job.title,
    description: seo.description,
    hashtags: seo.hashtags,
    start: 0,
    end: Number(actualDur.toFixed(2)),
    duration: Number(actualDur.toFixed(2)),
    transcript: script,
    filename: outFilename,
    srtFilename: hasSrt ? srtFilename : undefined,
    thumbnailFilename: hasThumb ? thumbFilename : undefined,
    ...urls,
  };

  updateJob(job.id, {
    status: "completed",
    stage: "completed",
    progress: 100,
    message: "Video generated and ready to preview & download.",
    clips: [clip],
  });
}

async function executeClipJob(job: JobRecord): Promise<void> {
  const jobDir = getJobDir(job.id);
  const { settings } = job;
  const serverSettings = getServerSettings();

  updateJob(job.id, {
    status: "processing",
    stage: "downloading",
    progress: 10,
    message: job.mode === "youtube" ? "Downloading YouTube video via FluxClip…" : "Preparing uploaded video…",
  });

  const minLen = Math.max(8, Math.min(20, settings.duration - 5));
  const maxLen = settings.duration;
  const args = [
    "run",
    job.source,
    "-o",
    jobDir,
    "-n",
    String(settings.numClips),
    "--min",
    String(minLen),
    "--max",
    String(maxLen),
    "--aspect",
    settings.aspect,
    "--layout",
    settings.layout || "auto",
    "--captions",
    settings.captionStyle,
    "--whisper-model",
    serverSettings.whisperQuality || "fast",
  ];

  if (settings.wordsPerCaption) {
    args.push("--words", String(settings.wordsPerCaption));
  }

  if (serverSettings.provider && serverSettings.provider !== "auto") {
    args.push("--provider", serverSettings.provider);
  }
  if (serverSettings.model) {
    args.push("--model", serverSettings.model);
  }
  if (settings.language) {
    args.push("--language", settings.language);
  }
  if (settings.prompt) {
    args.push("--prompt", settings.prompt);
  }
  if (!settings.headline) {
    args.push("--no-headline");
  }

  let res = await runProcess(FLUXCLIP_EXE, args, {
    env: buildServerEnv(),
    onLine: (line) => {
      appendJobLog(job.id, line);
      const low = line.toLowerCase();
      if (low.includes("loading") || low.includes("download")) {
        updateJob(job.id, { stage: "downloading", progress: 20, message: line });
      } else if (low.includes("transcrib")) {
        updateJob(job.id, { stage: "transcribing", progress: 42, message: line });
      } else if (low.includes("finding") || low.includes("highlight") || low.includes("viral")) {
        updateJob(job.id, { stage: "analyzing", progress: 65, message: line });
      } else if (low.includes("rendering")) {
        updateJob(job.id, { stage: "rendering", progress: 82, message: line });
      }
    },
  });

  if (res.code !== 0) {
    const combinedErr = `${res.stderr}\n${res.stdout}`.toLowerCase();
    const isLlmFailure =
      combinedErr.includes("llm request failed") ||
      combinedErr.includes("usage credits") ||
      combinedErr.includes("402") ||
      combinedErr.includes("401");
    if (isLlmFailure && serverSettings.provider !== "heuristic") {
      appendJobLog(job.id, "AI provider returned an API/credits error — falling back to FluxClip offline heuristic...");
      updateJob(job.id, {
        stage: "analyzing",
        progress: 65,
        message: "AI provider unavailable — falling back to offline highlight picker…",
      });
      const fallbackArgs = args.filter((a, idx) => a !== "--provider" && args[idx - 1] !== "--provider" && a !== "--model" && args[idx - 1] !== "--model");
      fallbackArgs.push("--provider", "heuristic");
      res = await runProcess(FLUXCLIP_EXE, fallbackArgs, {
        env: buildServerEnv(),
        onLine: (line) => {
          appendJobLog(job.id, line);
          const low = line.toLowerCase();
          if (low.includes("rendering")) {
            updateJob(job.id, { stage: "rendering", progress: 82, message: line });
          }
        },
      });
    }
    if (res.code !== 0) {
      throw new Error(res.stderr || res.stdout || `fluxclip exited with code ${res.code}`);
    }
  }

  const clipsJsonPath = path.join(jobDir, "clips.json");
  const clips: GeneratedClip[] = [];

  if (fs.existsSync(clipsJsonPath)) {
    const raw = JSON.parse(fs.readFileSync(clipsJsonPath, "utf-8"));
    const items = Array.isArray(raw) ? raw : raw.clips ?? [];
    for (let idx = 0; idx < items.length; idx++) {
      const c = items[idx] as Record<string, unknown>;
      const file = String(c.file ?? c.path ?? "");
      const filename = file ? path.basename(file) : "";
      if (!filename || !fs.existsSync(path.join(jobDir, filename))) continue;
      const stem = path.basename(filename, path.extname(filename));
      const srtFilename = fs.existsSync(path.join(jobDir, `${stem}.srt`)) ? `${stem}.srt` : undefined;
      const thumbFilename = fs.existsSync(path.join(jobDir, `${stem}.jpg`)) ? `${stem}.jpg` : undefined;
      const start = Number(c.start ?? 0);
      const end = Number(c.end ?? 0);
      const clipTitle = String(c.title || `Clip ${idx + 1}`);
      const clipTranscript = c.transcript ? String(c.transcript) : "";
      const seo = await generateSeoMetadata(clipTitle, clipTranscript, settings.aspect);
      const existingTags = Array.isArray(c.hashtags) ? c.hashtags.map(String) : [];
      const hashtags = existingTags.length ? existingTags : seo.hashtags;
      const description = c.caption ? `${String(c.caption)}\n\n${hashtags.join(" ")}` : seo.description;
      clips.push({
        id: `${job.id}-${idx + 1}`,
        idx: idx + 1,
        title: clipTitle,
        headline: c.headline ? String(c.headline) : undefined,
        description,
        hashtags,
        start,
        end,
        duration: Number((end - start).toFixed(2)),
        score: typeof c.score === "number" ? c.score : undefined,
        transcript: clipTranscript || undefined,
        filename,
        srtFilename,
        thumbnailFilename: thumbFilename,
        ...clipFileUrls(job.id, filename, srtFilename, thumbFilename),
      });
    }
  }

  if (clips.length === 0) {
    const mp4s = fs.readdirSync(jobDir).filter((f) => f.endsWith(".mp4")).sort();
    for (let i = 0; i < mp4s.length; i++) {
      const filename = mp4s[i];
      const stem = path.basename(filename, ".mp4");
      const srtFilename = fs.existsSync(path.join(jobDir, `${stem}.srt`)) ? `${stem}.srt` : undefined;
      const thumbFilename = fs.existsSync(path.join(jobDir, `${stem}.jpg`)) ? `${stem}.jpg` : undefined;
      const dur = await getMediaDuration(path.join(jobDir, filename));
      clips.push({
        id: `${job.id}-${i + 1}`,
        idx: i + 1,
        title: stem.replace(/^\d+_/, "").replace(/-/g, " "),
        start: 0,
        end: dur,
        duration: Number(dur.toFixed(2)),
        filename,
        srtFilename,
        thumbnailFilename: thumbFilename,
        ...clipFileUrls(job.id, filename, srtFilename, thumbFilename),
      });
    }
  }

  if (clips.length === 0) {
    throw new Error("FluxClip completed but produced no MP4 clips.");
  }

  updateJob(job.id, {
    status: "completed",
    stage: "completed",
    progress: 100,
    message: `Completed ${clips.length} clip${clips.length > 1 ? "s" : ""}.`,
    clips,
  });
}

async function processQueue(): Promise<void> {
  if (activeCount >= MAX_CONCURRENT || queue.length === 0) return;
  const jobId = queue.shift()!;
  const job = getJob(jobId);
  if (!job) {
    processQueue();
    return;
  }

  activeCount++;
  try {
    if (job.mode === "prompt") {
      await executePromptJob(job);
    } else {
      await executeClipJob(job);
    }
  } catch (err) {
    const msg = (err as Error).message || String(err);
    appendJobLog(job.id, `ERROR: ${msg}`);
    updateJob(job.id, {
      status: "failed",
      message: "Generation failed",
      error: msg,
      troubleshooting: makeTroubleshooting(msg, job.mode),
    });
  } finally {
    activeCount--;
    processQueue();
  }
}

export function enqueueJob(params: {
  mode: JobMode;
  title: string;
  source: string;
  settings: JobSettings;
}): JobRecord {
  const id = crypto.randomBytes(6).toString("hex");
  const now = Date.now();
  const job: JobRecord = {
    id,
    mode: params.mode,
    title: params.title.trim() || "Untitled Video",
    source: params.source.trim(),
    status: "queued",
    stage: "downloading",
    progress: 0,
    message: "Queued for generation…",
    logs: [],
    settings: params.settings,
    clips: [],
    createdAt: now,
    updatedAt: now,
  };
  saveJob(job);
  queue.push(id);
  setImmediate(() => processQueue());
  return job;
}

export function retryJob(id: string): JobRecord | undefined {
  const job = getJob(id);
  if (!job) return undefined;
  const updated = updateJob(id, {
    status: "queued",
    stage: "downloading",
    progress: 0,
    message: "Re-queued for generation…",
    error: undefined,
    troubleshooting: undefined,
    logs: [],
    clips: [],
  });
  queue.push(id);
  setImmediate(() => processQueue());
  return updated;
}

export async function reRenderClip(
  jobId: string,
  clipId: string,
  patch: {
    title?: string;
    start?: number;
    end?: number;
    captionStyle?: JobSettings["captionStyle"];
    aspect?: JobSettings["aspect"];
    headline?: boolean;
    caption?: string;
    hashtags?: string[];
  },
): Promise<JobRecord> {
  const job = getJob(jobId);
  if (!job) throw new Error("Job not found");
  const idx = job.clips.findIndex((c) => c.id === clipId);
  if (idx < 0) throw new Error("Clip not found");

  const clip = job.clips[idx];
  const jobDir = getJobDir(job.id);
  const serverSettings = getServerSettings();

  const nextTitle = patch.title?.trim() || clip.title;
  const nextStart = patch.start !== undefined ? Math.max(0, patch.start) : clip.start;
  const nextEnd = patch.end !== undefined ? Math.max(nextStart + 2, patch.end) : clip.end;
  const nextCaptionStyle = patch.captionStyle ?? clip.captionStyle ?? job.settings.captionStyle;
  const nextAspect = patch.aspect ?? clip.aspect ?? job.settings.aspect;
  const nextHeadline = patch.headline ?? job.settings.headline;
  const nextVersion = (clip.version ?? 1) + 1;

  // Locate source media: prompt base.mp4, uploaded file, or YouTube URL (cached by fluxclip)
  const baseMp4 = path.join(jobDir, "base.mp4");
  const sourceInput = job.mode === "prompt" && fs.existsSync(baseMp4) ? baseMp4 : job.source;

  const outMp4 = path.join(jobDir, clip.filename);
  const renderArgs = [
    "render",
    sourceInput,
    "--start",
    nextStart.toFixed(2),
    "--end",
    nextEnd.toFixed(2),
    "-o",
    outMp4,
    "--title",
    nextTitle.slice(0, 60),
    "--whisper-model",
    serverSettings.whisperQuality || "fast",
    "--aspect",
    nextAspect,
    "--layout",
    job.mode === "prompt" ? "fit" : job.settings.layout || "auto",
    "--captions",
    nextCaptionStyle,
  ];
  if (!nextHeadline) renderArgs.push("--no-headline");
  if (job.settings.language) renderArgs.push("--language", job.settings.language);

  const res = await runProcess(FLUXCLIP_EXE, renderArgs, {
    env: buildServerEnv(),
    onLine: (l) => appendJobLog(job.id, l),
  });
  if (res.code !== 0 || !fs.existsSync(outMp4)) {
    throw new Error(`Re-render failed: ${res.stderr || res.stdout}`);
  }

  const stem = path.basename(clip.filename, path.extname(clip.filename));
  const srtFilename = `${stem}.srt`;
  const hasSrt = fs.existsSync(path.join(jobDir, srtFilename));
  const thumbFilename = `${stem}.jpg`;
  const thumbPath = path.join(jobDir, thumbFilename);
  await runProcess("ffmpeg", ["-y", "-ss", "0.5", "-i", outMp4, "-frames:v", "1", "-q:v", "3", thumbPath], {});
  const hasThumb = fs.existsSync(thumbPath);

  const actualDur = await getMediaDuration(outMp4);
  const updatedClip: GeneratedClip = {
    ...clip,
    title: nextTitle,
    headline: nextTitle,
    caption: patch.caption !== undefined ? patch.caption : clip.caption,
    hashtags: patch.hashtags !== undefined ? patch.hashtags : clip.hashtags,
    start: Number(nextStart.toFixed(2)),
    end: Number(nextEnd.toFixed(2)),
    duration: Number(actualDur.toFixed(2)),
    aspect: nextAspect,
    captionStyle: nextCaptionStyle,
    version: nextVersion,
    srtFilename: hasSrt ? srtFilename : undefined,
    thumbnailFilename: hasThumb ? thumbFilename : undefined,
    ...clipFileUrls(job.id, clip.filename, hasSrt ? srtFilename : undefined, hasThumb ? thumbFilename : undefined, nextVersion),
  };

  const nextClips = [...job.clips];
  nextClips[idx] = updatedClip;
  const updatedJob = updateJob(job.id, { clips: nextClips });
  return updatedJob!;
}
