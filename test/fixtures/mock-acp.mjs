import readline from 'node:readline';
const write = obj => process.stdout.write(JSON.stringify(obj)+'\n');
const rl=readline.createInterface({input:process.stdin});
rl.on('line', line => { const msg=JSON.parse(line); if (msg.method === 'initialize') write({jsonrpc:'2.0',id:msg.id,result:{protocolVersion:1}});
else if (msg.method === 'session/new') write({jsonrpc:'2.0',id:msg.id,result:{sessionId:'test-session'}});
else if (msg.method === 'session/prompt') { globalThis.promptId=msg.id; write({jsonrpc:'2.0',id:999,method:'session/request_permission',params:{toolCall:{title:'test'},options:[{kind:'allow_once',optionId:'once'}]}}); }
else if (msg.id===999) { write({jsonrpc:'2.0',method:'session/update',params:{sessionId:'test-session',update:{sessionUpdate:'agent_message_chunk',content:{type:'text',text:msg.result.outcome.outcome}}}}); write({jsonrpc:'2.0',id:globalThis.promptId,result:{stopReason:'end_turn'}}); }
else if (msg.method === 'session/close') write({jsonrpc:'2.0',id:msg.id,result:{}});
});
