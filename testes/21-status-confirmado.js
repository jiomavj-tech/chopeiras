const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)|wa\.me|calendar\.google\.com/,r=>r.abort());
  pg.on('dialog',d=>d.accept());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
    __LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia',whatsapp:'48999999999'}};
    __LOJA.chopeiras={h1:{codigo:'TESTE',clienteId:'c1'}};
    __LOJA.ordens={o1:{numero:'OS-TESTE',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'TESTE',status:'aberto',
      historico:[{status:'aberto',quando:'2026-01-01T12:00:00Z',quem:'Teste'}],agenda:{recolhaPrevista:'',entregaPrevista:''}}};
    __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  async function simularIntegracoes(){
    await pg.evaluate(()=>{
      window.__agendaMock=[];window.__whatsMock=[];
      agendaConfigurada=()=>true;agendaDisponivel=()=>true;
      porNaAgenda=async(id,c,os)=>{__agendaMock.push({id,c,os,status:__LOJA.ordens.o1.status});return id||'evento-ficticio';};
      tirarDaAgenda=async id=>{__agendaMock.push({remover:id});return true;};
      window.open=url=>{__whatsMock.push(url);};
    });
  }
  await simularIntegracoes();
  await pg.evaluate(async()=>{irPara('chamados');await abrirOrdem('o1');});
  await pg.selectOption('#os_status','recolha_agendada');await pg.fill('#os_recolha','2027-01-02');
  await pg.evaluate(()=>{window.__modoLote='aguardar';});
  await pg.locator('#btMover').click();await pg.waitForFunction(()=>typeof window.__liberarLote==='function');
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.status),'aberto');
  assert(await pg.locator('#btMover').isDisabled());
  await pg.evaluate(async()=>{avisarWhats('o1');await sincronizarAgendaConfirmada('o1');});
  assert.deepEqual(await pg.evaluate(()=>[__agendaMock.length,__whatsMock.length]),[0,0]);
  await pg.evaluate(()=>__liberarLote());await pg.waitForFunction(()=>__LOJA.ordens.o1.status==='recolha_agendada' && !lerEnvioFicha());
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Status confirmado'));
  assert.deepEqual(await pg.evaluate(()=>[__agendaMock.length,__whatsMock.length]),[0,0]);
  // Gesto separado depois de confirmação: integração usa status efetivamente gravado.
  await pg.locator('button:has-text("Usar sugestões de horário/duração")').click();
  await pg.locator('button:has-text("Sincronizar agenda Google")').click();
  await pg.waitForFunction(()=>__LOJA.ordens.o1.eventos?.recolha==='evento-ficticio');
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Agenda sincronizada'));
  const ag=await pg.evaluate(()=>__agendaMock[0]);assert.equal(ag.status,'recolha_agendada');assert.equal(ag.c.data,'2027-01-02');
  await pg.locator('button:has-text("Avisar no WhatsApp")').click();
  await pg.waitForSelector("#previaMensagem");assert.equal(await pg.evaluate(()=>__whatsMock.length),0);
  await pg.getByRole("button",{name:"Abrir WhatsApp",exact:true}).click();
  assert.equal(await pg.evaluate(()=>__whatsMock.length),1);
  // Rejeição atômica, sem histórico/integrações.
  await pg.selectOption('#os_status','recebido');await pg.evaluate(()=>{window.__modoLote='rejeitar';});
  await pg.locator('#btMover').click();await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('falha sintética'));
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.status),'recolha_agendada');
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.historico.length),2);
  assert.deepEqual(await pg.evaluate(()=>[__agendaMock.length,__whatsMock.length]),[1,1]);
  // Resposta perdida após commit, não reenviar nem notificar automaticamente.
  await pg.evaluate(()=>{window.__modoLote='resposta-perdida';});
  await pg.locator('#btMover').click();await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('resposta sintética perdida'));
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.status),'recebido');
  assert(await pg.evaluate(()=>!!lerEnvioFicha()));
  await pg.evaluate(async()=>{avisarWhats('o1');await sincronizarAgendaConfirmada('o1');});
  assert.deepEqual(await pg.evaluate(()=>[__agendaMock.length,__whatsMock.length]),[1,1]);
  await pg.locator('#btMover').click();assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.historico.length),3);
  await pg.reload();await pg.waitForSelector('#nav button');await simularIntegracoes();
  await pg.evaluate(()=>irPara('chamados'));
  await pg.locator('button:has-text("Conferir edição anterior")').click();
  await pg.waitForFunction(()=>lerEnvioFicha()===null);
  assert.deepEqual(await pg.evaluate(()=>[__agendaMock.length,__whatsMock.length]),[0,0]);
  await pg.evaluate(()=>abrirOrdem('o1'));
  // Offline preserva formulário; não declara status salvo.
  await pg.selectOption('#os_status','aguardando_peca');
  await pg.evaluate(()=>Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false}));
  await pg.locator('#btMover').click();assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.status),'recebido');
  assert.equal(await pg.locator('#os_status').inputValue(),'aguardando_peca');
  await pg.evaluate(()=>{Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true});__LOJA.ordens.o1.status='em_teste';__salvarLoja();});
  await pg.locator('#btMover').click();
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('mudou no servidor'));
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.status),'em_teste');
  assert.deepEqual(await pg.evaluate(()=>[__agendaMock.length,__whatsMock.length]),[0,0]);
  console.log('Status: atraso/rejeição/perda/recarga, offline, histórico e integração separada confirmados em mock; nenhuma ação externa.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
