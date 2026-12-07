import type { EpisodeData } from '../data/episodes';
import { getPlateMetrics, hexToRgbNorm } from './easing';

const VERTEX_SRC = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAGMENT_SRC = `
precision highp float;

uniform sampler2D uPlate;
uniform sampler2D uVideo;
uniform vec2 uRes;
uniform float uTime;
uniform vec4 uPlateRect;   // x, y, w, h in CSS pixels (y down from top)
uniform float uHorizon;
uniform float uFeetLine;
uniform vec4 uVideoRect;   // x, y, w, h in normalized plate coords
uniform vec2 uOffset;      // animal / foreground parallax offset in plate coords
uniform float uHasPlate;
uniform float uHasVideo;
uniform vec3 uDiscColor;
uniform vec2 uDiscCenter;  // normalized plate coords (0.5, y)
uniform float uDiscRadius; // normalized to plate width

vec4 keyAnimal(vec2 fPos, vec2 offset) {
  vec2 uv = (fPos - offset - uVideoRect.xy) / uVideoRect.zw;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    return vec4(0.0);
  }
  vec4 c = texture2D(uVideo, uv);
  float maxRB = max(c.r, c.b);
  float k = (c.g - maxRB) / max(c.g, 0.0001);
  float alpha = 1.0 - smoothstep(0.16, 0.40, k);
  float shadow = (1.0 - alpha) * smoothstep(0.2, 0.85, (0.69 - c.g) / 0.69) * 0.7;
  vec3 col = vec3(c.r, min(c.g, maxRB + 0.02), c.b);
  // Premultiplied RGB for animal + darkened shadow alpha
  float outA = clamp(alpha + shadow, 0.0, 1.0);
  vec3 outRGB = col * alpha;
  return vec4(outRGB, outA);
}

void main() {
  // Convert gl_FragCoord (origin bottom-left) to CSS pixel coords (origin top-left)
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 f = (px - uPlateRect.xy) / uPlateRect.zw;

  vec3 bgCol = vec3(11.0 / 255.0, 11.0 / 255.0, 13.0 / 255.0);

  if (f.x < 0.0 || f.x > 1.0 || f.y < 0.0 || f.y > 1.0) {
    gl_FragColor = vec4(bgCol, 1.0);
    return;
  }

  // Fallback dark nocturnal disc while plate loads
  if (uHasPlate < 0.5) {
    vec2 aspectF = vec2((f.x - uDiscCenter.x) * (16.0 / 9.0), f.y - uDiscCenter.y);
    float dist = length(aspectF);
    float r = uDiscRadius * (16.0 / 9.0);
    float disc = 1.0 - smoothstep(r - 0.004, r + 0.004, dist);
    float halo = exp(-dist * 3.8) * 0.28;
    vec3 fallbackCol = mix(bgCol, uDiscColor, clamp(halo, 0.0, 1.0));
    if (f.y < uHorizon) {
      fallbackCol = mix(fallbackCol, uDiscColor, disc * 0.92);
    } else {
      float refl = exp(-abs(f.x - 0.5) * 18.0) * (1.0 - smoothstep(uHorizon, 1.0, f.y)) * 0.45;
      fallbackCol += uDiscColor * refl;
    }
    gl_FragColor = vec4(fallbackCol, 1.0);
    return;
  }

  // Water ripple strictly below the horizon, fading in over 5% of frame height
  float rippleMask = smoothstep(uHorizon, uHorizon + 0.05, f.y);
  vec2 fp = f;
  if (uHasVideo < 0.5) {
    // Subtle living depth parallax on bespoke generated plates
    vec2 parallaxShift = uOffset * mix(0.55, 0.15, rippleMask);
    fp = clamp(f - parallaxShift, 0.001, 0.999);
  }
  fp.x += sin(f.y * 900.0 + uTime * 1.7) * 0.0011 * rippleMask;
  fp.y += sin(f.x * 40.0 + f.y * 300.0 - uTime * 1.1) * 0.0006 * rippleMask;
  fp = clamp(fp, 0.0005, 0.9995);

  vec3 col = texture2D(uPlate, fp).rgb;

  if (uHasVideo > 0.5) {
    // Reflection of keyed animal below FOOT
    if (f.y > uFeetLine) {
      float depth = f.y - uFeetLine;
      float reflFade = 1.0 - smoothstep(0.0, 0.22, depth);
      if (reflFade > 0.001) {
        vec2 reflF = vec2(f.x + sin(f.y * 700.0 + uTime * 2.0) * 0.0018, 2.0 * uFeetLine - f.y);
        vec4 reflSample = keyAnimal(reflF, uOffset);
        float reflAlpha = reflSample.a * 0.42 * reflFade;
        vec3 reflRGB = reflSample.rgb * 0.62 * 0.42 * reflFade;
        col = col * (1.0 - reflAlpha) + reflRGB;
      }
    }

    // Composite keyed live animal over plate
    vec4 animal = keyAnimal(f, uOffset);
    col = col * (1.0 - animal.a) + animal.rgb;
  } else {
    // Subtle nocturnal atmospheric breathing glow & drifting horizon mist for generated plates
    vec2 aspectD = vec2((f.x - uDiscCenter.x) * (16.0 / 9.0), f.y - uDiscCenter.y);
    float d = length(aspectD);
    float breath = 0.025 * sin(uTime * 0.85);
    float corona = exp(-d * 3.4) * breath;
    col += uDiscColor * max(corona, -0.015);

    // Subtle mist shimmer hugging the horizon waterline
    float mistBand = exp(-pow((f.y - uHorizon) * 18.0, 2.0));
    float mistWave = 0.5 + 0.5 * sin(f.x * 9.0 + uTime * 0.45) * cos(f.x * 17.0 - uTime * 0.3);
    col += uDiscColor * mistBand * mistWave * 0.028;

    // Gentle shimmering specular highlights along the water reflection column
    if (f.y > uHorizon) {
      float colCenter = exp(-pow((f.x - 0.5) * 8.5, 2.0));
      float shimmer = sin(f.y * 420.0 - uTime * 2.6) * sin(f.x * 65.0 + uTime * 1.1);
      col += uDiscColor * colCenter * rippleMask * max(shimmer, 0.0) * 0.032;
    }
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    console.warn('WebGL shader compile error:', gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export class WebGLSlideRenderer {
  private canvas: HTMLCanvasElement;
  private episode: EpisodeData;
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private plateTex: WebGLTexture | null = null;
  private videoTex: WebGLTexture | null = null;
  private video: HTMLVideoElement | null = null;

  private hasPlate = false;
  private hasVideoFrame = false;
  private videoReadyToPlay = false;
  private lastVideoTime = -1;
  private hasPreDrawn = false;
  private isDestroyed = false;

  private uPlate: WebGLUniformLocation | null = null;
  private uVideo: WebGLUniformLocation | null = null;
  private uRes: WebGLUniformLocation | null = null;
  private uTime: WebGLUniformLocation | null = null;
  private uPlateRect: WebGLUniformLocation | null = null;
  private uHorizon: WebGLUniformLocation | null = null;
  private uFeetLine: WebGLUniformLocation | null = null;
  private uVideoRect: WebGLUniformLocation | null = null;
  private uOffset: WebGLUniformLocation | null = null;
  private uHasPlate: WebGLUniformLocation | null = null;
  private uHasVideo: WebGLUniformLocation | null = null;
  private uDiscColor: WebGLUniformLocation | null = null;
  private uDiscCenter: WebGLUniformLocation | null = null;
  private uDiscRadius: WebGLUniformLocation | null = null;

  private cssW = 1;
  private cssH = 1;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement, episode: EpisodeData, autoPlayOnReady: boolean) {
    this.canvas = canvas;
    this.episode = episode;
    this.initGL();
    this.loadPlate();
    if (episode.videoUrl) {
      this.initVideo(autoPlayOnReady);
    }
  }

  private initGL() {
    const gl = this.canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) return;
    this.gl = gl;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SRC);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('WebGL link error:', gl.getProgramInfoLog(prog));
      return;
    }
    this.program = prog;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    this.uPlate = gl.getUniformLocation(prog, 'uPlate');
    this.uVideo = gl.getUniformLocation(prog, 'uVideo');
    this.uRes = gl.getUniformLocation(prog, 'uRes');
    this.uTime = gl.getUniformLocation(prog, 'uTime');
    this.uPlateRect = gl.getUniformLocation(prog, 'uPlateRect');
    this.uHorizon = gl.getUniformLocation(prog, 'uHorizon');
    this.uFeetLine = gl.getUniformLocation(prog, 'uFeetLine');
    this.uVideoRect = gl.getUniformLocation(prog, 'uVideoRect');
    this.uOffset = gl.getUniformLocation(prog, 'uOffset');
    this.uHasPlate = gl.getUniformLocation(prog, 'uHasPlate');
    this.uHasVideo = gl.getUniformLocation(prog, 'uHasVideo');
    this.uDiscColor = gl.getUniformLocation(prog, 'uDiscColor');
    this.uDiscCenter = gl.getUniformLocation(prog, 'uDiscCenter');
    this.uDiscRadius = gl.getUniformLocation(prog, 'uDiscRadius');

    this.plateTex = this.createEmptyTexture(gl, 0);
    this.videoTex = this.createEmptyTexture(gl, 1);

    gl.uniform1i(this.uPlate, 0);
    gl.uniform1i(this.uVideo, 1);
    gl.uniform1f(this.uHorizon, this.episode.horizon);
    gl.uniform1f(this.uFeetLine, this.episode.feetLine ?? this.episode.horizon);
    const vr = this.episode.videoRect ?? [0, 0, 1, 1];
    gl.uniform4f(this.uVideoRect, vr[0], vr[1], vr[2], vr[3]);
    const rgb = hexToRgbNorm(this.episode.color);
    gl.uniform3f(this.uDiscColor, rgb[0], rgb[1], rgb[2]);
    const dcY =
      this.episode.discCenterY !== undefined
        ? this.episode.discCenterY
        : this.episode.horizon - this.episode.discRadius * (16 / 9) * 0.38;
    gl.uniform2f(this.uDiscCenter, 0.5, dcY);
    gl.uniform1f(this.uDiscRadius, this.episode.discRadius);
  }

  private createEmptyTexture(gl: WebGLRenderingContext, unit: number): WebGLTexture | null {
    const tex = gl.createTexture();
    if (!tex) return null;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([18, 18, 19, 255])
    );
    return tex;
  }

  private loadPlate() {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (this.isDestroyed || !this.gl || !this.plateTex) return;
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.plateTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        this.hasPlate = true;
        this.maybePreDraw();
      } catch {
        // Ignore CORS upload error cleanly and keep nocturnal fallback
      }
    };
    img.src = this.episode.plateUrl;
  }

  private initVideo(autoPlayOnReady: boolean) {
    if (!this.episode.videoUrl) return;
    const v = document.createElement('video');
    v.crossOrigin = 'anonymous';
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.loop = false;
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');

    const startAt = this.episode.videoStart ?? 0;

    const handleLoadedMetadata = () => {
      if (this.isDestroyed) return;
      try {
        if (startAt > 0 && v.duration > startAt) {
          v.currentTime = startAt;
        }
      } catch {
        // Seek deferred until canplay
      }
    };

    const handleCanPlay = () => {
      if (this.isDestroyed) return;
      this.videoReadyToPlay = true;
      if (autoPlayOnReady && v.paused && !v.ended) {
        if (startAt > 0 && v.currentTime < startAt - 0.1) {
          try {
            v.currentTime = startAt;
          } catch {
            // ignore
          }
        }
        v.play().catch(() => {
          // Autoplay may require gesture in rare contexts
        });
      }
      this.uploadVideoFrame(true);
      this.maybePreDraw();
    };

    const handleSeeked = () => {
      if (this.isDestroyed) return;
      this.uploadVideoFrame(true);
      this.maybePreDraw();
    };

    v.addEventListener('loadedmetadata', handleLoadedMetadata);
    v.addEventListener('canplay', handleCanPlay);
    v.addEventListener('seeked', handleSeeked);
    v.src = this.episode.videoUrl;
    v.load();
    this.video = v;
  }

  private uploadVideoFrame(force = false) {
    if (!this.gl || !this.video || !this.videoTex) return;
    const v = this.video;
    if (v.readyState < 2 || v.videoWidth === 0 || v.videoHeight === 0) return;
    if (!force && v.currentTime === this.lastVideoTime) return;

    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.videoTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
      this.lastVideoTime = v.currentTime;
      this.hasVideoFrame = true;
    } catch {
      // Ignore transient frame upload issues
    }
  }

  private maybePreDraw() {
    if (this.hasPreDrawn || !this.hasPlate) return;
    if (this.episode.videoUrl && !this.hasVideoFrame) return;
    this.hasPreDrawn = true;
    this.render(0, 0, 0);
  }

  public resize(cssW: number, cssH: number) {
    this.cssW = Math.max(1, cssW);
    this.cssH = Math.max(1, cssH);
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(this.cssW * this.dpr);
    const h = Math.round(this.cssH * this.dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.gl) {
      this.gl.viewport(0, 0, w, h);
    }
  }

  public playFromStart() {
    if (!this.video) return;
    const startAt = this.episode.videoStart ?? 0;
    try {
      this.video.currentTime = startAt;
    } catch {
      // ignore if metadata not loaded yet
    }
    this.lastVideoTime = -1;
    const playPromise = this.video.play();
    if (playPromise) {
      playPromise.catch(() => {
        // Autoplay fallback
      });
    }
  }

  public pause() {
    if (this.video && !this.video.paused) {
      this.video.pause();
    }
  }

  public hasClip(): boolean {
    return Boolean(this.episode.videoUrl && this.videoReadyToPlay);
  }

  public render(timeSec: number, offsetX: number, offsetY: number) {
    if (!this.gl || !this.program) return;
    const gl = this.gl;

    if (this.video && !this.video.paused) {
      this.uploadVideoFrame(false);
    }

    const w = this.canvas.width;
    const h = this.canvas.height;
    const m = getPlateMetrics(this.cssW, this.cssH, this.episode);

    gl.useProgram(this.program);
    gl.uniform2f(this.uRes, w, h);
    gl.uniform1f(this.uTime, timeSec);
    gl.uniform4f(
      this.uPlateRect,
      m.plateX * this.dpr,
      m.plateY * this.dpr,
      m.plateW * this.dpr,
      m.plateH * this.dpr
    );
    gl.uniform2f(this.uOffset, offsetX, offsetY);
    gl.uniform1f(this.uHasPlate, this.hasPlate ? 1.0 : 0.0);
    gl.uniform1f(this.uHasVideo, this.hasVideoFrame ? 1.0 : 0.0);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  public destroy() {
    this.isDestroyed = true;
    if (this.video) {
      this.video.pause();
      this.video.removeAttribute('src');
      this.video.load();
      this.video = null;
    }
    if (this.gl) {
      if (this.plateTex) this.gl.deleteTexture(this.plateTex);
      if (this.videoTex) this.gl.deleteTexture(this.videoTex);
      if (this.program) this.gl.deleteProgram(this.program);
    }
    this.gl = null;
  }
}
