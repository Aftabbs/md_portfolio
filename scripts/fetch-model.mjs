// Downloads the on-device prompt-injection classifier into public/models so the site serves it
// itself (no third-party model host at runtime). Pinned to one revision; skipped if already present.
// Model: marklkelly/bert-tiny-injection-detector, Apache-2.0, int8 ONNX (about 4.5 MB).
import { access, mkdir, writeFile } from 'node:fs/promises';

const REPO = 'marklkelly/bert-tiny-injection-detector';
const REVISION = process.env.MODEL_REVISION || 'a599dc7ab2552bca0d097e2b4afa7cb584638da4';
const DEST = new URL('../public/models/injection/', import.meta.url);
const FILES = [
  ['config.json', 'config.json'],
  ['tokenizer.json', 'tokenizer.json'],
  ['tokenizer_config.json', 'tokenizer_config.json'],
  ['special_tokens_map.json', 'special_tokens_map.json'],
  ['onnx/opset11/model.int8.onnx', 'onnx/model_quantized.onnx'],
  ['LICENSE', 'LICENSE'],
  ['NOTICE', 'NOTICE'],
];

async function exists(url) {
  try { await access(url); return true; } catch { return false; }
}

for (const [src, dst] of FILES) {
  const out = new URL(dst, DEST);
  if (await exists(out)) continue;
  const res = await fetch(`https://huggingface.co/${REPO}/resolve/${REVISION}/${src}`);
  if (!res.ok) throw new Error(`fetch-model: ${src} returned ${res.status}`);
  await mkdir(new URL('.', out), { recursive: true });
  await writeFile(out, Buffer.from(await res.arrayBuffer()));
  console.log(`fetch-model: ${dst}`);
}
