import type { SpikeFilterRenderer, SpikeFilterRendererFactory } from '~/types/livestream-spike';
import { createLogger } from '~/utils/logger';

const log = createLogger('[LivestreamSpike]');

const SMOOTH_STRENGTH = 0.6;
const RANGE_SIGMA = 0.08;
const BRIGHT_GAMMA = 0.88;
const BRIGHT_LIFT = 0.02;

const VIDEO_READY_TIMEOUT_MS = 3000;
const TARGET_FRAME_MS = 1000 / 30;
const WATCHDOG_MS = 500;

const VERTEX_SRC = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  // Video row 0 is the top; GL texture t=0 is where the upload starts, so flip Y here.
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SRC = `#version 300 es
// highp: mediump steps ~0.001 near uv 1.0, as coarse as the 2-texel taps at 960 px.
precision highp float;
uniform sampler2D u_tex;
uniform vec2 u_texel;
uniform float u_smooth;
uniform float u_sigmaR;
uniform float u_gamma;
uniform float u_lift;
in vec2 v_uv;
out vec4 outColor;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

void main() {
  vec3 c0 = texture(u_tex, v_uv).rgb;

  // Skin mask in YCbCr, bounds are Cb 77..127 and Cr 133..173 of 255.
  float cb = 0.5 - 0.168736 * c0.r - 0.331264 * c0.g + 0.5 * c0.b;
  float cr = 0.5 + 0.5 * c0.r - 0.418688 * c0.g - 0.081312 * c0.b;
  float skin =
    smoothstep(72.0 / 255.0, 82.0 / 255.0, cb) * (1.0 - smoothstep(122.0 / 255.0, 132.0 / 255.0, cb)) *
    smoothstep(128.0 / 255.0, 138.0 / 255.0, cr) * (1.0 - smoothstep(168.0 / 255.0, 178.0 / 255.0, cr));

  vec3 smoothed = c0;
  float amount = skin * u_smooth;
  if (amount > 0.001) {
    float l0 = luma(c0);
    vec3 sum = c0;
    float wsum = 1.0;
    float inv2s2 = 1.0 / (2.0 * u_sigmaR * u_sigmaR);
    for (int ring = 0; ring < 2; ring++) {
      float r = ring == 0 ? 2.0 : 4.0;
      float spatial = ring == 0 ? 0.8 : 0.45;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7853981634;
        vec2 off = vec2(cos(a), sin(a)) * r * u_texel;
        vec3 s = texture(u_tex, v_uv + off).rgb;
        float d = luma(s) - l0;
        float w = spatial * exp(-d * d * inv2s2);
        sum += s * w;
        wsum += w;
      }
    }
    smoothed = sum / wsum;
  }

  vec3 col = mix(c0, smoothed, amount);
  col = pow(col, vec3(u_gamma)) + u_lift;
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export function spikeFilterUnsupportedReason(): string | null {
  if (typeof document === 'undefined') return 'No document available';
  if (typeof HTMLCanvasElement === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
    return 'canvas.captureStream not available';
  }
  if (typeof WebGL2RenderingContext === 'undefined') return 'WebGL2 not available';
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return 'WebGL2 not available';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    return 'WebGL2 not available';
  }
  return null;
}

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create shader');
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile failed: ${info ?? 'unknown'}`);
  }
  return shader;
}

function waitForVideoPicture(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve, reject) => {
    const started = performance.now();
    const check = () => {
      if (video.videoWidth > 0 && video.readyState >= 2) {
        resolve();
        return;
      }
      if (performance.now() - started > VIDEO_READY_TIMEOUT_MS) {
        reject(new Error('Camera picture did not start'));
        return;
      }
      setTimeout(check, 30);
    };
    check();
  });
}

