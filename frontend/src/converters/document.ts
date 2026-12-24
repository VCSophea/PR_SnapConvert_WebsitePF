import type { Format } from "@/config/formats";
import { apiUrl } from "@/services/api";
import { ConvertError, type ConvertErrorKey, type Task } from "./types";

const errors: Record<string, ConvertErrorKey> = {
  wrong_type: "damaged", convert_failed: "damaged", protected: "protected", too_large: "tooLarge", timeout: "timeout",
  server_busy: "busy", too_many_jobs: "busy", rate_limited: "limited", spam_blocked: "limited",
};

/** The only converter that sends the file away: to our own server, which deletes it right after the answer. */
export function convertDocument(file: File, source: Format, target: Format, task: Task): Promise<Blob> {
  return new Promise((resolve, reject) => {
    // Not fetch: only this tells how much has been uploaded.
    const request = new XMLHttpRequest();
    request.open("POST", apiUrl(`/api/convert?source=${source}&target=${target}`));
    request.responseType = "blob";
    request.timeout = 300_000;
    const stop = () => request.abort();
    const end = (finish: () => void) => {
      task.signal.removeEventListener("abort", stop);
      finish();
    };
    task.signal.addEventListener("abort", stop);
    request.upload.onprogress = (e) => e.lengthComputable && task.progress((e.loaded / e.total) * 0.6);
    request.onabort = () => end(() => reject(task.signal.reason));
    request.onerror = () => end(() => reject(new ConvertError("network")));
    request.ontimeout = () => end(() => reject(new ConvertError("timeout")));
    request.onload = () => end(async () => {
      const blob = request.response as Blob;
      if (request.status === 200) return resolve(blob);
      const code = await blob.text().then((text) => JSON.parse(text).error.code as string).catch(() => "");
      reject(new ConvertError(errors[code] ?? "failed"));
    });
    if (task.signal.aborted) return end(() => reject(task.signal.reason));
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.send(file);
  });
}
