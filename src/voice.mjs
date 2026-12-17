import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

export function safeText(value, limit = 4000) { return stripVTControlCharacters(String(value ?? '')).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/g, '').slice(0, limit); }
export function run(program, args, timeoutMs, signal) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { stdio: ['ignore', 'ignore', 'pipe'], shell: false }); let stderr = ''; let timedOut = false;
    const abort = () => child.kill('SIGKILL');
    if (signal?.aborted) abort(); else signal?.addEventListener('abort', abort, { once:true });
    child.stderr.on('data', chunk => { stderr = (stderr + chunk.toString()).slice(-4000); });
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs);
    child.on('error', error => { clearTimeout(timer); reject(error); });
    child.on('close', code => { clearTimeout(timer); signal?.removeEventListener('abort', abort); if (code === 0 && !timedOut && !signal?.aborted) resolve(); else reject(new Error(`${program} failed${timedOut ? ' (timeout)' : ` (${code})`}: ${safeText(stderr, 800)}`)); });
  });
}
export async function recordAndTranscribe({ ffmpeg = 'ffmpeg', whisper = 'whisper-cli', model, inputFormat, inputDevice, seconds = 6, signal }) {
  if (!model || !inputFormat || !inputDevice) throw new Error('model, input format and input device are required');
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 30) throw new Error('recording duration must be 1–30 seconds');
  const dir = await mkdtemp(join(tmpdir(), 'dsh-skydive-')); const wav = join(dir, 'audio.wav'); const out = join(dir, 'transcript');
  try {
    await run(ffmpeg, ['-hide_banner','-loglevel','error','-nostdin','-f',inputFormat,'-i',inputDevice,'-t',String(seconds),'-ar','16000','-ac','1','-c:a','pcm_s16le','-y',wav], (seconds + 15) * 1000, signal);
    await run(whisper, ['-m',model,'-f',wav,'-nt','-np','-otxt','-of',out], 180000, signal);
    const data = await readFile(out + '.txt'); if (data.length > 65536) throw new Error('Transcript too large');
    const text = data.toString('utf8').trim(); if (!text) throw new Error('Empty transcript'); if (text.length > 12000 || safeText(text, 12001) !== text) throw new Error('Transcript contains unsupported control characters or exceeds 12000 characters'); return text;
  } finally { await rm(dir, { recursive:true, force:true }); }
}
