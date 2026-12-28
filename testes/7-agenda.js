/* API Calendar 100% simulada: nenhum token, nenhuma solicitação externa. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const raiz=__dirname+'/..';
let chamadas=[],avisos=[],escritas=[],responder=()=>{throw Error('mock ausente')};
const ctx=vm.createContext({console,Date,Intl,TextEncoder,Uint8Array,crypto:webcrypto,EU:{admin:true},
  fetch:async(url,opts)=>{
    const req={path:url.split('/events')[1],metodo:opts.method,corpo:opts.body?JSON.parse(opts.body):null,etag:opts.headers['If-Match']};
    chamadas.push(req);const r=await responder(req);
    return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>r.data};
  },nomeCliente:()=> 'Cliente Fictício',toast:t=>avisos.push(t),db:{collection:()=>({doc:id=>({update:async v=>escritas.push({id,v:JSON.parse(JSON.stringify(v))})})})}
});
vm.runInContext(fs.readFileSync(raiz+'/nucleo.js','utf8')+'\n'+fs.readFileSync(raiz+'/integracoes.js','utf8')+'\n tokenAgenda=async()=> "token-ficticio"; agendaDisponivel=()=>true;',ctx);
const executar=expr=>vm.runInContext(expr,ctx);
const dados={chave:'entrega',data:'2026-12-31',hora:'23:15',duracaoMin:120,titulo:'Entrega teste'};
const ordem={id:'OS-ficticia',status:'concluido',agenda:{entregaPrevista:'2026-12-31'},numero:'OS-TESTE'};
const p=(id,recriar=false)=>{ctx.dados=dados;ctx.id=id;ctx.recriar=recriar;return executar('porNaAgenda(id,dados,"OS-ficticia",recriar)');};
function limpar(){chamadas=[];avisos=[];escritas=[];}
(async()=>{
  const marca=await executar('idAgendaOrdem("OS-ficticia","entrega")');
  const evento=(id,status='confirmed')=>({id,status,etag:'"etag-fixture"',extendedProperties:{private:{gibaChopeiras:marca}}});
  ctx.autorizacao=(itens=[{chave:'entrega',data:'2026-12-31',hora:'23:15',duracaoMin:120}],remover=[],recriar=[])=>({autorizado:true,plano:{itens,remover,recriar},persistir:async eventos=>escritas.push({id:"OS-ficticia",v:{eventos:JSON.parse(JSON.stringify(eventos))}})});
  for(const status of [401,403,429,500]){
    limpar();responder=()=>({status});assert.equal(await p('legado'),null);assert.deepEqual(chamadas.map(c=>c.metodo),['GET']);
  }
  limpar();responder=()=>{throw Error('sem rede')};assert.equal(await p('legado'),null);assert.deepEqual(chamadas.map(c=>c.metodo),['GET']);
  limpar();responder=()=>({status:200,data:{id:'legado',status:'confirmed'}});
  assert.equal(await p('legado'),null);assert.deepEqual(chamadas.map(c=>c.metodo),['GET'],'sem marca não modifica');
  limpar();responder=c=>c.metodo==='GET'?{status:200,data:evento('legado')}:{status:412};
  assert.equal(await p('legado'),null);assert.deepEqual(chamadas.map(c=>c.metodo),['GET','PATCH']);assert.equal(chamadas[1].etag,'"etag-fixture"');
  limpar();responder=c=>c.metodo==='GET'?{status:404}:{status:200,data:{id:c.corpo.id}};
  assert.equal(await p('legado'),null);assert.deepEqual(chamadas.map(c=>c.metodo),['GET'],'sem autorização de recriar');
  limpar();const criado=await p('legado',true);
  assert.match(criado,/^[0-9a-v]{5,1024}$/);assert.deepEqual(chamadas.map(c=>c.metodo),['GET','POST']);
  assert.equal(chamadas[1].corpo.end.dateTime,'2027-01-01T01:15:00');
  assert.notEqual(await executar('idAgendaOrdem("OS-ficticia","recolha")'),criado);
  limpar();let remoto;
  responder=c=>{
    if(c.metodo==='POST'&&!remoto){remoto={...c.corpo,status:'confirmed'};throw Error('resposta perdida');}
    if(c.metodo==='POST')return {status:409};
    if(c.metodo==='GET')return {status:200,data:remoto};
    if(c.metodo==='PATCH')return {status:200,data:{id:remoto.id}};
  };
  assert.equal(await p(null),null);assert.equal(await p(null),remoto.id);
  assert.deepEqual(chamadas.map(c=>c.metodo),['POST','POST','GET','PATCH']);
  assert.equal(chamadas[0].corpo.id,chamadas[1].corpo.id);
  limpar();responder=c=>c.metodo==='POST'?{status:409}:{status:200,data:{id:criado,status:'confirmed'}};
  assert.equal(await p(null),null);assert.deepEqual(chamadas.map(c=>c.metodo),['POST','GET']);
  limpar();responder=c=>{
    if(c.metodo==='GET')return {status:200,data:evento(criado,'cancelled')};
    if(c.corpo.id===criado)return {status:409};return {status:200,data:{id:c.corpo.id}};
  };
  assert.equal(await p(null),null);const reaberto=await p(null,true);
  assert.equal(reaberto,await executar('idAgendaOrdem("OS-ficticia","entrega",1)'));
  limpar();ctx.o={...ordem};assert.equal((await executar('sincronizarAgenda(o)')).ok,false);
  assert.equal((await executar('sincronizarAgenda(o,{autorizado:true})')).ok,false);assert.equal(chamadas.length,0);
  limpar();ctx.o={...ordem,agenda:{entregaPrevista:'2026-02-30'},eventos:{entrega:'legado'}};
  await executar('sincronizarAgenda(o,autorizacao([],["entrega"]))');assert.equal(chamadas.length,0);assert.equal(ctx.o.eventos.entrega,'legado');
  limpar();ctx.o={...ordem,agenda:{},eventos:{entrega:'legado'}};
  responder=()=>({status:503});await executar('sincronizarAgenda(o,autorizacao([],["entrega"]))');
  assert.equal(ctx.o.eventos.entrega,'legado');assert.equal(escritas.length,0);assert(avisos.length>0);
  limpar();responder=()=>({status:200,data:{id:'legado',status:'confirmed'}});
  await executar('sincronizarAgenda(o,autorizacao([],["entrega"]))');assert.deepEqual(chamadas.map(c=>c.metodo),['GET']);assert.equal(ctx.o.eventos.entrega,'legado');
  limpar();responder=()=>({status:410});
  await executar('sincronizarAgenda(o,autorizacao([],[]))');assert.equal(chamadas.length,0);assert.equal(ctx.o.eventos.entrega,'legado');
  await executar('sincronizarAgenda(o,autorizacao([],["entrega"]))');assert.equal(ctx.o.eventos.entrega,undefined);assert.equal(escritas.length,1);
  limpar();ctx.o={...ordem,eventos:{}};
  responder=async c=>{
    if(c.metodo==='POST'){await new Promise(r=>setTimeout(r,20));return {status:200,data:{id:c.corpo.id}};}
    const id=decodeURIComponent(c.path.slice(1));
    if(c.metodo==='GET')return {status:200,data:evento(id)};
    if(c.metodo==='PATCH')return {status:200,data:{id}};
  };
  await executar('Promise.all([sincronizarAgenda(o,autorizacao()),sincronizarAgenda(o,autorizacao())])');
  assert.deepEqual(chamadas.map(c=>c.metodo),['POST','GET','PATCH']);assert.equal(ctx.o.eventos.entrega,criado);
  console.log('Agenda simulada: hora/duração explícitas, GET vínculo/ETag, falha, ID estável, recuperação POST, colisão, remoção selecionada e fila.');
})().catch(e=>{console.error(e);process.exit(1);});
