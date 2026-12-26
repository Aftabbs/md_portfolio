// The opening film: GPU particles that form the name, then a sphere, a knot and a wave as the
// visitor scrolls. Everything is computed in the vertex shader from four target shapes.
import { buildShapes } from './film-shapes';
import { FRAGMENT_SHADER, VERTEX_SHADER } from './film-shaders';

const PARTICLES_DESKTOP = 40000;
const PARTICLES_PHONE = 16000;
const PHONE_WIDTH = 700;
const MAX_PIXEL_RATIO = 1.5;
const SLOW_FRAME_MS = 20;
const SAMPLE_FRAMES = 90;
const LOW_QUALITY_SHARE = 0.55;
const INTRO_SECONDS = 2.6;
const SCROLL_EASE = 0.07;
const STAGES = 3;
const MAX_FRAME_GAP_MS = 100;
const FONT_WAIT_MS = 1500;

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`Shader failed: ${gl.getShaderInfoLog(shader)}`);
  return shader;
}

function program(gl: WebGL2RenderingContext): WebGLProgram {
  const p = gl.createProgram()!;
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Link failed: ${gl.getProgramInfoLog(p)}`);
  return p;
}

export function initFilm(isReduced: boolean): void {
  const film = document.getElementById('film')!;
  const canvas = document.getElementById('gl') as HTMLCanvasElement;
  const caps = [...document.querySelectorAll<HTMLElement>('.cap')];
  const gl = isReduced ? null : canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: false });
  if (!gl) { document.body.classList.add('still'); return; }

  let prog: WebGLProgram;
  try { prog = program(gl); } catch (err) { console.warn('Film disabled', err); document.body.classList.add('still'); return; }
  gl.useProgram(prog);
  const uniform = (name: string) => gl.getUniformLocation(prog, name);
  const count = innerWidth < PHONE_WIDTH ? PARTICLES_PHONE : PARTICLES_DESKTOP;
  const buffers = new Map<string, WebGLBuffer>();
  const attr = (name: string, data: Float32Array, size: number) => {
    const loc = gl.getAttribLocation(prog, name);
    if (!buffers.has(name)) buffers.set(name, gl.createBuffer()!);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.get(name)!);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  };
  attr('aS', new Float32Array(count * 4).map(Math.random), 4);

  let width = 0, height = 0, ratio = 1, aspect = 1, drawCount = count, isTuned = false, shapesWidth = -1;
  const rebuildShapes = () => {
    shapesWidth = width;
    const s = buildShapes(count, aspect);
    attr('aA', s.name, 3); attr('aB', s.sphere, 3); attr('aC', s.knot, 3); attr('aD', s.wave, 3);
  };
  // Phones fire resize when the address bar hides during scroll; only a width change rebuilds shapes.
  const resize = () => {
    ratio = Math.min(devicePixelRatio || 1, isTuned ? 1 : MAX_PIXEL_RATIO);
    width = canvas.clientWidth; height = canvas.clientHeight; aspect = width / height;
    canvas.width = width * ratio; canvas.height = height * ratio;
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (width !== shapesWidth) rebuildShapes();
  };

  const mouse = [9, 9], mouseTarget = [9, 9];
  film.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseTarget[0] = ((e.clientX - r.left) / width * 2 - 1) * aspect;
    mouseTarget[1] = -((e.clientY - r.top) / height * 2 - 1);
  });
  film.addEventListener('pointerleave', () => { mouseTarget[0] = 9; mouseTarget[1] = 9; });

  let isVisible = true;
  new IntersectionObserver((entries) => { isVisible = entries[0].isIntersecting; }).observe(film);
  const progress = () => {
    const total = film.offsetHeight - innerHeight;
    return Math.max(0, Math.min(1, -film.getBoundingClientRect().top / total)) * STAGES;
  };
  let current = 0, lastCaption = -1;
  const captions = (p: number) => {
    if (Math.abs(p - lastCaption) < 0.002) return;
    lastCaption = p;
    for (const c of caps) {
      const k = Number(c.dataset.k), d = Math.abs(p - k);
      c.style.opacity = String(Math.max(0, 1 - d * 2.6));
      c.style.transform = `translateY(${(p - k) * -40}px)`;
    }
  };

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.clearColor(0, 0, 0, 0);
  const start = performance.now();
  let frameTimes: number[] = [];
  const tune = (now: number, t: number) => {
    if (isTuned || t < 3) return;
    if (frameTimes.length && now - frameTimes[frameTimes.length - 1] > MAX_FRAME_GAP_MS) frameTimes = [];
    frameTimes.push(now);
    if (frameTimes.length <= SAMPLE_FRAMES) return;
    const msPerFrame = (frameTimes[frameTimes.length - 1] - frameTimes[0]) / (frameTimes.length - 1);
    frameTimes = [];
    if (msPerFrame > SLOW_FRAME_MS) { isTuned = true; drawCount = Math.round(count * LOW_QUALITY_SHARE); resize(); }
  };
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    current += (progress() - current) * SCROLL_EASE;
    captions(current);
    if (!isVisible || document.hidden) { frameTimes = []; return; }
    const t = (now - start) / 1000;
    mouse[0] += (mouseTarget[0] - mouse[0]) * 0.12;
    mouse[1] += (mouseTarget[1] - mouse[1]) * 0.12;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uniform('uT'), t);
    gl.uniform1f(uniform('uP'), current);
    gl.uniform1f(uniform('uAsp'), aspect);
    gl.uniform1f(uniform('uDpr'), ratio);
    gl.uniform1f(uniform('uSize'), count > PARTICLES_PHONE ? 2.6 : 3);
    gl.uniform1f(uniform('uIn'), Math.min(1, t / INTRO_SECONDS));
    gl.uniform1f(uniform('uAl'), (count > PARTICLES_PHONE ? 0.75 : 0.9) * (1 + Math.min(current, 1) * 0.5));
    gl.uniform2f(uniform('uM'), mouse[0], mouse[1]);
    gl.drawArrays(gl.POINTS, 0, drawCount);
    tune(now, t);
  };

  const begin = () => { resize(); document.body.classList.add('film-on'); requestAnimationFrame(frame); };
  const font = document.fonts.load('800 170px "Inter Tight"');
  const timeout = new Promise((r) => setTimeout(r, FONT_WAIT_MS));
  Promise.race([font, timeout]).catch(() => undefined).finally(begin);
  // If the font arrives after the timeout, redraw the name in it once.
  font.then(() => { if (shapesWidth >= 0) rebuildShapes(); }).catch(() => undefined);
  let timer = 0;
  addEventListener('resize', () => { clearTimeout(timer); timer = window.setTimeout(resize, 150); });
}
