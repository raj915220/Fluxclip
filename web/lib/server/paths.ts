import path from "path";
import fs from "fs";

function resolveFluxClipRoot(): string {
  const cwd = process.cwd();
  // When running from fluxclip/web, parent is fluxclip root
  const parent = path.resolve(cwd, "..");
  if (fs.existsSync(path.join(parent, ".venv")) && fs.existsSync(path.join(parent, "pyproject.toml"))) {
    return parent;
  }
  if (fs.existsSync(path.join(cwd, ".venv")) && fs.existsSync(path.join(cwd, "pyproject.toml"))) {
    return cwd;
  }
  return parent;
}

export const FLUXCLIP_ROOT = resolveFluxClipRoot();
const IS_WIN = process.platform === "win32";
const BIN_DIR = path.join(FLUXCLIP_ROOT, ".venv", IS_WIN ? "Scripts" : "bin");

export const FLUXCLIP_EXE = path.join(BIN_DIR, IS_WIN ? "fluxclip.exe" : "fluxclip");
export const FLUXCLIP_MCP_EXE = path.join(BIN_DIR, IS_WIN ? "fluxclip-mcp.exe" : "fluxclip-mcp");
export const PYTHON_EXE = path.join(BIN_DIR, IS_WIN ? "python.exe" : "python");

export const DATA_DIR = path.join(FLUXCLIP_ROOT, ".studio-data");
export const JOBS_DIR = path.join(DATA_DIR, "jobs");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
export const JOBS_FILE = path.join(DATA_DIR, "jobs.json");
export const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");

export function ensureDataDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(JOBS_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

/**
 * Ensures WinGet / standard FFmpeg bin directories are on PATH even if the
 * user's terminal was opened before `winget install Gyan.FFmpeg`.
 */
export function getEnrichedPath(): string {
  const current = process.env.PATH || process.env.Path || "";
  if (!IS_WIN) return current;

  const extra: string[] = [];
  const localApp = process.env.LOCALAPPDATA;
  if (localApp) {
    const links = path.join(localApp, "Microsoft", "WinGet", "Links");
    if (fs.existsSync(links)) extra.push(links);

    const pkgs = path.join(localApp, "Microsoft", "WinGet", "Packages");
    if (fs.existsSync(pkgs)) {
      try {
        for (const pkg of fs.readdirSync(pkgs)) {
          if (pkg.toLowerCase().includes("ffmpeg")) {
            const pkgDir = path.join(pkgs, pkg);
            for (const sub of fs.readdirSync(pkgDir)) {
              const bin = path.join(pkgDir, sub, "bin");
              if (fs.existsSync(path.join(bin, "ffmpeg.exe"))) extra.push(bin);
            }
          }
        }
      } catch {}
    }
  }
  const combined = [...extra, ...current.split(";").filter(Boolean)];
  return Array.from(new Set(combined)).join(";");
}
