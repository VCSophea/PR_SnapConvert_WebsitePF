export type ConvertErrorKey =
  | "damaged" | "noAudio" | "memory" | "protected" | "timeout" | "network" | "tooLarge" | "busy" | "limited" | "pages" | "times" | "needTwo" | "failed";

/** Keys of "errors" in the locale files. */
export class ConvertError extends Error {
  constructor(readonly key: ConvertErrorKey) {
    super(key);
  }
}

export interface Options {
  /** Pictures: 10–100. */
  quality: number;
  /** Pictures: largest result in KB; 0 = no limit. */
  maxKb: number;
  /** Pictures: longest allowed width and height in pixels; 0 = keep. */
  maxWidth: number;
  maxHeight: number;
  /** Clockwise. Pictures, videos and PDF pages. */
  rotate: 0 | 90 | 180 | 270;
  grayscale: boolean;
  /** Fills see-through areas in formats that have none. */
  background: string;
  /** Pictures to PDF: all pictures in one file. */
  combine: boolean;
  pageSize: "fit" | "a4";
  /** Video: height in pixels; 0 = keep. */
  height: number;
  level: "high" | "medium" | "small";
  mute: boolean;
  fps: number;
  /** Sound: kbit/s. */
  bitrate: number;
  /** Seconds; 0 = from the start / to the end. */
  start: number;
  end: number;
  /** PDF: "1-3, 5"; empty = all pages. */
  pages: string;
  /** Split a PDF into one file per page. */
  separate: boolean;
  dpi: number;
}

export const defaultOptions: Options = {
  quality: 85, maxKb: 0, maxWidth: 0, maxHeight: 0, rotate: 0, grayscale: false, background: "#ffffff", combine: true, pageSize: "fit",
  height: 0, level: "medium", mute: false, fps: 12, bitrate: 192, start: 0, end: 0, pages: "", separate: false, dpi: 150,
};

export interface Output {
  name: string;
  blob: Blob;
}

export interface Task {
  options: Options;
  /** 0–1. `loading` is true while the converter itself is still being downloaded. */
  progress: (value: number, loading?: boolean) => void;
  signal: AbortSignal;
}

export const baseName = (file: File) => file.name.replace(/\.[^.]+$/, "") || "file";
