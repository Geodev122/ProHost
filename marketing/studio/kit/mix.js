#!/usr/bin/env node
/* Score a rendered video: sound effects on the motion cues, optional voice, optional music ducked under the voice,
 * loudness-normalised for social (-14 LUFS, true peak at most -1.5 dB after the AAC encode).
 *
 * usage: node mix.js <video> [--cues <x_cues.json>] [--voice v.wav] [--voice-at 0.2] [--music m.mp3] [--music-db -16]
 *                    [--sfx-db -2] [--no-sfx] [--keep-audio] [--lufs -14] [--tp -2.5] [--no-pre-limit] [--out <file>]
 * --tp is the limiter's target; -2.5 leaves room for the encoder so the file measures <= -1.5 dB.
 * --keep-audio keeps the video's own sound (e.g. a Remotion render with its voice and effects) and ducks any music under it.
 * writes <stem>_sfx.wav (the effects alone, for editors) and <stem>_mix.<ext>
 */
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const sfx = require("./sfx");

const argv = process.argv.slice(2);
const A = { _: [] };
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith("--")) { A._.push(argv[i]); continue; }
  const k = argv[i].slice(2), n = argv[i + 1];
  if (n === undefined || n.startsWith("--")) A[k] = true; else { A[k] = n; i++; }
}
if (!A._[0]) { console.error(fs.readFileSync(__filename, "utf8").split("*/")[0]); process.exit(1); }

const video = path.resolve(A._[0]);
const ext = path.extname(video).slice(1);
const base = video.slice(0, -(ext.length + 1));
const D = parseFloat(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video]).toString());
const cuesFile = A.cues ? path.resolve(A.cues) : base + "_cues.json";
const cues = !A["no-sfx"] && fs.existsSync(cuesFile) ? JSON.parse(fs.readFileSync(cuesFile, "utf8")).cues || [] : [];

// 1. effects track
const n = Math.ceil(D * sfx.SR);
const L = new Float32Array(n), R = new Float32Array(n);
const unknown = new Set();
for (const c of cues) {
  const s = sfx.get(c.k);
  if (!s) { unknown.add(c.k); continue; }
  const g = c.g ?? 1;
  const at = Math.round((c.t - s.hit) * sfx.SR);
  for (let i = 0; i < s.b.L.length; i++) {
    const j = at + i;
    if (j < 0 || j >= n) continue;
    L[j] += s.b.L[i] * g;
    R[j] += s.b.R[i] * g;
  }
}
if (unknown.size) console.warn("unknown sound kinds skipped: " + [...unknown].join(", "));
const sfxWav = base + "_sfx.wav";
let peak = 1e-9;
for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
if (peak > 0.98) for (let i = 0; i < n; i++) { L[i] *= 0.98 / peak; R[i] *= 0.98 / peak; }
sfx.writeWav(sfxWav, L, R);

