import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createBrowser} from '../src/browser.mjs';
import {GuardedSession} from '../src/core.mjs';
test('real browser navigate, fill, click, and origin blocking', async()=>{
 const site=createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(`<title>Fixture</title><input id="name"><button id="go" onclick="document.getElementById('out').textContent=document.getElementById('name').value">Go</button><p id="out"></p>`)});
 await new Promise(r=>site.listen(0,'127.0.0.1',r));const origin=`http://127.0.0.1:${site.address().port}`;
 const adapter=await createBrowser(new Set([origin]),{headless:true,executablePath:'/usr/local/bin/chromium',args:['--no-sandbox']});
 try {const s=new GuardedSession({adapter,approve:async()=>true,origins:new Set([origin])});let o=await s.observe();await s.act({observationId:o.observationId,operation:'navigate',value:origin});o=await s.observe();assert.equal(o.title,'Fixture');await s.act({observationId:o.observationId,operation:'fill',selector:'#name',value:'hello'});o=await s.observe();await s.act({observationId:o.observationId,operation:'click',selector:'#go'});o=await s.observe();assert.match(o.text,/hello/);await assert.rejects(s.act({observationId:o.observationId,operation:'navigate',value:'https://example.com'}),/not allowed/);} finally {await adapter.close();site.close()}
});
