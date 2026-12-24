import { info, isOperation, type Format, type Target } from "@/config/formats";
import { ConvertError, type Options, type Task } from "./types";

interface Probe {
  duration: number;
  video: string;
  audio: string;
  pixels: string;
}

type Reply =
  | { type: "loading"; value: number }
  | { type: "log"; message: string }
  | { type: "done"; id: number; code: number; data: Uint8Array<ArrayBuffer> | null }
  | { type: "error"; id: number; message: string };

let engine: Worker | null = null;
let nextId = 0;

function stopEngine() {
  engine?.terminate();
  engine = null;
}

/** Runs one FFmpeg command. Stopping it ends the whole engine; the next command starts a new one. */
function run(file: File, args: string[], output: string | null, task: Task, onLog: (line: string) => void) {
  const worker = (engine ??= new Worker(`/engines/ffmpeg/worker.js?v=${process.env.ENGINES_VERSION}`));
  const id = ++nextId;
  return new Promise<{ code: number; data: Uint8Array<ArrayBuffer> | null }>((resolve, reject) => {
    const end = (finish: () => void, broken = false) => {
      task.signal.removeEventListener("abort", stop);
      if (broken) stopEngine();
      else worker.onmessage = worker.onerror = null;
      finish();
    };
    const stop = () => end(() => reject(task.signal.reason), true);
    if (task.signal.aborted) return stop();
    task.signal.addEventListener("abort", stop);
    worker.onerror = () => end(() => reject(new ConvertError("network")), true);
    worker.onmessage = ({ data: reply }: MessageEvent<Reply>) => {
      if (reply.type === "loading") task.progress(reply.value, true);
      else if (reply.type === "log") onLog(reply.message);
      else if (reply.id !== id) return;
      else if (reply.type === "done") end(() => resolve(reply));
      // It crashed, nearly always because the browser gave it no more memory.
      else end(() => reject(new ConvertError(reply.message === "network" ? "network" : "memory")), true);
    };
    worker.postMessage({ id, file, args, output });
  });
}

const seconds = (text: string) => text.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);

