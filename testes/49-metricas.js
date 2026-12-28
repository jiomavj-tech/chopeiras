const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:320,height:800}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|calendar\.google\.com|wa\.me|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  const id='referencia-ficticia-'+('a'.repeat(100));
  await pg.evaluate(id=>{
   __LOJA.clientes={c1:{nomeFantasia:'Empresa A'},c2:{nomeFantasia:'Empresa B'}};
   __LOJA.chopeiras={h1:{codigo:'007',clienteId:'c1',componentes:[{tipo:'Compressor',modelo:'SEM-SERIE'}]},
     h2:{codigo:'007',clienteId:'c1'},h3:{codigo:'007',clienteId:'c2'}};
   const q={itens:[{tipo:'servico',descricao:'Sintético',qtd:1,valorUnit:10}],total:10,totalPecas:0,totalServico:10,
     enviadoEm:'2026-12-01T10:00:00Z',validadeDias:1,prazoDias:1};
   const o={clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'LEGADO-'+('x'.repeat(120)),historico:[],servicos:[],agenda:{},status:'orcamento_enviado'};
   __LOJA.ordens={
    [id]:{...o,numero:'OS-DUP',orcamento:{...q,itens:[null],total:999,validadeDias:1}},
    valido:{...o,numero:'OS-VALIDO',orcamento:q},
    falta:{...o,numero:'',orcamento:null,historico:{antigo:true},servicos:{antigo:true},status:'aguardando_peca'},
    encerrado:{...o,numero:'OS-DUP',status:'entregue'},
    outra:{...o,numero:'OS-OUTRA',clienteId:'c2',chopeiraId:'h3',status:'legado'}
   };__salvarLoja();
  },id);
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.waitForFunction(()=>CARGA.temDados&&ORDENS.length===5);
  const painel=pg.locator('#tela');
  assert((await painel.innerText()).includes('3 em aberto'));
  assert((await painel.innerText()).includes('1 orçamento vencido'));
  assert((await painel.innerText()).includes('1 orçamento(s) a conferir'));
  assert((await painel.innerText()).includes('2 OS com número a conferir'));
  const largura=await pg.evaluate(()=>({largura:innerWidth,documento:document.documentElement.scrollWidth,estilo:[...document.styleSheets].map(s=>[s.href,s.cssRules?.length]),textos:(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),a=[];let n;while(n=w.nextNode()){const t=document.createRange();t.selectNodeContents(n);const r=t.getBoundingClientRect();if(r.width&&r.right>innerWidth+1){const e=n.parentElement,s=getComputedStyle(e);a.push([e.tagName,e.id,String(e.className),Math.round(r.right),s.overflowWrap,s.whiteSpace,n.textContent.slice(0,60)]);}}return a.slice(0,20);})(),fora:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+1;}).map(e=>[e.tagName,e.id,String(e.className).slice(0,70),Math.round(e.getBoundingClientRect().right),e.textContent.slice(0,60)]).slice(0,20)}));
  assert(largura.estilo.some(x=>x[0]?.includes('style.css')&&x[1]>0),'CSS aplicado no fixture');
  assert(largura.documento<=largura.largura,'largura 320px '+JSON.stringify(largura));
  await pg.selectOption('#filtroSemana','numeroAConferir');
  assert.equal(await pg.locator('#listaSemana .reg').count(),2);
  await pg.selectOption('#perfilCsv','conferencia');
  const csv=pg.waitForEvent('download');await pg.getByRole('button',{name:'Baixar lista CSV'}).click();
  const bytes=fs.readFileSync(await (await csv).path(),'utf8');
  assert(bytes.includes(id)&&bytes.includes('Número repetido')&&bytes.includes('Número ausente')&&!bytes.includes('OS-VALIDO'));
  await pg.selectOption('#filtroSemana','');
  await pg.fill('#buscaSemana','SEM-SERIE');
  assert.equal(await pg.locator('#listaSemana .reg').count(),3);
  assert.equal(await pg.evaluate(()=>document.activeElement.id),'buscaSemana');
  await pg.fill('#buscaSemana',id);
  assert.equal(await pg.locator('#listaSemana .reg').count(),1);
  const abrir=pg.locator('#listaSemana button').filter({hasText:'Abrir'});
  assert((await abrir.boundingBox()).height>=44);
  // Focus-visible é modalidade de teclado: percorra Tab de verdade em vez de focus() após clique.
  for(let n=0;n<15&&!(await abrir.evaluate(e=>e===document.activeElement));n++)await pg.keyboard.press('Tab');
  assert(await abrir.evaluate(e=>e===document.activeElement&&e.matches(':focus-visible')&&getComputedStyle(e).outlineStyle==='solid'));
  await pg.keyboard.press('Enter');
  assert.equal(await pg.evaluate(()=>editando.id),id);
  assert((await painel.innerText()).includes('Valores precisam de conferência'));
  assert(!(await painel.innerText()).includes('Este orçamento venceu'));
  assert(!(await painel.innerText()).includes('O orçamento ficou em'));
  const antes=await pg.evaluate(()=>JSON.stringify(__LOJA.ordens));
  await pg.evaluate(async()=>{editando=null;irPara('chamados');await abrirOrdem('falta');});
  assert((await painel.innerText()).includes('Histórico não estruturado'));
  assert((await painel.innerText()).includes('Histórico de serviços não estruturado'));
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.ordens)),antes);
  await pg.evaluate(()=>{editando=null;irPara('chopeiras');});
  assert.equal(await pg.locator('#listaChopeiras .reg').filter({hasText:'Etiqueta repetida nesta empresa'}).count(),2);
  await pg.fill('#buscaChopeiras','h1');assert.equal(await pg.locator('#listaChopeiras .reg').count(),1);
  await pg.setViewportSize({width:390,height:844});
  assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'largura 390px');
  await pg.evaluate(()=>{EU={...EU,admin:false,clienteId:'c2',uid:'cliente-ficticio'};editando=null;window.__filtroChamados='todos';window.__buscaChamados='';irPara('chamados');});
  assert.equal(await pg.locator('#listaChamados .reg').count(),1);
  assert(!(await painel.innerText()).includes(id));
  console.log('Métricas: proposta inválida, número duplicado/ausente, filtro e CSV, histórico incompleto, escopo, foco e larguras 320/390px.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
