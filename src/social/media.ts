/**
 * Local media checks before upload, against the IG User Media reference (Reels and images). Runs only on the
 * tech lead's machine (social approve), never in CI. Reads `ffmpeg -i` output, because the repo ships
 * ffmpeg-static (.cache/video) and no ffprobe.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";

export interface Probe {
  durationS: number;
  video?: { codec: string; width: number; height: number; fps: number };
  audio?: { codec: string; sampleRate: number; channels: number };
}

export const LIMITS = {
  reel: { minS: 3, maxS: 15 * 60, maxBytes: 300 * 1024 * 1024, minFps: 23, maxFps: 60, maxSampleRate: 48_000 },
  image: { maxBytes: 8 * 1024 * 1024, minWidth: 320, maxWidth: 1440, minRatio: 4 / 5, maxRatio: 1.91 },
  cover: { maxBytes: 8 * 1024 * 1024 },
  story: { maxImageBytes: 8 * 1024 * 1024, maxVideoBytes: 100 * 1024 * 1024, minS: 3, maxS: 60 },
} as const;

/** 3:4 (the carousel format of the strategy) is below Meta's documented 4:5 floor; some reports say it works. */
const THREE_FOUR = 3 / 4;

export function parseProbe(text: string): Probe {
  const d = text.match(/Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/);
  const durationS = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : 0;
  const probe: Probe = { durationS };
  const v = text.match(/Stream #\S+.*?: Video: (\w+).*?, (\d{2,5})x(\d{2,5})[ ,](?:.*?, ([\d.]+) fps)?/);
  if (v) probe.video = { codec: v[1]!, width: Number(v[2]), height: Number(v[3]), fps: v[4] ? Number(v[4]) : 0 };
  const a = text.match(/Stream #\S+.*?: Audio: (\w+).*?, (\d+) Hz, (mono|stereo|[\d.]+(?: channels)?)/);
  if (a) {
    const ch = a[3] === "mono" ? 1 : a[3] === "stereo" ? 2 : Number.parseInt(a[3]!, 10);
    probe.audio = { codec: a[1]!, sampleRate: Number(a[2]), channels: ch };
  }
  return probe;
}

export interface Check {
  errors: string[];
  warnings: string[];
}

export function checkReel(p: Probe, bytes: number): Check {
  const L = LIMITS.reel;
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!p.video) errors.push("sem trilha de vídeo");
  else {
    if (!["h264", "hevc"].includes(p.video.codec)) errors.push(`codec de vídeo ${p.video.codec} (use H.264 ou HEVC)`);
    if (p.video.fps && (p.video.fps < L.minFps || p.video.fps > L.maxFps)) errors.push(`${p.video.fps} fps (de ${L.minFps} a ${L.maxFps})`);
    if (Math.abs(p.video.width / p.video.height - 9 / 16) > 0.01) warnings.push(`${p.video.width}×${p.video.height} não é 9:16: o Reels corta`);
  }
  if (p.durationS < L.minS || p.durationS > L.maxS) errors.push(`${p.durationS.toFixed(1)} s (de ${L.minS} s a 15 min)`);
  if (bytes > L.maxBytes) errors.push(`${mb(bytes)} (máximo 300 MB)`);
  if (p.audio) {
    if (p.audio.codec !== "aac") errors.push(`áudio ${p.audio.codec} (use AAC)`);
    if (p.audio.sampleRate > L.maxSampleRate) errors.push(`áudio a ${p.audio.sampleRate} Hz (máximo 48 kHz)`);
    if (p.audio.channels > 2) errors.push(`${p.audio.channels} canais de áudio (máximo 2)`);
  }
  return { errors, warnings };
}

export function checkImage(p: Probe, bytes: number, ext: string): Check {
  const L = LIMITS.image;
  const errors: string[] = [];
  const warnings: string[] = [];
  if (![".jpg", ".jpeg"].includes(ext.toLowerCase()) || (p.video && p.video.codec !== "mjpeg")) errors.push("a API só aceita JPEG");
  if (bytes > L.maxBytes) errors.push(`${mb(bytes)} (máximo 8 MB)`);
  if (p.video) {
    const { width, height } = p.video;
    const ratio = width / height;
    if (width < L.minWidth) errors.push(`largura ${width} px (mínimo ${L.minWidth})`);
    if (width > L.maxWidth) warnings.push(`largura ${width} px: o Instagram reduz para ${L.maxWidth}`);
    if (ratio > L.maxRatio + 0.005) errors.push(`proporção ${width}×${height} mais larga que 1,91:1`);
    else if (Math.abs(ratio - THREE_FOUR) < 0.005) warnings.push("3:4 fica abaixo do 4:5 documentado pela Meta: confira o primeiro carrossel publicado");
    else if (ratio < L.minRatio - 0.005) errors.push(`proporção ${width}×${height} mais alta que 4:5`);
  } else errors.push("não deu para ler a imagem");
  return { errors, warnings };
}

export function checkCover(p: Probe, bytes: number, ext: string): Check {
  const errors: string[] = [];
  if (![".jpg", ".jpeg"].includes(ext.toLowerCase())) errors.push("a capa precisa ser JPEG");
  if (bytes > LIMITS.cover.maxBytes) errors.push(`capa com ${mb(bytes)} (máximo 8 MB)`);
  if (!p.video) errors.push("não deu para ler a capa");
  return { errors, warnings: [] };
}

/** Stories: 9:16 is what fills the screen; anything else gets bars, so it is a warning. */
export function checkStory(p: Probe, bytes: number, ext: string, isVideo: boolean): Check {
  const L = LIMITS.story;
  const errors: string[] = [];
  const warnings: string[] = [];
  if (isVideo) {
    const reel = checkReel(p, bytes);
    errors.push(...reel.errors.filter((e) => !e.includes(" s (de ") && !e.includes("MB (máximo")));
    if (p.durationS < L.minS || p.durationS > L.maxS) errors.push(`story de ${p.durationS.toFixed(1)} s (de ${L.minS} a ${L.maxS} s)`);
    if (bytes > L.maxVideoBytes) errors.push(`story com ${mb(bytes)} (máximo 100 MB)`);
  } else {
    if (![".jpg", ".jpeg"].includes(ext.toLowerCase())) errors.push("a API só aceita JPEG");
    if (bytes > L.maxImageBytes) errors.push(`story com ${mb(bytes)} (máximo 8 MB)`);
  }
  if (!p.video) errors.push("não deu para ler o story");
  else if (Math.abs(p.video.width / p.video.height - 9 / 16) > 0.01) warnings.push(`story em ${p.video.width}×${p.video.height}: fora de 9:16 sai com faixas`);
  return { errors, warnings };
}

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function ffmpegPath(root: string): string {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  const local = join(root, ".cache/video/node_modules/ffmpeg-static/ffmpeg");
  return existsSync(local) ? local : "ffmpeg";
}

export function probeFile(ffmpeg: string, file: string): Probe {
  // `ffmpeg -i` with no output exits 1 and prints the streams on stderr.
  const r = spawnSync(ffmpeg, ["-hide_banner", "-i", file], { encoding: "utf8" });
  if (r.error) throw new Error(`ffmpeg não encontrado (${ffmpeg}): defina FFMPEG_PATH`);
  return parseProbe(r.stderr);
}

/**
 * Copy of the reel fit for the API, without touching the picture: video copied as is, audio re-encoded to
 * AAC 48 kHz stereo (our renders come out at 96 kHz, above the limit), moov atom up front (faststart).
 */
export function normalizeReel(ffmpeg: string, file: string, outDir: string): string {
  mkdirSync(outDir, { recursive: true });
  const out = join(outDir, `${basename(file, extname(file))}.mp4`);
  execFileSync(
    ffmpeg,
    ["-hide_banner", "-loglevel", "error", "-y", "-i", file, "-map", "0:v:0", "-map", "0:a:0?", "-c:v", "copy", "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "160k", "-movflags", "+faststart", out],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
  return out;
}

export const fileBytes = (file: string) => statSync(file).size;
