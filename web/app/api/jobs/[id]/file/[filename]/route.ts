import fs from "fs";
import path from "path";
import { JOBS_DIR } from "@/lib/server/paths";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME: Record<string, string> = {
  ".mp4": "video/mp4",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".srt": "application/x-subrip; charset=utf-8",
};

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string; filename: string }> },
) {
  const { id, filename } = await params;
  // Prevent directory traversal
  const safeId = path.basename(id);
  const safeFile = path.basename(decodeURIComponent(filename));
  const fullPath = path.join(JOBS_DIR, safeId, safeFile);

  if (!fs.existsSync(fullPath)) {
    return Response.json({ error: "File not found" }, { status: 404 });
  }

  const stat = fs.statSync(fullPath);
  const ext = path.extname(safeFile).toLowerCase();
  const contentType = MIME[ext] || "application/octet-stream";
  const url = new URL(req.url);
  const isDownload = url.searchParams.get("download") === "1";

  const headers = new Headers({
    "Content-Type": contentType,
    "Accept-Ranges": "bytes",
  });
  if (isDownload) {
    headers.set("Content-Disposition", `attachment; filename="${safeFile}"`);
  }

  const range = req.headers.get("range");
  if (range && !isDownload) {
    const match = /bytes=(\d+)-(\d*)/.exec(range);
    if (match) {
      const start = parseInt(match[1], 10);
      const end = match[2] ? Math.min(parseInt(match[2], 10), stat.size - 1) : stat.size - 1;
      if (start >= stat.size || start > end) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${stat.size}` },
        });
      }
      const chunkSize = end - start + 1;
      headers.set("Content-Range", `bytes ${start}-${end}/${stat.size}`);
      headers.set("Content-Length", String(chunkSize));
      const stream = fs.createReadStream(fullPath, { start, end });
      return new Response(stream as unknown as ReadableStream, { status: 206, headers });
    }
  }

  headers.set("Content-Length", String(stat.size));
  const stream = fs.createReadStream(fullPath);
  return new Response(stream as unknown as ReadableStream, { status: 200, headers });
}
