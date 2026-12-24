declare module "gifenc" {
  type Pixels = Uint8Array | Uint8ClampedArray;
  type ColorFormat = "rgb565" | "rgb444" | "rgba4444";
  export function quantize(rgba: Pixels, maxColors: number, options?: { format?: ColorFormat; oneBitAlpha?: boolean | number }): number[][];
  export function applyPalette(rgba: Pixels, palette: number[][], format?: ColorFormat): Uint8Array;
  export function GIFEncoder(): {
    writeFrame(index: Uint8Array, width: number, height: number, options: { palette: number[][]; transparent?: boolean; transparentIndex?: number }): void;
    finish(): void;
    bytes(): Uint8Array;
  };
}
