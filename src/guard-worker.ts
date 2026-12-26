// Runs the prompt-injection classifier off the main thread so typing and animation stay smooth.
// The ONNX export takes a fixed 128-token input, so text is padded or truncated to that length.
import { AutoModelForSequenceClassification, AutoTokenizer, env, type PreTrainedModel, type PreTrainedTokenizer, type Tensor } from '@huggingface/transformers';

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = '/models/';

const MODEL = 'injection';
const SEQ_LEN = 128;
const INJECTION_INDEX = 1;

type Request = { id: number; text: string };
type Loaded = { tokenizer: PreTrainedTokenizer; model: PreTrainedModel };
let loading: Promise<Loaded> | null = null;

const load = () => (loading ||= Promise.all([
  AutoTokenizer.from_pretrained(MODEL),
  AutoModelForSequenceClassification.from_pretrained(MODEL, { dtype: 'q8' }),
]).then(([tokenizer, model]) => ({ tokenizer, model })));

function injectionProbability(logits: Tensor): number {
  const values = Array.from(logits.data as Float32Array);
  const peak = Math.max(...values);
  const exp = values.map((v) => Math.exp(v - peak));
  return exp[INJECTION_INDEX] / exp.reduce((a, b) => a + b, 0);
}

self.onmessage = async (event: MessageEvent<Request>) => {
  const { id, text } = event.data;
  try {
    const { tokenizer, model } = await load();
    const started = performance.now();
    const inputs = tokenizer(text, { padding: 'max_length', truncation: true, max_length: SEQ_LEN });
    const { logits } = (await model(inputs)) as { logits: Tensor };
    self.postMessage({ id, score: injectionProbability(logits), ms: performance.now() - started });
  } catch (err) {
    self.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
};
