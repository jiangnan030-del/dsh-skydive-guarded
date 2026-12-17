import { spawn } from 'node:child_process';
import { StringDecoder } from 'node:string_decoder';

// Narrow ACP v1, NDJSON transport. ACP is a trusted local process, not a network server.
export class AcpClient {
  constructor(command, args, { cwd, onUpdate = () => {}, onPermission = async () => ({ outcome: { outcome: 'cancelled' } }) } = {}) {
    this.proc = spawn(command, args, { cwd, stdio: ['pipe', 'pipe', 'inherit'], shell: false });
    this.pending = new Map(); this.nextId = 1; this.buffer = ''; this.onUpdate = onUpdate; this.onPermission = onPermission;
    const decoder = new StringDecoder('utf8');
    this.proc.stdout.on('data', chunk => this.consume(decoder.write(chunk)));
    this.proc.on('error', err => this.fail(err));
    this.proc.on('exit', (code, signal) => this.fail(new Error(`ACP process exited (${code ?? signal})`)));
    this.proc.stdin.on('error', err => this.fail(err));
  }
  send(message) { if (!this.proc.stdin.writable) throw new Error('ACP connection closed'); this.proc.stdin.write(JSON.stringify(message) + '\n'); }
  request(method, params, timeout = 600000) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(`ACP ${method} timed out`)); }, timeout);
      this.pending.set(id, { resolve, reject, timer });
      try { this.send({ jsonrpc: '2.0', id, method, params }); } catch (error) { clearTimeout(timer); this.pending.delete(id); reject(error); }
    });
  }
  consume(data) {
    this.buffer += data;
    if (this.buffer.length > 1048576) { this.fail(new Error('ACP message exceeded size limit')); this.proc.kill(); return; }
    let end;
    while ((end = this.buffer.indexOf('\n')) !== -1) {
      const line = this.buffer.slice(0, end); this.buffer = this.buffer.slice(end + 1);
      if (!line.trim()) continue;
      let msg; try { msg = JSON.parse(line); } catch { this.fail(new Error('Invalid ACP JSON')); this.proc.kill(); return; }
      if (msg.method && msg.id !== undefined) {
        Promise.resolve().then(() => msg.method === 'session/request_permission' ? this.onPermission(msg.params) : Promise.reject(new Error('Unsupported method')))
          .then(result => this.send({ jsonrpc: '2.0', id: msg.id, result }), () => { try { this.send({ jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Request not supported' } }); } catch {} });
      } else if (msg.method === 'session/update') { try { this.onUpdate(msg.params); } catch {} }
      else if (msg.id !== undefined && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id); this.pending.delete(msg.id); clearTimeout(p.timer);
        if (msg.error) p.reject(new Error(`ACP error: ${String(msg.error.message).slice(0, 500)}`)); else p.resolve(msg.result);
      }
    }
  }
  fail(error) { for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(error); } this.pending.clear(); }
  async start(cwd) {
    const init = await this.request('initialize', { protocolVersion: 1, clientCapabilities: {}, clientInfo: { name: 'dsh-skydive-voice', version: '0.2.0' } }, 30000);
    if (init?.protocolVersion !== 1) throw new Error('ACP v1 not supported');
    const session = await this.request('session/new', { cwd, mcpServers: [] }, 30000);
    if (typeof session?.sessionId !== 'string') throw new Error('Invalid ACP session');
    this.sessionId = session.sessionId; return session;
  }
  prompt(text) { if (!this.sessionId) throw new Error('No ACP session'); return this.request('session/prompt', { sessionId: this.sessionId, prompt: [{ type: 'text', text }] }); }
  cancel() { if (this.sessionId) { try { this.send({ jsonrpc:'2.0', method:'session/cancel', params:{sessionId:this.sessionId} }); } catch {} } }
  async close() { if (this.sessionId) { try { await this.request('session/close', { sessionId:this.sessionId }, 3000); } catch {} } this.proc.stdin.end(); const timer = setTimeout(() => this.proc.kill('SIGTERM'), 3000); timer.unref(); }
}
