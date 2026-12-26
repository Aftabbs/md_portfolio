// Target positions for the film's four shapes, in a space where screen height spans -1..1.
export type Shapes = { name: Float32Array; sphere: Float32Array; knot: Float32Array; wave: Float32Array };

const TEXT_W = 1400;
const TEXT_H = 520;
const TWO_LINE_ASPECT = 1.1;
const FIT_SHARE = 0.92;

function nameTargets(count: number, aspect: number): Float32Array {
  const c = document.createElement('canvas');
  c.width = TEXT_W; c.height = TEXT_H;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  const isTwoLines = aspect < TWO_LINE_ASPECT;
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const lines = isTwoLines ? ['Mohammed', 'Aftab'] : ['Mohammed Aftab'];
  let size = isTwoLines ? 210 : 170;
  const fontAt = (px: number) => `800 ${px}px "Inter Tight", "Segoe UI", sans-serif`;
  x.font = fontAt(size);
  const widest = Math.max(...lines.map((l) => x.measureText(l).width));
  if (widest > TEXT_W * FIT_SHARE) { size = Math.floor(size * TEXT_W * FIT_SHARE / widest); x.font = fontAt(size); }
  if (isTwoLines) { x.fillText('Mohammed', TEXT_W / 2, 160); x.fillText('Aftab', TEXT_W / 2, 370); }
  else x.fillText('Mohammed Aftab', TEXT_W / 2, 260);
  const px = x.getImageData(0, 0, TEXT_W, TEXT_H).data, pts: number[] = [];
  for (let y = 0; y < TEXT_H; y += 2) for (let i = 0; i < TEXT_W; i += 2) if (px[(y * TEXT_W + i) * 4 + 3] > 140) pts.push(i, y);
  const w = Math.min(aspect * 2 * 0.86, 3.1), out = new Float32Array(count * 3), n = pts.length / 2;
  const centreY = isTwoLines ? 265 : 260, lift = isTwoLines ? 0 : 0.08;
  for (let i = 0; i < count; i++) {
    const t = (i * 7919) % n;
    out[i * 3] = (pts[t * 2] - TEXT_W / 2) / TEXT_W * w + (Math.random() - 0.5) * 0.004;
    out[i * 3 + 1] = -(pts[t * 2 + 1] - centreY) / TEXT_W * w + lift + (Math.random() - 0.5) * 0.004;
    out[i * 3 + 2] = (Math.random() - 0.5) * 0.03;
  }
  return out;
}

function sphere(count: number, scale: number): Float32Array {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const y = 1 - 2 * (i + 0.5) / count, r = Math.sqrt(1 - y * y), ph = i * 2.39996, R = 0.8 * scale * (0.93 + 0.07 * Math.random());
    out[i * 3] = Math.cos(ph) * r * R; out[i * 3 + 1] = y * R; out[i * 3 + 2] = Math.sin(ph) * r * R;
  }
  return out;
}

function knot(count: number, scale: number): Float32Array {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const t = Math.random() * Math.PI * 2, r = Math.cos(3 * t) + 2, s = 0.25 * scale;
    const u = Math.random() * 6.283, v = Math.acos(2 * Math.random() - 1), tube = 0.075 * scale * Math.cbrt(Math.random());
    out[i * 3] = r * Math.cos(2 * t) * s + tube * Math.sin(v) * Math.cos(u);
    out[i * 3 + 1] = r * Math.sin(2 * t) * s + tube * Math.cos(v);
    out[i * 3 + 2] = -Math.sin(3 * t) * s * 1.6 + tube * Math.sin(v) * Math.sin(u);
  }
  return out;
}

function wave(count: number, scale: number): Float32Array {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    out[i * 3] = (Math.random() * 2 - 1) * 1.7 * Math.max(scale, 0.6);
    out[i * 3 + 1] = -0.42 + (Math.random() - 0.5) * 0.01;
    out[i * 3 + 2] = (Math.random() * 2 - 1) * 0.9;
  }
  return out;
}

export function buildShapes(count: number, aspect: number): Shapes {
  const scale = Math.min(1, aspect * 1.05);
  return { name: nameTargets(count, aspect), sphere: sphere(count, scale), knot: knot(count, scale), wave: wave(count, scale) };
}
