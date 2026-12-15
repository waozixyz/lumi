import { record, type Recording } from "ziran/audio/recorder";
import { encodeBase64Url, decodeBase64Url } from "ziran/bytes/base64url";
import { load, play, stop, type SoundLoad } from "ziran/audio/audio";

export interface VoiceClip { data: string; size: number; duration: number }

export function voiceCapture() {
  let input: Recording | undefined;
  let length = 0, offset = 0;
  let finishing = false;
  let fragments: string[] = [];
  let carry: number[] = [];
  function cancel() {
    input?.cancel(); input = undefined;
    fragments = []; carry = []; finishing = false; offset = 0;
  }
  function encode(bytes: number[], final = false) {
    const joined = [...carry, ...bytes];
    const count = final ? joined.length : joined.length - joined.length % 3;
    fragments.push(encodeBase64Url(joined.slice(0, count)) ?? "");
    carry = joined.slice(count);
  }
  function finish() {
    if (!input || finishing) return;
    input.finish();
    length = input.state().samples;
    finishing = true;
    const header = [82,73,70,70,0,0,0,0,87,65,86,69,102,109,116,32,16,0,0,0,1,0,1,0,128,62,0,0,0,125,0,0,2,0,16,0,100,97,116,97,0,0,0,0];
    const size = length * 2;
    for (let i = 0; i < 4; i++) { header[4+i] = Math.floor((size+36)/Math.pow(256,i)) % 256; header[40+i] = Math.floor(size/Math.pow(256,i)) % 256; }
    encode(header);
  }
  return {
    start: () => { cancel(); input = record(); }, cancel, finish,
    active: () => !!input,
    poll: (): { state: string; seconds?: number; clip?: VoiceClip } => {
      if (!input) return {state: "idle"};
      const state = input.state();
      if (state.failed || (!finishing && !state.pending && !state.recording && state.samples === 0)) { cancel(); return {state: "failed"}; }
      if (!finishing && (state.samples >= 960000 || (!state.pending && !state.recording && state.samples > 0))) finish();
      if (!finishing) return {state: "recording", seconds: state.samples / 16000};
      if (!length) { cancel(); return {state: "failed"}; }
      const samples = input.read(offset, Math.min(4096, length-offset));
      if (!samples.length && offset < length) { cancel(); return {state: "failed"}; }
      const bytes: number[] = [];
      for (const sample of samples) { const value = sample < 0 ? sample + 65536 : sample; bytes.push(value % 256, Math.floor(value / 256)); }
      encode(bytes); offset += samples.length;
      if (offset < length) return {state: "encoding"};
      encode([], true);
      const data = fragments.join("");
      const clip = {data, size: 44+length*2, duration: length/16000};
      cancel();
      return {state: "done", clip};
    }
  };
}

export function voicePlayer() {
  let loading: SoundLoad | undefined;
  let voice = 0;
  function close() { if (voice) stop(voice); voice = 0; loading?.cancel(); loading = undefined; }
  return {
    close,
    open: (data: string) => {
      close();
      const bytes = decodeBase64Url(data, 1920044);
      if (!bytes) return false;
      loading = load(bytes); return true;
    },
    active: () => !!loading && !voice,
    poll: () => {
      if (!loading || voice) return "ready";
      const result = loading.poll();
      if (result.state === "pending") return "pending";
      if (result.state === "failed") { close(); return "failed"; }
      voice = play(result.sound);
      if (!voice) { close(); return "failed"; }
      return "ready";
    }
  };
}
