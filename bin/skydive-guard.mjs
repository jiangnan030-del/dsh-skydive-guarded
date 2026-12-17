#!/usr/bin/env node
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile, unlink, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { GuardedSession,validateOrigins } from '../src/core.mjs';
import { createGuardServer } from '../src/server.mjs';
import { createBrowser } from '../src/browser.mjs';

const argv=process.argv.slice(2), allowed=[];
for(let i=0;i<argv.length;i++) { if(argv[i]==='--allow-origin' && argv[i+1]) allowed.push(argv[++i]); else { console.error('Usage: skydive-guard --allow-origin https://example.com [--allow-origin https://other.example]'); process.exit(1); } }
if(!stdin.isTTY || !stdout.isTTY) {console.error('An interactive terminal is required for approvals.');process.exit(1);}
const origins=validateOrigins(allowed);
const adapter=await createBrowser(origins);
const rl=createInterface({input:stdin,output:stdout});
const approve=async(action,signal)=>{
  if(signal?.aborted)return false;
  // Visible, escaped JSON ensures action text cannot spoof terminal control sequences.
  console.log('\nAction proposal:', JSON.stringify(action).replace(/[\u007f-\u009f]/g,'?'));
  try {const reply=await rl.question('Approve this single action? Type YES: ',{signal});return reply==='YES';} catch {return false;}
};
const session=new GuardedSession({adapter,approve,origins});
const token=randomBytes(32).toString('hex');
const server=createGuardServer(session,token);
await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
const dir=join(homedir(),'.dsh-skydive'), file=join(dir,'session.json');
await mkdir(dir,{recursive:true,mode:0o700});
// Refuse symlinks and existing session files; stale files must be removed by the owner.
try {
  await writeFile(file,JSON.stringify({port:server.address().port,token}),{mode:0o600,flag:'wx'});
} catch (error) {
  server.close(); rl.close(); await adapter.close();
  throw error;
}
console.log('Browser ready. Allowed origins:',[...origins].join(', '));
console.log('Every action requires YES here. Press Ctrl+C to stop. Session file:',file);
let closing=false;
async function shutdown(){if(closing)return;closing=true;server.close();rl.close();await adapter.close();try{const x=JSON.parse(await readFile(file,'utf8'));if(x.token===token)await unlink(file);}catch{} process.exit(0);}
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