// 2. mix
const inputs = ["-i", video, "-i", sfxWav];
const f = [`[1:a]volume=${A["sfx-db"] ?? -2}dB[fx]`];
const mixIn = ["[fx]"];
let idx = 2;
// The video's own audio (Remotion renders carry voice + effects): kept, and used as the ducking key when there's no separate voice.
const hasAudio = A["keep-audio"] && execFileSync("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", video]).toString().trim() !== "";
if (A["keep-audio"] && !hasAudio) console.warn("--keep-audio: the video has no audio stream");
if (hasAudio) {
  f.push(`[0:a]aresample=48000,apad,atrim=0:${D},asplit=2[va][vak]`);
  mixIn.unshift("[va]");
}
const key = A.voice ? "[vk]" : hasAudio ? "[vak]" : null;
if (A.voice) {
  const ms = Math.round(parseFloat(A["voice-at"] || 0) * 1000);
  inputs.push("-i", path.resolve(A.voice));
  f.push(`[${idx}:a]aresample=48000,adelay=${ms}|${ms},apad,atrim=0:${D},asplit=2[vo][vk]`);
  mixIn.unshift("[vo]");
  idx++;
}
if (A.music) {
  inputs.push("-stream_loop", "-1", "-i", path.resolve(A.music));
  const fadeOut = Math.max(0, D - 1.5).toFixed(2);
  f.push(`[${idx}:a]aresample=48000,atrim=0:${D},asetpts=N/SR/TB,afade=t=in:d=0.4,afade=t=out:st=${fadeOut}:d=1.5,volume=${A["music-db"] ?? -16}dB[mu0]`);
  if (key) f.push(`[mu0]${key}sidechaincompress=threshold=0.02:ratio=6:attack=30:release=450[mu]`);
  else f.push(`[mu0]anull[mu]`);
  mixIn.push("[mu]");
  idx++;
} else if (key) {
  f.push(`${key}anullsink`);
}
if (A.voice && hasAudio) f.push(`[vak]anullsink`);
f.push(`${mixIn.join("")}amix=inputs=${mixIn.length}:normalize=0:duration=longest,atrim=0:${D},aresample=48000[a]`);
const show = (p) => { const r = path.relative(process.cwd(), p); return r.startsWith("..") ? p : r; };
const measure = (file, af) => {
  const s = require("child_process").spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-af", af + "loudnorm=print_format=json", "-f", "null", "-"]).stderr.toString();
  return JSON.parse(s.slice(s.lastIndexOf("{")));
};
// Two-pass loudness: mix to a temporary WAV, measure it, then normalise with the measured values (single pass undershoots).
const LUFS = A.lufs ?? -14;
const tmp = `${base}_premix.wav`;
execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...inputs, "-filter_complex", f.join(";"), "-map", "[a]", "-c:a", "pcm_s24le", "-t", String(D), tmp], { stdio: "inherit" });
let m = measure(tmp, "");
// Aim the limiter below -1.5 dB: the AAC encode adds ~0.5 dB of inter-sample peak after loudnorm (Red December ad, 10 Dec 2026).
const TP = A.tp ?? -2.5;
// Linear loudnorm can only raise the gain until the loudest peak hits TP, so a peaky voice (ElevenLabs Fadi, Red December ad v2)
// stopped 1.3 dB short at -15.3 LUFS. Shave those few peaks in the premix first (lookahead limiter, no auto level), then measure again.
// --no-pre-limit turns this off.
const ceiling = Number(m.input_i) - LUFS + TP - 0.5;
let preLimit = 0;
if (!A["no-pre-limit"] && Number(m.input_tp) > ceiling + 0.1) {
  preLimit = Number(m.input_tp) - ceiling;
  const lim = `${base}_premix_lim.wav`;
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", tmp, "-af",
    `alimiter=limit=${Math.max(0.0625, 10 ** (ceiling / 20)).toFixed(4)}:attack=5:release=80:level=false:latency=true`, "-c:a", "pcm_s24le", lim]);
  fs.renameSync(lim, tmp);
  m = measure(tmp, "");
}
const norm = `loudnorm=I=${LUFS}:TP=${TP}:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`;
const outFile = path.resolve(A.out || `${base}_mix.${ext}`);
const acodec = ext === "mov" ? ["-c:a", "pcm_s16le"] : ext === "webm" ? ["-c:a", "libopus", "-b:a", "160k"] : ["-c:a", "aac", "-b:a", "192k"];
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", video, "-i", tmp, "-filter_complex", `[1:a]${norm}[a]`, "-map", "0:v", "-map", "[a]", "-c:v", "copy", ...acodec,
  "-t", String(D), ...(ext === "mp4" ? ["-movflags", "+faststart"] : []), outFile], { stdio: "inherit" });
fs.unlinkSync(tmp);

// 3. report loudness of the result
const j = measure(outFile, "");
console.log(`mix:    ${show(outFile)} · ${cues.length} cues · ${j.input_i} LUFS (target ${LUFS}) · true peak ${j.input_tp} dB` +
  (preLimit ? ` · premix peaks limited by up to ${preLimit.toFixed(1)} dB` : ""));
if (preLimit > 6) console.log(`warn:   the premix needed ${preLimit.toFixed(1)} dB of peak limiting: listen for pumping, or lower --sfx-db / --music-db`);
if (Number(j.input_tp) > -1.5) console.log(`warn:   true peak ${j.input_tp} dB is above -1.5 dB: mix again with --tp ${(TP - 0.5).toFixed(1)} or a lower --music-db`);
console.log(`sfx:    ${show(sfxWav)}`);
