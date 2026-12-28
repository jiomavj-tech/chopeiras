const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844},timezoneId:'Asia/Tokyo'});
  await pg.clock.setFixedTime(new Date('2027-01-01T01:30:00Z'));
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)|wa\.me/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
    __LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia'},c2:{nomeFantasia:'Outra empresa'}};
    __LOJA.chopeiras={h1:{codigo:'FIC-01',clienteId:'c1'},h2:{codigo:'FIC-02',clienteId:'c2'}};
    const o={clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'FIC-01',historico:[],fotos:[]};
    const f=(n,status,agenda={},extra={})=>({...o,numero:'OS-'+n,status,agenda,...extra});
    const orc={itens:[{tipo:'peca',descricao:'Fictício',qtd:1,valorUnit:12.34}],totalPecas:12.34,totalServico:0,total:12.34,validadeDias:15,prazoDias:1,enviadoEm:'2026-12-30T12:00:00Z'};
    __LOJA.ordens={
      hojeR:f('HOJE-R','recolha_agendada',{recolhaPrevista:'2026-12-31'}),
      hojeE:f('HOJE-E','concluido',{recolhaPrevista:'2026-12-01',entregaPrevista:'2026-12-31'}),
      amanha:f('AMANHA','aberto',{recolhaPrevista:'2027-01-01'}),
      dia7:f('DIA7','entrega_agendada',{entregaPrevista:'2027-01-07'}),
      alem:f('ALEM','aberto',{recolhaPrevista:'2027-01-08'}),
      atras:f('ATRAS','recolha_agendada',{recolhaPrevista:'2026-12-30'}),
      sem:f('SEM','concluido',{recolhaPrevista:'2026-12-30'}),
      invalida:f('INVALIDA','aberto',{recolhaPrevista:'2026-02-30'}),
      timestamp:f('TIMESTAMP','aberto',{recolhaPrevista:'2026-12-31T23:30:00Z'}),
      ok:f('ORC-OK','orcamento_enviado',{}, {orcamento:orc}),
      vencido:f('ORC-VENCIDO','orcamento_enviado',{}, {orcamento:{...orc,enviadoEm:'2026-10-31T12:00:00Z'}}),
      invalido:f('ORC-INVALIDO','orcamento_enviado',{}, {orcamento:{...orc,validadeDias:0}}),
      decisao:f('ORC-DECISAO','orcamento_enviado',{}, {orcamento:orc,decisaoCliente:{valor:'legado'}}),
      valor:f('ORC-VALOR','orcamento_enviado',{}, {orcamento:{...orc,total:99}}),
      desconhecido:f('LUZ','legado',{recolhaPrevista:'2026-12-31'}),
      fim:f('ENCERRADO','entregue',{entregaPrevista:'2026-12-31'}),
      fora:f('FORA','aberto',{recolhaPrevista:'2026-12-31'},{clienteId:'c2',chopeiraId:'h2',chopeiraCodigo:'FIC-02'})
    };__salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  const antes=await pg.evaluate(()=>JSON.stringify(__LOJA.ordens));
  await pg.click('button:has-text("Roteiro por dia")');
  assert.equal(await pg.locator('#listaSemana .reg').count(),16);
  assert((await pg.locator('#tela').innerText()).includes('1 esperando resposta'));
  assert((await pg.locator('#tela').innerText()).includes('3 orçamento(s) a conferir'));
  assert((await pg.locator('#tela').innerText()).includes('1 orçamento vencido'));
  const sec=(name)=>pg.locator('section').filter({has:pg.getByRole('heading',{name,exact:true})});
  assert((await sec('Hoje — 31/12/2026 (3)').innerText()).includes('OS-HOJE-R'));
  assert((await sec('Hoje — 31/12/2026 (3)').innerText()).includes('OS-HOJE-E'));
  assert((await sec('Hoje — 31/12/2026 (3)').innerText()).includes('Recolhas (2)'));
  assert((await sec('Hoje — 31/12/2026 (3)').innerText()).includes('Entregas (1)'));
  assert((await sec('Amanhã — 01/01/2027 (1)').innerText()).includes('OS-AMANHA'));
  assert((await sec('07/01/2027 (1)').innerText()).includes('OS-DIA7'));
  assert((await sec('Além dos próximos 7 dias (1)').innerText()).includes('OS-ALEM'));
  assert((await sec('Agenda atrasada (1)').innerText()).includes('OS-ATRAS'));
  assert((await sec('Sem data registrada (1)').innerText()).includes('OS-SEM'));
  assert((await sec('Data inválida a conferir (2)').innerText()).includes('OS-TIMESTAMP'));
  assert((await sec('Situação a conferir (1)').innerText()).includes('OS-LUZ'));
  assert(!(await pg.locator('#listaSemana').innerText()).includes('OS-ENCERRADO'));
  assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await pg.selectOption('#filtroSemana','proximos');assert.equal(await pg.locator('#listaSemana .reg').count(),2);
  await pg.selectOption('#filtroSemana','orcAConferir');assert.equal(await pg.locator('#listaSemana .reg').count(),3);
  await pg.selectOption('#filtroSemana','dataInvalida');
  await pg.selectOption('#perfilCsv','conferencia');
  const espera=pg.waitForEvent('download');await pg.getByRole('button',{name:'Baixar lista CSV'}).click();
  const dl=await espera,txt=fs.readFileSync(await dl.path(),'utf8');
  assert(dl.suggestedFilename().includes('Roteiro_2026-12-31'));
  assert(txt.includes('OS-INVALIDA')&&txt.includes('OS-TIMESTAMP')&&txt.includes('Data inválida a conferir')&&txt.includes('2026-02-30')&&!txt.includes('OS-HOJE'));
  await pg.selectOption('#filtroSemana','');await pg.fill('#buscaSemana','HOJE-E');
  assert.equal(await pg.locator('#listaSemana .reg').count(),1);
  await pg.click('button:has-text("Por etapa")');assert.equal(await pg.locator('#listaSemana .reg').count(),1);
  // Depois da meia-noite, vista só muda na próxima atualização explícita.
  await pg.clock.setFixedTime(new Date('2027-01-01T03:30:00Z'));
  await pg.fill('#buscaSemana','');
  await pg.click('button:has-text("Roteiro por dia")');
  assert((await sec('Hoje — 01/01/2027 (1)').innerText()).includes('OS-AMANHA'));
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.ordens)),antes);
  console.log('Roteiro SC: virada UTC/ano, hoje/amanhã/dia 7/8, atraso, sem data/inválida, recolha/entrega, oficina, orçamento, CSV e filtros; nenhum dado alterado.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
