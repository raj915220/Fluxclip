"use client";

import { useEffect, useState } from "react";
import { Check, Cpu, Eye, EyeOff, Wrench } from "lucide-react";
import { FlowButton } from "@/components/ui/flow-button";
import { McpToolInfo, PublicSettings, studioApi } from "@/lib/studio-client";

const PROVIDERS = [
  { key: "auto", name: "Auto", desc: "Claude if set, then OpenAI, then Ollama, else offline" },
  { key: "anthropic", name: "Claude", desc: "Highlight picks with an Anthropic API key" },
  { key: "openai", name: "OpenAI / Compatible", desc: "OpenAI, Ollama Cloud, Groq, OpenRouter, or LM Studio" },
  { key: "ollama", name: "Ollama (Local)", desc: "Local Ollama instance" },
  { key: "heuristic", name: "Offline heuristic", desc: "Zero-key offline clip selection" },
] as const;

const QUALITIES = [
  { key: "fast", name: "Fast", desc: "Whisper base (fastest on CPU)" },
  { key: "balanced", name: "Balanced", desc: "Whisper small" },
  { key: "best", name: "Best", desc: "Whisper large-v3-turbo" },
  { key: "auto", name: "Auto", desc: "large-v3-turbo on GPU, small on CPU" },
] as const;