export const createWebGlBeautyRenderer: SpikeFilterRendererFactory = async (cameraTrack) => {
  const unsupported = spikeFilterUnsupportedReason();
  if (unsupported) throw new Error(unsupported);

  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.srcObject = new MediaStream([cameraTrack]);

  const releaseVideo = () => {
    video.pause();
    video.srcObject = null;
  };

  let canvas: HTMLCanvasElement;
  let gl: WebGL2RenderingContext;
  let program: WebGLProgram | null = null;
  let vertexShader: WebGLShader | null = null;
  let fragmentShader: WebGLShader | null = null;
  let buffer: WebGLBuffer | null = null;
  let texture: WebGLTexture | null = null;
  let outputTrack: MediaStreamTrack;
  let texelLoc: WebGLUniformLocation | null = null;

  try {
    await video.play();
    await waitForVideoPicture(video);

    canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
    });
    if (!ctx) throw new Error('WebGL2 not available');
    gl = ctx;

    vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SRC);
    fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SRC);
    program = gl.createProgram();
    if (!program) throw new Error('Could not create program');
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`Program link failed: ${gl.getProgramInfoLog(program) ?? 'unknown'}`);
    }
    gl.useProgram(program);

    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const posLoc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.uniform1i(gl.getUniformLocation(program, 'u_tex'), 0);
    gl.uniform1f(gl.getUniformLocation(program, 'u_smooth'), SMOOTH_STRENGTH);
    gl.uniform1f(gl.getUniformLocation(program, 'u_sigmaR'), RANGE_SIGMA);
    gl.uniform1f(gl.getUniformLocation(program, 'u_gamma'), BRIGHT_GAMMA);
    gl.uniform1f(gl.getUniformLocation(program, 'u_lift'), BRIGHT_LIFT);
    texelLoc = gl.getUniformLocation(program, 'u_texel');
    gl.uniform2f(texelLoc, 1 / canvas.width, 1 / canvas.height);
    gl.viewport(0, 0, canvas.width, canvas.height);

    // No frame-rate argument: one captured frame per draw.
    const track = canvas.captureStream().getVideoTracks()[0];
    if (!track) throw new Error('canvas.captureStream returned no video track');
    outputTrack = track;
  } catch (err) {
    if (gl!) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    releaseVideo();
    throw err;
  }

  let disposed = false;
  let contextLost = false;
  let started = false;
  let loopKind: 'video-frame' | 'animation-frame' = 'animation-frame';
  let frames = 0;
  let lastDrawAt = 0;
  let videoFrameHandle: number | null = null;
  let rafHandle: number | null = null;
  let watchdog: ReturnType<typeof setInterval> | null = null;
  let framesAtLastCheck = 0;

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    contextLost = true;
    log.warn('WebGL context lost; filter draws stop');
  });

  // Returns true when a frame was drawn.
  const draw = (): boolean => {
    if (disposed || contextLost || video.readyState < 2) return false;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (vw > 0 && vh > 0 && (vw !== canvas.width || vh !== canvas.height)) {
      canvas.width = vw;
      canvas.height = vh;
      gl.viewport(0, 0, vw, vh);
      gl.uniform2f(texelLoc, 1 / vw, 1 / vh);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  };

  const drawCounted = () => {
    if (draw()) {
      frames += 1;
      lastDrawAt = performance.now();
    }
  };

  const onVideoFrame = () => {
    if (disposed) return;
    drawCounted();
    videoFrameHandle = video.requestVideoFrameCallback(onVideoFrame);
  };

  const onAnimationFrame = () => {
    if (disposed) return;
    if (performance.now() - lastDrawAt >= TARGET_FRAME_MS - 2) drawCounted();
    rafHandle = requestAnimationFrame(onAnimationFrame);
  };

  const switchToAnimationFrame = () => {
    if (loopKind === 'animation-frame') return;
    loopKind = 'animation-frame';
    if (videoFrameHandle !== null) {
      video.cancelVideoFrameCallback?.(videoFrameHandle);
      videoFrameHandle = null;
    }
    rafHandle = requestAnimationFrame(onAnimationFrame);
  };

  const renderer: SpikeFilterRenderer = {
    outputTrack,
    get width() {
      return canvas.width;
    },
    get height() {
      return canvas.height;
    },
    get loop() {
      return loopKind;
    },
    measureFrame() {
      const t0 = performance.now();
      draw();
      // readPixels blocks until the GPU finished, so the elapsed time is the real draw cost.
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      return performance.now() - t0;
    },
    start() {
      if (started || disposed) return;
      started = true;
      if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) {
        loopKind = 'video-frame';
        framesAtLastCheck = frames;
        videoFrameHandle = video.requestVideoFrameCallback(onVideoFrame);
        // Some WebViews accept the callback but never fire it for a MediaStream video.
        watchdog = setInterval(() => {
          if (disposed) return;
          if (frames === framesAtLastCheck) {
            log.warn('No video-frame callbacks; falling back to animation frames');
            if (watchdog !== null) clearInterval(watchdog);
            watchdog = null;
            switchToAnimationFrame();
          }
          framesAtLastCheck = frames;
        }, WATCHDOG_MS);
      } else {
        loopKind = 'animation-frame';
        rafHandle = requestAnimationFrame(onAnimationFrame);
      }
    },
    framesDrawn() {
      return frames;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (videoFrameHandle !== null) video.cancelVideoFrameCallback?.(videoFrameHandle);
      videoFrameHandle = null;
      if (rafHandle !== null) cancelAnimationFrame(rafHandle);
      rafHandle = null;
      if (watchdog !== null) clearInterval(watchdog);
      watchdog = null;
      outputTrack.stop();
      releaseVideo();
      if (!contextLost) {
        gl.deleteTexture(texture);
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
      }
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
  return renderer;
};
