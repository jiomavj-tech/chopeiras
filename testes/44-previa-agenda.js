const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844},timezoneId:'Asia/Tokyo'});
  let aceitar=false;pg.on('dialog',d=>aceitar?d.accept():d.dismiss());
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|calendar\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
    __LOJA.clientes={c1:{nomeFantasia:'Fictício'}};__LOJA.chopeiras={h1:{codigo:'FIC',clienteId:'c1'}};
    const o={numero:'OS-FIC',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'FIC',status:'concluido',historico:[],fotos:[]};
    __LOJA.ordens={
      o1:{...o,agenda:{recolhaPrevista:'2027-01-02',entregaPrevista:'2027-01-02'},entrega:{quando:'2027-01-02T10:00'}},
      o2:{...o,numero:'OS-SEM',agenda:{},eventos:{entrega:'evento-ficticio-remover'}},
      o3:{...o,numero:'OS-INVALIDA',agenda:{entregaPrevista:'2027-01-02T10:00:00Z'},eventos:{entrega:'evento-preservar'}},
      o4:{...o,numero:'OS-MANUAL',agenda:{entregaPrevista:'2026-12-31'}}
    };__salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
    window.__agendaMock=[];window.__links=[];window.__config=true;
    agendaConfigurada=()=>__config;agendaDisponivel=()=>__config;
    porNaAgenda=async(id,c,os,recriar)=>{__agendaMock.push({op:'por',id,c,os,recriar});return id||'evento-ficticio-'+c.chave;};
    tirarDaAgenda=async(id,os,chave)=>{__agendaMock.push({op:'tirar',id,os,chave});return true;};
    window.open=url=>__links.push(url);
  });
  async function abrir(id){await pg.evaluate(async id=>{editando=null;limparRascunhoTela();irPara('chamados');await abrirOrdem(id);},id);}
  await abrir('o1');
  assert.equal(await pg.locator('#agHora_recolha').inputValue(),'');
  assert.equal(await pg.locator('#agDur_recolha').inputValue(),'');
  assert.equal(await pg.locator('#agHora_entrega').inputValue(),'10:00');
  assert(await pg.locator('#agHora_entrega').getAttribute('readonly')!==null);
  await pg.click('button:has-text("Sincronizar agenda Google")');
  assert.equal(await pg.evaluate(()=>__agendaMock.length),0);
  await pg.click('button:has-text("Usar sugestões de horário/duração")');
  assert.equal(await pg.locator('#agHora_recolha').inputValue(),'09:00');
  await pg.click('button:has-text("Sincronizar agenda Google")');
  assert((await pg.locator('#toast').innerText()).includes('sobrepõem'));assert.equal(await pg.evaluate(()=>__agendaMock.length),0);
  await pg.fill('#agHora_recolha','07:30');await pg.fill('#agDur_recolha','60');
  await pg.click('button:has-text("Sincronizar agenda Google")');assert.equal(await pg.evaluate(()=>__agendaMock.length),0);
  aceitar=true;await pg.click('button:has-text("Sincronizar agenda Google")');
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Agenda sincronizada'));
  const m=await pg.evaluate(()=>__agendaMock);assert.equal(m.length,2);
  assert.equal(m[0].c.hora,'07:30');assert.equal(m[0].c.duracaoMin,60);assert.equal(m[1].c.hora,'10:00');assert.equal(m[1].c.duracaoMin,120);
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.agenda.recolhaPrevista),'2027-01-02');
  await abrir('o2');await pg.click('button:has-text("Sincronizar agenda Google")');assert.equal(await pg.evaluate(()=>__agendaMock.length),2);
  await pg.check('#agRemover_entrega');await pg.click('button:has-text("Sincronizar agenda Google")');
  await pg.waitForFunction(()=>__LOJA.ordens.o2.eventos.entrega===undefined);
  assert.equal(await pg.evaluate(()=>__agendaMock.at(-1).op),'tirar');
  await abrir('o3');assert((await pg.locator('#tela').innerText()).includes('Agenda bloqueada'));
  assert.equal(await pg.locator('button:has-text("Sincronizar agenda Google")').count(),0);
  await pg.evaluate(()=>sincronizarAgendaConfirmada('o3'));assert.equal(await pg.evaluate(()=>__agendaMock.length),3);
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o3.eventos.entrega),'evento-preservar');
  await pg.evaluate(()=>__config=false);await abrir('o4');
  await pg.click('button:has-text("Abrir no Google Agenda")');assert.equal(await pg.evaluate(()=>__links.length),0);
  await pg.fill('#agHora_entrega','23:45');await pg.fill('#agDur_entrega','30');
  aceitar=false;await pg.click('button:has-text("Abrir no Google Agenda")');assert.equal(await pg.evaluate(()=>__links.length),0);
  aceitar=true;await pg.click('button:has-text("Abrir no Google Agenda")');
  const url=new URL(await pg.evaluate(()=>__links[0]));assert.equal(url.searchParams.get('dates'),'20261231T234500/20270101T001500');assert.equal(url.searchParams.get('ctz'),'America/Sao_Paulo');
  assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('Prévia: horário/duração explícitos, registrado distinto, sobreposição bloqueada, cancelar, remoção escolhida, timestamp inválido preserva evento, SC/virada anual, somente mock.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