export default function SettingsPage() {
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [mcpTools, setMcpTools] = useState<{ connected: boolean; tools: McpToolInfo[]; error?: string } | null>(null);
  const [provider, setProvider] = useState("auto");
  const [model, setModel] = useState("");
  const [whisperQuality, setWhisperQuality] = useState("fast");
  const [openaiBaseUrl, setOpenaiBaseUrl] = useState("");
  const [ollamaHost, setOllamaHost] = useState("http://localhost:11434");
  const [anthropicApiKey, setAnthropicApiKey] = useState("");
  const [openaiApiKey, setOpenaiApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    studioApi
      .getSettings()
      .then((s) => {
        setSettings(s);
        setProvider(s.provider);
        setModel(s.model);
        setWhisperQuality(s.whisperQuality);
        setOpenaiBaseUrl(s.openaiBaseUrl);
        setOllamaHost(s.ollamaHost);
      })
      .catch((e) => setError((e as Error).message));

    studioApi.getMcpTools().then(setMcpTools).catch(() => {});
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const payload: Record<string, string> = {
        provider,
        model,
        whisperQuality,
        openaiBaseUrl,
        ollamaHost,
      };
      if (anthropicApiKey.trim()) payload.anthropicApiKey = anthropicApiKey.trim();
      if (openaiApiKey.trim()) payload.openaiApiKey = openaiApiKey.trim();
      const updated = await studioApi.saveSettings(payload);
      setSettings(updated);
      setAnthropicApiKey("");
      setOpenaiApiKey("");
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-6 pb-20 pt-20 md:px-8 md:pt-8">
      <header className="mb-8 border-b border-line pb-5">
        <h1 className="text-2xl font-medium tracking-tight text-primary md:text-[28px]">Settings</h1>
        <p className="mt-1 text-sm text-secondary">
          Credentials are stored only on your local server and never sent to the browser
        </p>
      </header>

      <form onSubmit={handleSave} className="space-y-6">
        <section className="rounded-[16px] border border-line bg-card p-5">
          <h2 className="mb-3 text-sm font-medium text-primary">AI provider</h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {PROVIDERS.map((p) => {
              const selected = provider === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setProvider(p.key)}
                  className={`rounded-[10px] border p-3.5 text-left transition-[border-color,background-color] duration-150 ${
                    selected
                      ? "border-white/25 bg-raised shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : "border-line bg-panel hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between text-sm font-medium text-primary">
                    {p.name}
                    {selected && <Check size={15} strokeWidth={1.5} className="text-accent" />}
                  </div>
                  <p className="mt-1 text-xs text-muted">{p.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-4 rounded-[16px] border border-line bg-card p-5">
          <h2 className="text-sm font-medium text-primary">Server-side credentials</h2>
          <div>
            <label className="label" htmlFor="ak">Anthropic API key</label>
            <div className="relative">
              <input
                id="ak"
                type={showKey ? "text" : "password"}
                className="input pr-10 font-mono text-[13px]"
                value={anthropicApiKey}
                onChange={(e) => setAnthropicApiKey(e.target.value)}
                placeholder={settings?.anthropicApiKeySet ? "Saved on server — enter new key to replace" : "sk-ant-"}
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-primary"
                aria-label={showKey ? "Hide key" : "Show key"}
              >
                {showKey ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="ok">OpenAI / compatible API key</label>
              <input
                id="ok"
                type={showKey ? "text" : "password"}
                className="input font-mono text-[13px]"
                value={openaiApiKey}
                onChange={(e) => setOpenaiApiKey(e.target.value)}
                placeholder={settings?.openaiApiKeySet ? "Saved on server — enter new key to replace" : "sk-"}
              />
            </div>
            <div>
              <label className="label" htmlFor="ob">OpenAI base URL</label>
              <input
                id="ob"
                className="input font-mono text-[13px]"
                value={openaiBaseUrl}
                onChange={(e) => setOpenaiBaseUrl(e.target.value)}
                placeholder="https://api.openai.com/v1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="oh">Ollama host</label>
              <input
                id="oh"
                className="input font-mono text-[13px]"
                value={ollamaHost}
                onChange={(e) => setOllamaHost(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="model">Model override</label>
              <input
                id="model"
                className="input font-mono text-[13px]"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="claude-sonnet-4-5"
              />
            </div>
          </div>
        </section>

        <section className="rounded-[16px] border border-line bg-card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-medium text-primary">
            <Cpu size={16} strokeWidth={1.5} className="text-muted" />
            <span>Whisper transcription quality</span>
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {QUALITIES.map((q) => {
              const selected = whisperQuality === q.key;
              return (
                <button
                  key={q.key}
                  type="button"
                  onClick={() => setWhisperQuality(q.key)}
                  className={`rounded-[10px] border p-3.5 text-left transition-[border-color,background-color] duration-150 ${
                    selected
                      ? "border-white/25 bg-raised shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : "border-line bg-panel hover:border-white/20"
                  }`}
                >
                  <div className="flex items-center justify-between text-sm font-medium text-primary">
                    {q.name}
                    {selected && <Check size={15} strokeWidth={1.5} className="text-accent" />}
                  </div>
                  <p className="mt-1 text-xs text-muted">{q.desc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <div className="rounded-[10px] border border-negative/40 bg-negative/10 p-3.5 text-sm text-[#f5b7b9]">
            {error}
          </div>
        )}

        <div className="flex items-center gap-3">
          <FlowButton
            type="submit"
            disabled={saving}
            text={saving ? "Saving" : "Save settings"}
            variant="primary"
          />
          {saved && <span className="text-sm text-positive">Settings saved</span>}
        </div>
      </form>

      <section className="mt-10 rounded-[16px] border border-line bg-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-medium text-primary">
            <Wrench size={16} strokeWidth={1.5} className="text-muted" />
            <span>FluxClip MCP tools</span>
          </h2>
          {mcpTools && (
            <span className={`font-mono text-xs tabular-nums ${mcpTools.connected ? "text-positive" : "text-negative"}`}>
              {mcpTools.connected ? `Connected (${mcpTools.tools.length})` : "Disconnected"}
            </span>
          )}
        </div>
        {!mcpTools ? (
          <p className="text-xs text-muted">Querying fluxclip-mcp</p>
        ) : mcpTools.tools.length === 0 ? (
          <p className="text-xs text-[#f5b7b9]">{mcpTools.error || "No tools returned"}</p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {mcpTools.tools.map((t) => (
              <div key={t.name} className="rounded-[10px] border border-line bg-panel p-3.5">
                <p className="font-mono text-xs font-medium text-accent">{t.name}</p>
                <p className="mt-1 line-clamp-2 text-xs text-secondary">{t.description}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
