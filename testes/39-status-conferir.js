const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  let aceitar=false;pg.on('dialog',d=>aceitar?d.accept():d.dismiss());
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)|wa\.me/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
    __LOJA.clientes={c1:{nomeFantasia:'EMPRESA-FIC-A'},c2:{nomeFantasia:'EMPRESA-FIC-B'}};
    __LOJA.chopeiras={h1:{codigo:'FIC-A',clienteId:'c1'},h2:{codigo:'FIC-B',clienteId:'c2'}};
    const o={clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'FIC-A',historico:[],fotos:[],agenda:{recolhaPrevista:'2026-01-01'}};
    __LOJA.ordens={
      a:{...o,numero:'OS-ABERTA',status:'aberto'},
      e:{...o,numero:'OS-ENTREGUE',status:'entregue'},
      c:{...o,numero:'OS-CANCELADA',status:'cancelado'},
      u:{...o,numero:'OS-LEGADO',status:'=STATUS-LEGADO'},
      m:{...o,numero:'OS-AUSENTE'},
      n:{...o,numero:'OS-NULO',status:null},
      f:{...o,numero:'OS-FORA',clienteId:'c2',chopeiraId:'h2',chopeiraCodigo:'FIC-B',status:'outro'}
    };__salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  const antes=await pg.evaluate(()=>JSON.stringify(__LOJA.ordens));
  const lista=()=>pg.locator('#listaChamados').innerText();
  await pg.evaluate(()=>irPara('chamados'));
  assert((await pg.locator('#tela').innerText()).includes('Ver abertos (1)'));
  assert((await pg.locator('#tela').innerText()).includes('Ver encerrados (2)'));
  assert((await pg.locator('#tela').innerText()).includes('Situação a conferir (4)'));
  await pg.click('button:has-text("Ver encerrados")');
  assert((await lista()).includes('OS-ENTREGUE')&&(await lista()).includes('OS-CANCELADA')&&!(await lista()).includes('OS-LEGADO'));
  await pg.click('button:has-text("Situação a conferir")');
  assert((await lista()).includes('OS-LEGADO')&&(await lista()).includes('OS-AUSENTE')&&(await lista()).includes('OS-NULO')&&!(await lista()).includes('OS-ABERTA'));
  await pg.fill('#buscaChamados','STATUS-LEGADO');assert.equal(await pg.locator('#listaChamados .reg').count(),1);
  await pg.locator('#listaChamados button:has-text("Abrir")').click();
  assert.equal(await pg.locator('#os_status').inputValue(),'');
  await pg.click('#btMover');assert((await pg.locator('#toast').innerText()).includes('status válido'));
  await pg.selectOption('#os_status','aberto');await pg.click('#btMover'); // explicit confirmation cancelled
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.u.status),'=STATUS-LEGADO');
  assert.equal(await pg.locator('button:has-text("Avisar no WhatsApp")').count(),0);
  await pg.evaluate(()=>{editando=null;limparRascunhoTela();irPara('semana');limparFiltrosSemana();telaSemana();});
  assert.equal(await pg.locator('#listaSemana .reg').count(),5);
  assert((await pg.locator('#tela').innerText()).includes('4 com situação a conferir'));
  await pg.selectOption('#filtroSemana','atrasados');assert.equal(await pg.locator('#listaSemana .reg').count(),1);
  await pg.selectOption('#filtroSemana','conferir');assert.equal(await pg.locator('#listaSemana .reg').count(),4);
  await pg.selectOption('#perfilCsv','conferencia');
  const espera=pg.waitForEvent('download');await pg.getByRole('button',{name:'Baixar lista CSV'}).click();
  const csv=fs.readFileSync(await (await espera).path(),'utf8');
  assert(csv.includes('OS-LEGADO')&&csv.includes('OS-AUSENTE')&&csv.includes('Situação a conferir')&&csv.includes('Status original'));
  assert(csv.includes("'=STATUS-LEGADO")&&!csv.includes('OS-ABERTA')&&!csv.includes('OS-ENTREGUE'));
  const rel=await pg.evaluate(()=>dadosRelatorioHistorico(CHOPEIRAS.find(x=>x.id==='h1'),ORDENS,'Fictício','servidor'));
  assert(rel.visitas.some(x=>x.numeroOS==='OS-AUSENTE'&&x.situacao.includes('Não informado')));
  assert(rel.visitas.some(x=>x.numeroOS==='OS-LEGADO'&&x.situacao.includes('=STATUS-LEGADO')));
  assert(!rel.visitas.some(x=>x.numeroOS==='OS-FORA'));
  await pg.evaluate(()=>{EU={...EU,admin:false,clienteId:'c1',uid:'cliente-fic'};editando=null;window.__filtroChamados='conferir';window.__buscaChamados='';telaChamados();});
  assert((await pg.locator('#tela').innerText()).includes('Situação a conferir (3)'));
  assert.equal(await pg.locator('#listaChamados .reg').count(),3);
  assert(!(await lista()).includes('OS-FORA'));
  await pg.evaluate(()=>{telaSemana();});
  assert(!(await pg.locator('#tela').innerText()).includes('OS-FORA'));
  assert.equal(await pg.locator('button:has-text("Baixar lista CSV")').count(),0);
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.ordens)),antes);
  // Somente uma escolha explícita e confirmada em fixture pode mudar a situação.
  await pg.evaluate(async()=>{EU={...EU,admin:true,uid:'admin-fic',clienteId:null};editando=null;await abrirOrdem('m');});
  aceitar=true;await pg.selectOption('#os_status','recebido');await pg.click('#btMover');
  await pg.waitForFunction(()=>__LOJA.ordens.m.status==='recebido');
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.m.historico.at(-1).statusAnteriorAusente),true);
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.u.status),'=STATUS-LEGADO');
  console.log('Status a conferir: ausente, nulo e legado, abertos/encerrados exatos, conta, CSV neutralizado, relatório, mudança cancelada sem mutação.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
