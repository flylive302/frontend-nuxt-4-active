/**
 * Type definitions for the SVGA player library (SVGAPlayer-Web-Lite)
 * https://github.com/svga/SVGAPlayer-Web-Lite
 */

/**
 * Contains decoded animation data, images, and metadata.
 */
export interface SvgaVideoEntity {
  readonly FPS: number
  readonly frames: number
  readonly viewBoxWidth: number
  readonly viewBoxHeight: number
}

/**
 * SVGA Parser — fetches .svga files, decompresses, decodes protobuf,
 * and creates ImageBitmaps in a WebWorker.
 */
export interface SvgaParser {
  load(url: string): Promise<SvgaVideoEntity>

  cancel(): void

  /**
   * Destroy the parser and terminate its WebWorker.
   */
  destroy(): void
}

export interface SvgaPlayer {
  mount(data: SvgaVideoEntity): Promise<void>

  start(): void

  stop(): void

  pause(): void

  resume(): void

  destroy(): void

  /**
   * Current playback progress (0-1)
   */
  progress: number

  // Event Callbacks (SVGAPlayer-Web-Lite API)

  onStart?: () => void

  onResume?: () => void

  onPause?: () => void

  onStop?: () => void

  /** Called on each frame during playback */
  onProcess?: () => void

  /** Called when playback completes (reaches the end) */
  onEnd?: () => void
}

export interface CreateSvgaPlayerOptions {
  canvas: HTMLCanvasElement
  name: string
  loop?: number
  autoplay?: boolean
  replaceElements?: Record<string, HTMLImageElement>
  dynamicElements?: Record<string, HTMLCanvasElement>
  dynamicElementFactories?: Record<string, (width: number, height: number) => HTMLCanvasElement | null>
  /** Skip drawing while off-screen (default true). False for detached still-frame canvases. */
  viewportGated?: boolean
}

/**
 * SVGA plugin interface provided by the svga-player plugin
 */
export interface SvgaPlugin {
  createSvgaPlayer(options: CreateSvgaPlayerOptions): Promise<SvgaPlayer>

  /**
   * Parse and cache SVGA animation data (for preloading).
   * Uses the Parser's WebWorker for off-thread processing.
   */
  fetchAnimation(url: string): Promise<SvgaVideoEntity>

  isCached(url: string): boolean
}

declare module '#app' {
  interface NuxtApp {
    $svga?: SvgaPlugin
  }
}

declare module 'vue' {
  interface ComponentCustomProperties {
    $svga: SvgaPlugin
  }
}

export {}
