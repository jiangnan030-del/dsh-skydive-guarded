import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
export async function request(path, body, signal) {
  const file=join(homedir(),'.dsh-skydive','session.json');
  const {port,token}=JSON.parse(await readFile(file,'utf8'));
  if(!Number.isInteger(port)||port<1||port>65535||typeof token!=='string'||token.length<40) throw new Error('Invalid session file');
  const r=await fetch(`http://127.0.0.1:${port}${path}`,{method:body?'POST':'GET',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:body?JSON.stringify(body):undefined,signal});
  const out=await r.json(); if(!r.ok) throw new Error(out.error || 'Request failed'); return JSON.stringify(out);
}
