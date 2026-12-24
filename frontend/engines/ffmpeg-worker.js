// Runs FFmpeg away from the page, so the page never freezes. One command at a time.
/* global importScripts, createFFmpegCore */
const version = self.location.search; // the same ?v=… as this file
let core;

async function load() {
  importScripts(`ffmpeg-core.js${version}`);
  // Stored compressed: a third of the size, and the server doesn't have to compress it for every visitor.
  const res = await fetch(`ffmpeg-core.bin${version}`);
  if (!res.ok || !res.body) throw new Error("network");
  const total = Number(res.headers.get("Content-Length")) || 11_000_000;
  let got = 0;
  const count = new TransformStream({
    transform(part, out) {
      got += part.length;
      postMessage({ type: "loading", value: Math.min(1, got / total) });
      out.enqueue(part);
    },
  });
  const stream = res.body.pipeThrough(count).pipeThrough(new DecompressionStream("gzip"));
  // FFmpeg only accepts an address, and only in this form. This one leads to the file we already have.
  const address = URL.createObjectURL(await new Response(stream, { headers: { "Content-Type": "application/wasm" } }).blob());
  core = await createFFmpegCore({ mainScriptUrlOrBlob: "#" + btoa(JSON.stringify({ wasmURL: address })) });
  URL.revokeObjectURL(address);
  core.setLogger(({ message }) => postMessage({ type: "log", message }));
}

onmessage = async ({ data: { id, file, args, output } }) => {
  try {
    if (!core) {
      try {
        await load();
      } catch {
        throw new Error("network");
      }
    }
    const { FS } = core;
    if (!FS.analyzePath("/in").exists) FS.mkdir("/in");
    // Reads the file piece by piece instead of copying all of it into memory.
    FS.mount(FS.filesystems.WORKERFS, { files: [file] }, "/in");
    try {
      core.setTimeout(-1);
      const code = await core.exec(...args);
      let data = null;
      if (output && FS.analyzePath(output).exists) {
        if (code === 0) data = FS.readFile(output);
        FS.unlink(output);
      }
      postMessage({ type: "done", id, code, data }, data ? [data.buffer] : []);
    } finally {
      FS.unmount("/in");
    }
  } catch (error) {
    postMessage({ type: "error", id, message: String(error?.message ?? error) });
  }
};
