/** The little WebGL 2 this site needs: programs, textures and places to draw into. */

export type Tex = { t: WebGLTexture; kind: number; w: number; h: number; layers: number; levels: number };
export type Target = { f: WebGLFramebuffer; w: number; h: number; buffers?: WebGLRenderbuffer[] };
type Value = number | boolean | ArrayLike<number> | Tex;

const parts = import.meta.glob("./shaders/*.glsl", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

/** The text of a shader, with `#include name` lines filled in. */
function source(name: string): string {
  const s = parts[`./shaders/${name}.glsl`];
  if (s === undefined) throw new Error(`no shader called ${name}`);
  return s.replace(/^#include (\w+)$/gm, (_, n: string) => source(n));
}

export class Program {
  private at = new Map<string, WebGLUniformLocation | null>();
  private unit = new Map<string, number>();
  constructor(
    private gl: WebGL2RenderingContext,
    readonly p: WebGLProgram,
    readonly name: string,
  ) {}
  /** Sets uniforms. The kind follows from the value: a texture, a number, or two, three, four, or sixteen of them. */
  set(values: Record<string, Value>) {
    const gl = this.gl;
    gl.useProgram(this.p);
    for (const [k, v] of Object.entries(values)) {
      let l = this.at.get(k);
      if (l === undefined) this.at.set(k, (l = gl.getUniformLocation(this.p, k)));
      if (!l) continue;
      if (typeof v === "number") gl.uniform1f(l, v);
      else if (typeof v === "boolean") gl.uniform1f(l, v ? 1 : 0);
      else if ("t" in v) {
        let u = this.unit.get(k);
        if (u === undefined) {
          this.unit.set(k, (u = this.unit.size));
          gl.uniform1i(l, u);
        }
        gl.activeTexture(gl.TEXTURE0 + u);
        gl.bindTexture(v.kind, v.t);
      } else if (k.endsWith("[0]")) gl.uniform4fv(l, v as Float32Array);
      else if (v.length === 2) gl.uniform2fv(l, v as Float32Array);
      else if (v.length === 3) gl.uniform3fv(l, v as Float32Array);
      else if (v.length === 4) gl.uniform4fv(l, v as Float32Array);
      else gl.uniformMatrix4fv(l, false, v as Float32Array);
    }
    return this;
  }
}

type Kind = "r32f" | "r16f" | "rg16f" | "rgba16f" | "rgba8" | "r8" | "depth" | "r11g11b10f";

export class Gpu {
  readonly gl: WebGL2RenderingContext;
  private readonly empty: WebGLVertexArrayObject;
  private readonly waiting: { p: Program; v: WebGLShader; f: WebGLShader }[] = [];
  private readonly parallel: { COMPLETION_STATUS_KHR: number } | null;

  constructor(canvas: HTMLCanvasElement, soft = false) {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: !soft,
    });
    if (!gl) throw new Error("no WebGL 2");
    if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("can't draw into fine textures");
    this.parallel = gl.getExtension("KHR_parallel_shader_compile");
    this.gl = gl;
    this.empty = gl.createVertexArray();
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }

  private formats(k: Kind): [number, number, number] {
    const g = this.gl;
    return {
      r32f: [g.R32F, g.RED, g.FLOAT],
      r16f: [g.R16F, g.RED, g.HALF_FLOAT],
      rg16f: [g.RG16F, g.RG, g.HALF_FLOAT],
      rgba16f: [g.RGBA16F, g.RGBA, g.HALF_FLOAT],
      r11g11b10f: [g.R11F_G11F_B10F, g.RGB, g.HALF_FLOAT],
      rgba8: [g.RGBA8, g.RGBA, g.UNSIGNED_BYTE],
      r8: [g.R8, g.RED, g.UNSIGNED_BYTE],
      depth: [g.DEPTH_COMPONENT24, g.DEPTH_COMPONENT, g.UNSIGNED_INT],
    }[k] as [number, number, number];
  }

  texture(
    w: number,
    h: number,
    kind: Kind,
    o: { data?: ArrayBufferView; layers?: number; repeat?: boolean; mips?: boolean; nearest?: boolean } = {},
  ): Tex {
    const gl = this.gl,
      t = gl.createTexture(),
      k = o.layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D,
      [inner, format, type] = this.formats(kind),
      levels = o.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1,
      near = o.nearest || kind === "r32f" || kind === "depth";
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(k, t);
    if (o.layers) gl.texStorage3D(k, levels, inner, w, h, o.layers);
    else gl.texStorage2D(k, levels, inner, w, h);
    if (o.data) gl.texSubImage2D(k, 0, 0, 0, w, h, format, type, o.data);
    gl.texParameteri(k, gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : o.mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(k, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR);
    const wrap = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(k, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(k, gl.TEXTURE_WRAP_T, wrap);
    if (o.mips && o.data) gl.generateMipmap(k);
    const fine = o.mips && gl.getExtension("EXT_texture_filter_anisotropic");
    if (fine) gl.texParameterf(k, fine.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return { t, kind: k, w, h, layers: o.layers ?? 0, levels };
  }

  mips(...ts: Tex[]) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    for (const t of ts) {
      gl.bindTexture(t.kind, t.t);
      gl.generateMipmap(t.kind);
    }
  }

  /** Somewhere to draw: one or more textures (or one layer of them), and maybe a depth texture. */
  target(colors: Tex[], o: { depth?: Tex; layer?: number; level?: number } = {}): Target {
    const gl = this.gl,
      f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    colors.forEach((c, i) => {
      if (c.layers) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, c.t, o.level ?? 0, o.layer ?? 0);
      else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c.t, o.level ?? 0);
    });
    if (o.depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, o.depth.t, 0);
    gl.drawBuffers(colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    const state = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (state !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) throw new Error(`can't draw into this: ${state}`);
    const any = colors[0] ?? o.depth!;
    return { f, w: any.w >> (o.level ?? 0), h: any.h >> (o.level ?? 0) };
  }

  /** A target with several samples a pixel, to be resolved into a plain one. */
  smooth(w: number, h: number, samples: number): Target {
    const gl = this.gl,
      f = gl.createFramebuffer(),
      buffers: WebGLRenderbuffer[] = [];
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    for (const [at, format] of [
      [gl.COLOR_ATTACHMENT0, gl.RGBA16F],
      [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24],
    ]) {
      const r = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r);
      buffers.push(r);
    }
    const t = { f, w, h, buffers };
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      this.free(t);
      throw new Error("no multisampling here");
    }
    return t;
  }

  into(t: Target | null, w = this.gl.drawingBufferWidth, h = this.gl.drawingBufferHeight) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null);
    gl.viewport(0, 0, t ? t.w : w, t ? t.h : h);
  }

  /** Starts compiling. `ready()` tells when all are done, so the browser can use several threads for it. */
  program(vertex: string, fragment: string, defines: Record<string, string | number> = {}): Program {
    const gl = this.gl,
      head = `#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;\n${Object.entries(
        defines,
      )
        .map(([k, v]) => `#define ${k} ${v}\n`)
        .join("")}`;
    const make = (kind: number, name: string) => {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, head + source(name));
      gl.compileShader(s);
      return s;
    };
    const v = make(gl.VERTEX_SHADER, vertex),
      f = make(gl.FRAGMENT_SHADER, fragment),
      p = gl.createProgram();
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.linkProgram(p);
    const out = new Program(gl, p, `${vertex}+${fragment}`);
    this.waiting.push({ p: out, v, f });
    return out;
  }

  async ready() {
    const gl = this.gl;
    if (this.parallel)
      while (this.waiting.some((w) => !gl.getProgramParameter(w.p.p, this.parallel!.COMPLETION_STATUS_KHR)))
        await new Promise((r) => setTimeout(r, 15));
    for (const { p, v, f } of this.waiting.splice(0)) {
      if (!gl.getProgramParameter(p.p, gl.LINK_STATUS) && !gl.isContextLost())
        throw new Error(`${p.name}: ${gl.getShaderInfoLog(v) || ""}${gl.getShaderInfoLog(f) || ""}${gl.getProgramInfoLog(p.p) || ""}`);
      gl.deleteShader(v);
      gl.deleteShader(f);
    }
  }

  /** Runs a fragment shader over a whole target. */
  fill(p: Program, t: Target | null, values: Record<string, Value> = {}) {
    const gl = this.gl;
    this.into(t);
    p.set(values);
    gl.bindVertexArray(this.empty);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  free(...things: (Tex | Target | undefined)[]) {
    for (const t of things) {
      if (!t) continue;
      if ("t" in t) this.gl.deleteTexture(t.t);
      else {
        this.gl.deleteFramebuffer(t.f);
        for (const r of t.buffers ?? []) this.gl.deleteRenderbuffer(r);
      }
    }
  }
}
