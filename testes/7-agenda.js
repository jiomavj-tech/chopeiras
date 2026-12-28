/* API Calendar 100% simulada: nenhum token, nenhuma solicitação externa. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const raiz=__dirname+'/..';
let chamadas=[], avisos=[], escritas=[], responder=()=>{throw Error('mock ausente')};
const ctx=vm.createContext({
  console,Date,TextEncoder,Uint8Array,crypto:webcrypto,EU:{admin:true},
  fetch:async(url,opts)=>{
    const req={path:url.split('/events')[1],metodo:opts.method,corpo:opts.body?JSON.parse(opts.body):null};
    chamadas.push(req);
    const r=await responder(req);
    return {ok:r.status>=200&&r.status<300,status:r.status,json:async()=>r.data};
  },
  nomeCliente:()=> 'Cliente Fictício',
  toast:t=>avisos.push(t),
  db:{collection:()=>({doc:id=>({update:async v=>escritas.push({id,v:JSON.parse(JSON.stringify(v))})})})}
});
vm.runInContext(fs.readFileSync(raiz+'/nucleo.js','utf8')+'\n'+fs.readFileSync(raiz+'/integracoes.js','utf8')+'\n tokenAgenda=async()=> "token-ficticio"; agendaDisponivel=()=>true;',ctx);
const executar=expr=>vm.runInContext(expr,ctx);
ctx.autorizacao=()=>({autorizado:true,persistir:async eventos=>escritas.push({id:"OS-ficticia",v:{eventos:JSON.parse(JSON.stringify(eventos))}})});
const dados={chave:'entrega',data:'2026-12-31',hora:'23:15',titulo:'Entrega teste'};
const ordem={id:'OS-ficticia',agenda:{entregaPrevista:'2026-12-31'},numero:'OS-TESTE'};
const p=(id)=>{ctx.dados=dados;ctx.id=id;return executar('porNaAgenda(id,dados,"OS-ficticia")');};
function limpar(){chamadas=[];avisos=[];escritas=[];}
(async()=>{
  for(const status of [401,403,429,500]){
    limpar();responder=()=>({status});
    assert.equal(await p('legado'),null);
    assert.deepEqual(chamadas.map(c=>c.metodo),['PATCH'],'PATCH '+status+' não cria duplicata');
  }
  limpar();responder=()=>{throw Error('sem rede')};
  assert.equal(await p('legado'),null);
  assert.deepEqual(chamadas.map(c=>c.metodo),['PATCH']);
  limpar();responder=c=>c.metodo==='PATCH'?{status:404}:{status:200,data:{id:c.corpo.id}};
  const criado=await p('legado');
  assert.match(criado,/^[0-9a-v]{5,1024}$/);
  assert.deepEqual(chamadas.map(c=>c.metodo),['PATCH','POST']);
  assert.equal(chamadas[1].corpo.end.dateTime,'2027-01-01T01:15:00');
  assert.notEqual(await executar('idAgendaOrdem("OS-ficticia","recolha")'),criado);
  // POST grava mas resposta se perde: retry recupera a mesma criação.
  limpar();let remoto;
  responder=c=>{
    if(c.metodo==='POST' && !remoto){remoto={...c.corpo,status:'confirmed'};throw Error('resposta perdida');}
    if(c.metodo==='POST') return {status:409};
    if(c.metodo==='GET') return {status:200,data:remoto};
    if(c.metodo==='PATCH') return {status:200,data:{id:remoto.id}};
    throw Error('método inesperado');
  };
  assert.equal(await p(null),null);
  assert.equal(await p(null),remoto.id);
  assert.deepEqual(chamadas.map(c=>c.metodo),['POST','POST','GET','PATCH']);
  assert.equal(chamadas[0].corpo.id,chamadas[1].corpo.id);
  // Colisão sem marca privada: nunca modifica outro evento.
  limpar();responder=c=>c.metodo==='POST'?{status:409}:{status:200,data:{id:criado,status:'confirmed'}};
  assert.equal(await p(null),null);
  assert.deepEqual(chamadas.map(c=>c.metodo),['POST','GET']);
  // Geração cancelada confirmada: reagendamento usa nova geração estável.
  limpar();responder=c=>{
    if(c.metodo==='GET') return {status:200,data:{id:criado,status:'cancelled'}};
    if(c.corpo.id===criado) return {status:409};
    return {status:200,data:{id:c.corpo.id}};
  };
  const reaberto=await p(null);
  assert.notEqual(reaberto,criado);
  assert.equal(reaberto,await executar('idAgendaOrdem("OS-ficticia","entrega",1)'));
  // Sem gesto explícito, nenhum acesso externo.
  limpar();ctx.o={...ordem};
  assert.equal((await executar('sincronizarAgenda(o)')).ok,false);assert.equal(chamadas.length,0);
  // Delete falha: ID segue intacto.
  limpar();ctx.o={...ordem,agenda:{},eventos:{entrega:'legado'}};
  responder=()=>({status:503});
  await executar('sincronizarAgenda(o,autorizacao())');
  assert.equal(ctx.o.eventos.entrega,'legado');
  assert.equal(escritas.length,0);
  assert(avisos.length>0);
  // Delete confirmado já ausente: remove só então.
  limpar();responder=()=>({status:410});
  await executar('sincronizarAgenda(o,autorizacao())');
  assert.equal(ctx.o.eventos.entrega,undefined);
  assert.equal(escritas.length,1);
  // Duas sincronizações simultâneas da OS, a segunda remarca sem novo POST.
  limpar();ctx.o={...ordem,eventos:{}};
  responder=async c=>{
    if(c.metodo==='POST'){await new Promise(r=>setTimeout(r,20));return {status:200,data:{id:c.corpo.id}};}
    if(c.metodo==='PATCH') return {status:200,data:{id:decodeURIComponent(c.path.slice(1))}};
    throw Error('método inesperado');
  };
  await executar('Promise.all([sincronizarAgenda(o,autorizacao()),sincronizarAgenda(o,autorizacao())])');
  assert.deepEqual(chamadas.map(c=>c.metodo),['POST','PATCH']);
  assert.equal(ctx.o.eventos.entrega,criado);
  console.log('Agenda simulada: PATCH/DELETE, falha de rede, ID estável, recuperação POST, colisão, reagendamento e fila aprovados.');
})().catch(e=>{console.error(e);process.exit(1);});
