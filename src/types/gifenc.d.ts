declare module "gifenc" {
  export type PaletteFormat = "rgb565" | "rgb444" | "rgba4444"
  export type RgbaColor = [number, number, number, number]
  export type RgbColor = [number, number, number]
  export type Palette = (RgbColor | RgbaColor)[]

  export interface QuantizeOptions {
    format?: PaletteFormat
    clearAlpha?: boolean
    clearAlphaThreshold?: number
    clearAlphaColor?: number
    oneBitAlpha?: boolean | number
  }

  export interface WriteFrameOptions {
    palette?: Palette
    delay?: number
    repeat?: number
    transparent?: boolean
    transparentIndex?: number
    dispose?: number
    first?: boolean
  }

  export function quantize(rgba: Uint8Array | Uint8ClampedArray, maxColors: number, options?: QuantizeOptions): Palette
  export function applyPalette(rgba: Uint8Array | Uint8ClampedArray, palette: Palette, format?: PaletteFormat): Uint8Array

  export function GIFEncoder(options?: { initialCapacity?: number; auto?: boolean }): {
    writeFrame(index: Uint8Array, width: number, height: number, options?: WriteFrameOptions): void
    finish(): void
    bytes(): Uint8Array
    bytesView(): Uint8Array
    reset(): void
  }
}
