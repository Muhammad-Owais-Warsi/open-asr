// Listens to the microphone and turns speech into text, in its own process so the terminal never lags.
// stdin:  "on" / "off", one per line. Closing stdin quits.
// stdout: one JSON object per line: {type:"ready"|"on"|"off"} {type:"level",value} {type:"partial"|"sentence",text} {type:"error",text}
import { dlopen, FFIType as T, ptr } from "bun:ffi";
import { join as path } from "node:path";
import { join } from "./words.js";

const vendor = path(import.meta.dir, "vendor");
const RATE = 16000, FRAMES = 1280, BUFFERS = 16; // 80 ms pieces, over a second of slack
const say = (m: object) => process.stdout.write(JSON.stringify(m) + "\n");
const read = async (name: string) => new Uint8Array(await Bun.file(path(vendor, name)).arrayBuffer());

// ---- Speech recognition (TinyASR) ----
let x: any, models = 0, session = 0;
const bytes = () => new Uint8Array(x.memory.buffer);
const put = (b: Uint8Array) => { const p = x.tinyasr_alloc(b.length); bytes().set(b, p); return p; };
const str = (p: number) => { if (!p) return ""; const m = bytes(); return new TextDecoder().decode(m.slice(p, m.indexOf(0, p))); };

async function load() {
  const [fast, asr, vad] = await Promise.all([read("tinyasr-relaxed.wasm"), read("en-ru-uk.tzf.gz").then(b => Bun.gunzipSync(b)), read("silero_vad.onnx.gz").then(b => Bun.gunzipSync(b))]);
  const wasm = WebAssembly.validate(fast) ? fast : await read("tinyasr.wasm");
  x = (await WebAssembly.instantiate(wasm, { env: { now: () => performance.now() / 1000 } })).instance.exports;
  const a = put(asr), v = put(vad), err = put(new Uint8Array(512));
  models = x.tinyasr_load(a, asr.length, v, vad.length, err, 512);
  if (!models) throw new Error(str(err) || "Could not load the speech model");
  x.tinyasr_dealloc(a, asr.length); x.tinyasr_dealloc(v, vad.length); x.tinyasr_dealloc(err, 512);
}
function begin() {
  const lang = put(new TextEncoder().encode("en\0")), err = put(new Uint8Array(512));
  session = x.tinyasr_session_new(models, lang, x.tinyasr_clock(), 0, 1, err, 512);
  const why = str(err);
  x.tinyasr_dealloc(lang, 3); x.tinyasr_dealloc(err, 512);
  if (!session) throw new Error(why || "Could not start listening");
}
function report(json: string) {
  for (const e of JSON.parse(json || "[]")) {
    if (e.type === "commit") say({ type: "sentence", text: join(e.words) });
    else if (e.type === "partial") say({ type: "partial", text: join([...e.open, ...e.tail]) });
  }
}
function hear(pcm: Int16Array) {
  let sum = 0;
  const p = x.tinyasr_alloc(pcm.length * 4), f = new Float32Array(x.memory.buffer, p, pcm.length);
  for (let i = 0; i < pcm.length; i++) { f[i] = pcm[i]! / 32768; sum += f[i]! ** 2; }
  say({ type: "level", value: Math.sqrt(sum / pcm.length) });
  report(str(x.tinyasr_session_push(session, p, pcm.length)));
  x.tinyasr_dealloc(p, pcm.length * 4);
}
function end() {
  if (!session) return;
  report(str(x.tinyasr_session_finish(session)));
  x.tinyasr_session_free(session);
  session = 0;
}

// ---- Microphone ----
type Mic = { read(): Int16Array[]; close(): void };

