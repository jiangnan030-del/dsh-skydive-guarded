#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';
import { resolve } from 'node:path';
import { AcpClient } from '../src/acp.mjs';
import { recordAndTranscribe, safeText } from '../src/voice.mjs';

const usage = `Usage: skydive-voice --model /path/to/whisper.bin --input-format FORMAT --input-device DEVICE [--seconds 6] [--dsh dsh] [--profile acp] [--ffmpeg ffmpeg] [--whisper whisper-cli] [--cwd DIR]\nLinux PulseAudio: --input-format pulse --input-device default\nmacOS: --input-format avfoundation --input-device :0\nWindows: --input-format dshow --input-device 'audio=YOUR DEVICE NAME'\nInstall ffmpeg, whisper.cpp, a Whisper model and DeepSeek Harness separately.\n`;
const opts = {}; const allowed = new Set(['model','input-format','input-device','seconds','dsh','profile','ffmpeg','whisper','cwd']);
for (let i=2; i<process.argv.length; i++) { const arg=process.argv[i]; if (arg === '--help') { console.log(usage); process.exit(0); } if (!arg.startsWith('--') || !allowed.has(arg.slice(2)) || !process.argv[i+1] || process.argv[i+1].startsWith('--')) { console.error(usage); process.exit(2); } opts[arg.slice(2)] = process.argv[++i]; }
if (!process.stdin.isTTY || !opts.model || !opts['input-format'] || !opts['input-device']) { console.error(usage + '\nAn interactive local terminal is required.'); process.exit(2); }
const seconds = Number(opts.seconds ?? 6);
if (!Number.isInteger(seconds) || seconds < 1 || seconds > 30) { console.error('Seconds must be an integer from 1 to 30.'); process.exit(2); }
if (opts.profile && !/^[A-Za-z0-9_-]+$/.test(opts.profile)) { console.error('Invalid profile name'); process.exit(2); }
const cwd = resolve(opts.cwd || process.cwd());
const rl = createInterface({input:process.stdin, output:process.stdout});
let closing = false; const abortController = new AbortController();
const acp = new AcpClient(opts.dsh || 'dsh', ['--profile',opts.profile || 'acp'], {
  cwd,
  onUpdate(params) { const update=params?.update; if (update?.sessionUpdate === 'agent_message_chunk' && update.content?.type === 'text') process.stdout.write(safeText(update.content.text, 8000)); },
  async onPermission(params) {
    const choice = (params?.options || []).find(o => o.kind === 'allow_once');
    const detail = JSON.stringify(params?.toolCall || {});
    console.log('\nACP permission requested:', safeText(detail, 4000));
    if (detail.length > 4000) { console.log('Request detail too long to review; denied.'); return {outcome:{outcome:'cancelled'}}; }
    if (!choice) { console.log('No one-time allow option; denied.'); return {outcome:{outcome:'cancelled'}}; }
    const answer = await rl.question('Type YES to allow this request once; anything else denies: ');
    return answer.trim() === 'YES' ? {outcome:{outcome:'selected',optionId:choice.optionId}} : {outcome:{outcome:'cancelled'}};
  }
});
process.on('SIGINT', () => { if (closing) return; closing=true; abortController.abort(); acp.cancel(); acp.proc.kill('SIGTERM'); rl.close(); process.exitCode=130; });
try {
  console.log('Starting Harness ACP. Native desktop approval is separate from ACP prompts.');
  await acp.start(cwd);
  while (!closing) {
    const action=(await rl.question('\nEnter to record, or q to quit: ')).trim(); if (action.toLowerCase()==='q') break;
    console.log(`Recording ${seconds} seconds…`);
    const transcript = await recordAndTranscribe({ffmpeg:opts.ffmpeg || 'ffmpeg',whisper:opts.whisper || 'whisper-cli',model:resolve(opts.model),inputFormat:opts['input-format'],inputDevice:opts['input-device'],seconds,signal:abortController.signal});
    if (closing) break;
    console.log('\nTranscript (will be sent to configured model):\n' + safeText(transcript, 12000));
    if ((await rl.question('Type YES to send; anything else discards: ')).trim() !== 'YES' || closing) continue;
    const result = await acp.prompt(transcript); console.log(`\n[ACP stop reason: ${safeText(result?.stopReason,100)}]`);
  }
} catch (error) { console.error('\nError:',safeText(error.message,1000)); process.exitCode=1; }
finally { if (!closing) await acp.close(); rl.close(); }
