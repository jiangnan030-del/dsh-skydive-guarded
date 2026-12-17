import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
function equal(a,b) { const x=Buffer.from(a || ''), y=Buffer.from(b || ''); return x.length===y.length && timingSafeEqual(x,y); }
async function readBody(req) { let data=''; for await(const chunk of req) { data+=chunk; if(Buffer.byteLength(data)>8192) throw new Error('Request too large'); } return JSON.parse(data || '{}'); }
export function createGuardServer(session, token) {
  return createServer(async (req,res)=>{
    const send=(status,body)=>{if(!res.destroyed){res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(body));}};
    if(!equal(req.headers.authorization,`Bearer ${token}`)) return send(401,{error:'Unauthorized'});
    // Browser pages cannot directly read the token, and cross-origin requests are denied.
    if(req.headers.origin) return send(403,{error:'Browser-origin requests are forbidden'});
    try {
      if(req.method==='GET' && req.url==='/observe') return send(200,await session.observe());
      if(req.method==='POST' && req.url==='/act') {
        const body=await readBody(req); const c=new AbortController();
        res.on('close',()=>{if(!res.writableEnded)c.abort();});
        return send(200,await session.act(body,c.signal));
      }
      return send(404,{error:'Not found'});
    } catch(e) { return send(400,{error:e instanceof Error ? e.message : 'Request failed'}); }
  });
}