function windowsMic(): Mic {
  const { symbols: w } = dlopen("winmm.dll", {
    waveInOpen: { args: [T.ptr, T.u32, T.ptr, T.u64, T.u64, T.u32], returns: T.u32 },
    waveInPrepareHeader: { args: [T.u64, T.ptr, T.u32], returns: T.u32 },
    waveInUnprepareHeader: { args: [T.u64, T.ptr, T.u32], returns: T.u32 },
    waveInAddBuffer: { args: [T.u64, T.ptr, T.u32], returns: T.u32 },
    waveInStart: { args: [T.u64], returns: T.u32 },
    waveInReset: { args: [T.u64], returns: T.u32 },
    waveInClose: { args: [T.u64], returns: T.u32 },
  });
  // WAVEFORMATEX: 16-bit mono PCM at 16 kHz
  const format = new DataView(new ArrayBuffer(18));
  format.setUint16(0, 1, true); format.setUint16(2, 1, true); format.setUint32(4, RATE, true);
  format.setUint32(8, RATE * 2, true); format.setUint16(12, 2, true); format.setUint16(14, 16, true);
  const handle = new BigUint64Array(1);
  const code = w.waveInOpen(ptr(handle), 0xffffffff, ptr(format.buffer), 0, 0, 0);
  if (code) throw new Error(code === 2 || code === 6 ? "No microphone found" : code === 4 ? "Another app is using the microphone" : `Couldn't open the microphone (code ${code}). Check Windows Settings > Privacy > Microphone`);
  const h = handle[0]!, SIZE = 48; // sizeof(WAVEHDR) on 64-bit Windows
  const buffers = Array.from({ length: BUFFERS }, () => {
    const pcm = new Int16Array(FRAMES), header = new DataView(new ArrayBuffer(SIZE));
    header.setBigUint64(0, BigInt(ptr(pcm)), true);
    header.setUint32(8, FRAMES * 2, true);
    const at = ptr(header.buffer);
    w.waveInPrepareHeader(h, at, SIZE);
    w.waveInAddBuffer(h, at, SIZE);
    return { pcm, header, at };
  });
  w.waveInStart(h);
  let next = 0;
  return {
    read() {
      const out: Int16Array[] = [];
      for (let n = 0; n < BUFFERS; n++) {
        const b = buffers[next]!;
        if (!(b.header.getUint32(24, true) & 1)) break; // WHDR_DONE
        out.push(b.pcm.slice(0, b.header.getUint32(12, true) / 2));
        w.waveInAddBuffer(h, b.at, SIZE);
        next = (next + 1) % BUFFERS;
      }
      return out;
    },
    close() {
      w.waveInReset(h);
      for (const b of buffers) w.waveInUnprepareHeader(h, b.at, SIZE);
      w.waveInClose(h);
    },
  };
}

// For tests and demos: plays a 16 kHz mono WAV at normal speed instead of using the microphone.
// Replacing the file plays the new one, so a script can speak its next line when the agent is ready.
async function fileMic(file: string): Promise<Mic> {
  const start = performance.now();
  let pcm = new Int16Array(0), at = 0, sent = 0, seen = 0;
  const load = async () => {
    const f = Bun.file(file);
    if (!(await f.exists()) || f.lastModified === seen) return;
    seen = f.lastModified;
    pcm = new Int16Array((await f.arrayBuffer()).slice(44));
    at = 0;
  };
  await load();
  const watch = setInterval(() => load().catch(() => {}), 200);
  return {
    read() {
      const out: Int16Array[] = [];
      for (const due = (performance.now() - start) / 1000 * RATE; sent + FRAMES <= due; sent += FRAMES, at += FRAMES) {
        const piece = new Int16Array(FRAMES);
        piece.set(pcm.subarray(at, at + FRAMES));
        out.push(piece);
      }
      return out;
    },
    close() { clearInterval(watch); },
  };
}

let mic: Mic | undefined, timer: Timer | undefined;

async function on() {
  if (mic) return;
  if (process.env.VOICE_TEST_WAV) mic = await fileMic(process.env.VOICE_TEST_WAV);
  else if (process.platform === "win32") mic = windowsMic();
  else throw new Error("The terminal microphone only works on Windows so far");
  begin();
  say({ type: "on" });
  let silent = 0;
  timer = setInterval(() => {
    try {
      for (const pcm of mic!.read()) {
        // A blocked or muted mic gives perfect zeros; a real one always has a little noise.
        silent = pcm.some(v => v) ? 0 : silent + 1;
        if (silent === 40 && !process.env.VOICE_TEST_WAV) say({ type: "error", text: "The microphone is silent. Is it muted or blocked in Windows privacy settings?" });
        hear(pcm);
      }
    } catch (e) { fail(e); }
  }, 30);
}
function off() {
  if (!mic) return;
  clearInterval(timer);
  mic.close();
  mic = undefined;
  end();
  say({ type: "off" });
}
function fail(e: unknown) {
  say({ type: "error", text: e instanceof Error ? e.message : String(e) });
  off();
}

try {
  await load();
  say({ type: "ready" });
  for await (const line of console) {
    try { if (line.trim() === "on") await on(); else if (line.trim() === "off") off(); } catch (e) { fail(e); }
  }
} catch (e) { say({ type: "error", text: e instanceof Error ? e.message : String(e) }); }
off();
process.exit();
