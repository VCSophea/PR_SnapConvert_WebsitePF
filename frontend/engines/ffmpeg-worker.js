// Runs FFmpeg away from the page, so the page never freezes. One command at a time.
/* global importScripts, createFFmpegCore */
let core;

async function load() {
  importScripts("ffmpeg-core.js");
  const res = await fetch("ffmpeg-core.wasm");
  if (!res.ok || !res.body) throw new Error("network");
  // The server compresses the file, so its announced length can't be used.
  const total = 34_700_000;
  const reader = res.body.getReader();
  const parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    postMessage({ type: "loading", value: Math.min(1, got / total) });
  }
  core = await createFFmpegCore({ wasmBinary: await new Blob(parts).arrayBuffer(), locateFile: (name) => name });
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