async function probe(file: File, path: string, task: Task): Promise<Probe> {
  let log = "";
  await run(file, ["-hide_banner", "-i", path], null, task, (line) => (log += `${line}\n`));
  // A song's cover counts as a picture, not as video.
  const video = log.split("\n").find((line) => /Stream #.*Video:/.test(line) && !line.includes("attached pic"));
  return {
    duration: seconds(/Duration: ([\d:.]+)/.exec(log)?.[1] ?? "0"),
    video: /Video: (\w+)/.exec(video ?? "")?.[1] ?? "",
    pixels: /yuv\w+|rgb\w*|pal8|gray\w*/.exec(video ?? "")?.[0] ?? "",
    audio: /Audio: (\w+)/.exec(log)?.[1] ?? "",
  };
}

const audioCodec = (target: Format, kbps: number): string[] => {
  const rate = ["-b:a", `${kbps}k`];
  switch (target) {
    case "mp3":
      return ["-c:a", "libmp3lame", ...rate];
    case "wav":
      return ["-c:a", "pcm_s16le"];
    case "aiff":
      return ["-c:a", "pcm_s16be"];
    case "flac":
      return ["-c:a", "flac"];
    case "ogg":
      return ["-c:a", "libvorbis", "-q:a", String({ 320: 9, 256: 8, 192: 6, 128: 4, 64: 0 }[kbps] ?? 6)];
    case "opus":
      return ["-c:a", "libopus", "-ar", "48000", ...rate];
    case "m4r":
      return ["-c:a", "aac", ...rate, "-f", "ipod"];
    default:
      return ["-c:a", "aac", ...rate];
  }
};

const turns = { 0: "", 90: "transpose=1,", 180: "hflip,vflip,", 270: "transpose=2," };

function videoArgs(source: Format, target: Format, found: Probe, { options: o }: Task, compress: boolean): string[] {
  const even = `${turns[o.rotate]}scale=trunc(iw/2)*2:trunc(ih/2)*2`;
  const scale = o.height ? `scale=-2:'min(ih,${o.height})',${even}` : even;
  if (target === "gif") {
    const height = o.height || 360;
    return ["-filter_complex", `[0:v:0]fps=${o.fps},scale=-1:'min(ih,${height})':flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`, "-loop", "0"];
  }
  const sound = (codec: string[]) => (o.mute || !found.audio ? ["-an"] : ["-map", "0:a:0", ...codec]);
  const map = ["-map", "0:v:0", "-sn", "-dn"];
  // Same picture inside another wrapper: nothing to recompress, so it takes seconds and loses nothing.
  const untouched = !compress && !o.height && !o.rotate && !o.start && !o.end && o.level === "medium" && found.pixels.startsWith("yuv420p") && !found.pixels.includes("10");
  if (untouched && ["vp8", "vp9"].includes(found.video) && (target === "mkv" || target === "webm") && ["opus", "vorbis", ""].includes(found.audio)) {
    return [...map, "-c:v", "copy", ...sound(["-c:a", "copy"])];
  }
  if (target === "webm") {
    // VP9 looks better but takes many times longer in a browser.
    const crf = { high: 8, medium: 16, small: 32 }[o.level];
    const top = { high: "4M", medium: "2M", small: "800k" }[o.level];
    return [...map, "-vf", scale, "-c:v", "libvpx", "-crf", String(crf), "-b:v", top, "-deadline", "realtime", "-cpu-used", "8", "-pix_fmt", "yuv420p", ...sound(["-c:a", "libopus", "-ar", "48000", "-b:a", "128k"])];
  }
  if (target === "avi") {
    return [...map, "-vf", scale, "-c:v", "mpeg4", "-vtag", "xvid", "-q:v", String({ high: 3, medium: 5, small: 10 }[o.level]), ...sound(["-c:a", "libmp3lame", "-b:a", "192k"])];
  }
  const copy = untouched && found.video === "h264";
  const picture = copy
    ? ["-c:v", "copy"]
    : ["-vf", scale, "-c:v", "libx264", "-preset", "veryfast", "-crf", String((compress ? { high: 26, medium: 30, small: 34 } : { high: 18, medium: 22, small: 28 })[o.level]), "-pix_fmt", "yuv420p"];
  const audio = found.audio === "aac" && copy ? ["-c:a", "copy"] : ["-c:a", "aac", "-b:a", compress && o.level !== "high" ? "96k" : "160k"];
  return [...map, ...picture, ...sound(audio), ...(target === "mkv" ? [] : ["-movflags", "+faststart"])];
}

const types: Partial<Record<Format, string>> = {
  mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska", avi: "video/x-msvideo", gif: "image/gif",
  mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", m4r: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", opus: "audio/ogg", flac: "audio/flac", aiff: "audio/aiff",
};

export async function convertMedia(file: File, source: Format, wanted: Target, task: Task): Promise<{ blob: Blob; format: Format }> {
  const compress = wanted === "compress";
  const target = isOperation(wanted) ? source : wanted;
  // Options that belong to another tool must not change this result.
  const o: Options = { ...task.options, rotate: wanted === "rotate" ? task.options.rotate || 90 : 0, mute: wanted === "mute" || task.options.mute };
  if (wanted === "trim" && !o.start && !o.end) throw new ConvertError("times");
  // A plain name: FFmpeg would read some characters in a file name as commands.
  const input = new File([file], `input.${source}`);
  const path = `/in/${input.name}`;
  const output = `/out.${target}`;
  const found = await probe(input, path, task);
  const toAudio = info(target).kind === "audio";
  if (!found.video && !found.audio) throw new ConvertError("damaged");
  if (toAudio && !found.audio) throw new ConvertError("noAudio");
  if (!toAudio && !found.video) throw new ConvertError("damaged");

  const to = target === "m4r" ? Math.min(o.end || Infinity, o.start + 30) : o.end; // iPhones refuse longer ringtones
  if ((to && to <= o.start) || (found.duration && o.start >= found.duration)) throw new ConvertError("times");
  const cut = [...(o.start ? ["-ss", String(o.start)] : []), ...(to ? ["-to", String(to)] : [])];
  const length = Math.max(0.1, Math.min(to || Infinity, found.duration || Infinity) - o.start);
  const args = toAudio ? ["-map", "0:a:0", "-vn", ...audioCodec(target, compress ? { high: 192, medium: 128, small: 64 }[o.level] : o.bitrate)] : videoArgs(source, target, found, { ...task, options: o }, compress);
  // The engine has one real thread. Pretending to have more takes up to twice as long.
  const single = ["-threads", "1"];
  let log = "";
  const { code, data } = await run(input, ["-hide_banner", "-filter_threads", "1", "-filter_complex_threads", "1", ...single, ...cut, "-i", path, ...args, ...single, output], output, task, (line) => {
    log = (log + line).slice(-4000);
    const time = /time=([\d:.]+)/.exec(line);
    if (time && Number.isFinite(length)) task.progress(Math.min(0.99, seconds(time[1]) / length));
  });
  if (code !== 0 || !data?.length) throw new ConvertError(/memory|alloc/i.test(log) ? "memory" : "damaged");
  return { blob: new Blob([data], { type: types[target] }), format: target };
}
