import { mulberry32 } from '../../../lib/world/rng';
import { INK, TINT } from '../../tokens';
import { deflection, SHADOW_RS } from './deflection';

export const WIDTH = 97;
export const RS = 5.3;
const SHADOW = SHADOW_RS * RS;
const SOURCE_DISTANCE = 10;
const TEXTURE_PX = 1024;
const TEXTURE_MM = 100;
const RADIAL_DELTA = 0.0075;

type Point = { x: number; y: number };
type Lens = { paint: (centre: Point, uv: boolean) => void };

function printedSky() {
  const el = document.createElement('canvas');
  el.width = el.height = TEXTURE_PX;
  const ctx = el.getContext('2d')!;
  const scale = TEXTURE_PX / TEXTURE_MM;
  ctx.scale(scale, scale);
  ctx.fillStyle = TINT.paperSoft;
  ctx.fillRect(0, 0, TEXTURE_MM, TEXTURE_MM);
  ctx.lineWidth = 0.25;
  ctx.strokeStyle = TINT.blueSoft;
  ctx.beginPath();
  for (let at = 5; at < TEXTURE_MM; at += 10) {
    ctx.moveTo(at, 0); ctx.lineTo(at, TEXTURE_MM);
    ctx.moveTo(0, at); ctx.lineTo(TEXTURE_MM, at);
  }
  ctx.stroke();

  const random = mulberry32(1916);
  for (let i = 0; i < 235; i++) {
    const x = 1 + random() * 98, y = 1 + random() * 98;
    const size = 0.13 + random() ** 3 * 0.46;
    ctx.fillStyle = i % 4 ? INK.navy : INK.blue;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, 2 * Math.PI);
    ctx.fill();
    if (size > 0.51) {
      ctx.strokeStyle = INK.blue;
      ctx.beginPath();
      ctx.moveTo(x - 1, y); ctx.lineTo(x + 1, y);
      ctx.moveTo(x, y - 1); ctx.lineTo(x, y + 1);
      ctx.stroke();
    }
  }
  return el;
}

let radial: Float32Array | undefined;

function radialMap() {
  // Thin screen at a fixed distance behind the lens. Use the actual
  // outgoing direction (tan α), including rays that loop around and
  // return to the back hemisphere. Other directions miss the screen.
  radial ??= Float32Array.from({ length: Math.ceil(WIDTH * Math.SQRT2 / RADIAL_DELTA) + 1 }, (_, i) => {
    const r = i * RADIAL_DELTA;
    if (r <= SHADOW) return 0;
    const alpha = deflection(r * 2 / RS);
    return Math.cos(alpha) > 0.08 ? 1 - SOURCE_DISTANCE * Math.tan(alpha) / r : NaN;
  });
  return radial;
}

function color(hex: string) {
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255).join(',');
}

function webglLens(canvas: HTMLCanvasElement): Lens | undefined {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!gl || gl.isContextLost()) return;
  const program = gl.createProgram();
  const shaders = [
    [gl.VERTEX_SHADER, `#version 300 es
      void main() {
        vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
        gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
      }`],
    [gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      uniform sampler2D sky;
      uniform sampler2D radial;
      uniform vec2 centre;
      uniform float pixels;
      uniform bool uv;
      out vec4 ink;
      void main() {
        vec2 p = vec2(gl_FragCoord.x, pixels - gl_FragCoord.y) * ${WIDTH}.0 / pixels;
        vec2 delta = p - centre;
        float radius = length(delta);
        vec3 navy = vec3(${color(INK.navy)});
        vec3 pale = vec3(${color(TINT.selectedSoft)});
        float raw = radius / ${RADIAL_DELTA};
        int i = int(raw);
        int j = i + 1;
        float a = texelFetch(radial, ivec2(i & 1023, i >> 10), 0).r;
        float b = texelFetch(radial, ivec2(j & 1023, j >> 10), 0).r;
        float k = mix(a, b, fract(raw));
        vec3 image = pale;
        if (!isnan(k)) image = texture(sky, (centre + delta * k) / ${TEXTURE_MM}.0).rgb;
        if (uv) {
          vec2 tilt = mat2(0.961,0.276,-0.276,0.961) * delta;
          vec2 disc = vec2(tilt.x, tilt.y * 2.15);
          float r = length(disc) / ${RS};
          float stripes = 0.5 + 0.5 * cos(26.0 * r + sin(0.6 * tilt.x));
          float band = smoothstep(2.8,3.25,r) * (1.0 - smoothstep(4.5,5.2,r));
          image = mix(image, vec3(${color(INK.lime)}), band * stripes * 0.94);
        }
        float feather = 0.5 * ${WIDTH}.0 / pixels;
        float edge = smoothstep(${SHADOW} - feather, ${SHADOW} + feather, radius);
        ink = vec4(mix(navy, image, edge), 1.0);
      }`],
  ] as const;

  for (const [type, source] of shaders) {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return;
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, printedSky());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.uniform1i(gl.getUniformLocation(program, 'sky'), 0);

  const lookup = radialMap();
  const rows = Math.ceil(lookup.length / 1024);
  const packed = new Float32Array(1024 * rows);
  packed.set(lookup);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 1024, rows, 0, gl.RED, gl.FLOAT, packed);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.uniform1i(gl.getUniformLocation(program, 'radial'), 1);

  const origin = gl.getUniformLocation(program, 'centre');
  const light = gl.getUniformLocation(program, 'uv');
  const pixels = gl.getUniformLocation(program, 'pixels');
  return {
    paint(centre, uv) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(origin, centre.x, centre.y);
      gl.uniform1i(light, Number(uv));
      gl.uniform1f(pixels, canvas.width);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

function cpuLens(canvas: HTMLCanvasElement): Lens {
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const sky = printedSky().getContext('2d')!;
  const texture = new Uint32Array(sky.getImageData(0, 0, TEXTURE_PX, TEXTURE_PX).data.buffer);
  const lookup = radialMap();
  const rgb = (hex: string) => {
    const n = Number.parseInt(hex.slice(1), 16);
    return (255 << 24) | ((n & 255) << 16) | (n & 65280) | (n >>> 16);
  };
  const navy = rgb(INK.navy), pale = rgb(TINT.selectedSoft), lime = rgb(INK.lime);
  let image: ImageData | undefined;
  let pixels: Uint32Array;
  return {
    paint({ x, y }, uv) {
      if (!image || image.width !== canvas.width) {
        image = ctx.createImageData(canvas.width, canvas.height);
        pixels = new Uint32Array(image.data.buffer);
      }
      const size = image.width;
      const step = WIDTH / size;
      let i = 0;
      for (let j = 0; j < size; j++) {
        const dy = (j + 0.5) * step - y;
        for (let k = 0; k < size; k++, i++) {
          const dx = (k + 0.5) * step - x;
          const r = Math.sqrt(dx * dx + dy * dy);
          if (r < SHADOW) { pixels[i] = navy; continue; }
          const raw = r / RADIAL_DELTA;
          const index = raw | 0;
          const a = lookup[index], b = lookup[index + 1];
          const factor = a + (raw - index) * (b - a);
          const sx = Math.floor((x + factor * dx) * TEXTURE_PX / TEXTURE_MM) & (TEXTURE_PX - 1);
          const sy = Math.floor((y + factor * dy) * TEXTURE_PX / TEXTURE_MM) & (TEXTURE_PX - 1);
          pixels[i] = Number.isNaN(factor) ? pale : texture[sy * TEXTURE_PX + sx];
          if (uv && r < 5.2 * RS) {
            const u = 0.961 * dx - 0.276 * dy, v = 2.15 * (0.276 * dx + 0.961 * dy);
            const band = Math.sqrt(u * u + v * v) / RS;
            if (band > 2.9 && band < 5.1 && Math.cos(26 * band + Math.sin(u * 0.6)) > 0) pixels[i] = lime;
          }
        }
      }
      ctx.putImageData(image, 0, 0);
    },
  };
}

export function createLens(front: HTMLCanvasElement, fallback: HTMLCanvasElement): Lens & { gpu: boolean } {
  const lens = webglLens(front);
  front.hidden = !lens;
  fallback.hidden = Boolean(lens);
  return lens ? { ...lens, gpu: true } : { ...cpuLens(fallback), gpu: false };
}
