const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  pg.on('dialog',d=>d.dismiss());
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)|wa\.me/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
    __LOJA.clientes={c1:{nomeFantasia:'Fictício'}};__LOJA.chopeiras={h1:{codigo:'FIC',clienteId:'c1'}};
    const dia=n=>new Date(Date.now()+n*86400000).toISOString();
    const o={clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'FIC',status:'orcamento_enviado',historico:[],agenda:{},fotos:[],
      orcamento:{itens:[{tipo:'peca',descricao:'PECA-FIC',qtd:1,valorUnit:12.34}],totalPecas:12.34,totalServico:0,total:12.34,validadeDias:15,prazoDias:2,enviadoEm:dia(-1)}};
    const f=(id,mud={})=>({...o,numero:'OS-'+id,...mud});
    __LOJA.ordens={
      ok:f('OK'),zero:f('ZERO',{orcamento:{...o.orcamento,validadeDias:0}}),ausente:f('AUSENTE',{orcamento:{...o.orcamento,validadeDias:null}}),
      futuro:f('FUTURO',{orcamento:{...o.orcamento,enviadoEm:dia(1)}}),gigante:f('GIGANTE',{orcamento:{...o.orcamento,validadeDias:Number.MAX_SAFE_INTEGER}}),
      invalida:f('INVALIDA',{orcamento:{...o.orcamento,enviadoEm:'2026-02-30T12:00:00Z'}}),
      vencido:f('VENCIDO',{orcamento:{...o.orcamento,enviadoEm:dia(-30)}}),
      desconhecido:f('DESCONHECIDO',{status:'legado'}),encerrado:f('ENCERRADO',{status:'entregue'}),
      concluido:f('CONCLUIDO',{status:'concluido',orcamento:{...o.orcamento,enviadoEm:dia(-30)}}),
      aprovado:f('APROVADO',{status:'orcamento_aprovado'}),decisao:f('DECISAO',{decisaoCliente:{valor:'legado'}}),
      historico:f('HISTORICO',{historico:[{status:'orcamento_aprovado',quando:dia(-1)}]})};
    __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  const antes=await pg.evaluate(()=>JSON.stringify(__LOJA.ordens));
  await pg.evaluate(()=>irPara('chamados'));
  async function abrir(id){await pg.evaluate(async id=>{editando=null;limparRascunhoTela();await abrirOrdem(id);},id);}
  for(const id of ['desconhecido','encerrado','concluido','aprovado','decisao','historico']){
    await abrir(id);assert.equal(await pg.locator('button:has-text("Editar orçamento")').count(),0,id);
    await pg.evaluate(()=>montarOrcamento());assert.notEqual(await pg.evaluate(()=>editando.modo),'orcamento',id);
  }
  await abrir('concluido');assert(!(await pg.locator('#tela').innerText()).includes('Este orçamento venceu'));
  await abrir('aprovado');assert((await pg.locator('#tela').innerText()).includes('decisão do cliente não registrada'));
  await abrir('ok');await pg.click('button:has-text("Editar orçamento")');await pg.fill('#orc_validade','9007199254740991');
  await pg.click('#btEnviarOrc');assert((await pg.locator('#toast').innerText()).includes('datas representáveis'));
  await pg.evaluate(()=>{editando=null;limparRascunhoTela();EU={...EU,admin:false,clienteId:'c1',uid:'cliente-fic'};});
  for(const id of ['zero','ausente','futuro','gigante','invalida']){
    await abrir(id);
    assert((await pg.locator('#tela').innerText()).includes('Validade do orçamento não confirmada'),id);
    assert.equal(await pg.locator('button:has-text("Aprovar o serviço")').count(),0,id);
    await pg.evaluate(()=>responderOrcamento('aprovado'));
  }
  await abrir('vencido');assert((await pg.locator('#tela').innerText()).includes('Este orçamento venceu'));
  assert.equal(await pg.locator('button:has-text("Aprovar o serviço")').count(),0);
  await abrir('decisao');assert((await pg.locator('#tela').innerText()).includes('Registro de decisão não reconhecido'));
  await abrir('historico');assert.equal(await pg.locator('button:has-text("Aprovar o serviço")').count(),0);
  await abrir('ok');assert.equal(await pg.locator('button:has-text("Aprovar o serviço")').count(),1);
  await pg.click('button:has-text("Não aprovar")'); // cancelar prompt não confirma recusa
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.ok.decisaoCliente),undefined);
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.ordens)),antes);
  console.log('Orçamento: estado não permite reabertura implícita; validade ausente/zero/futura/inválida/gigante, expirada, histórico e decisão desconhecida sem resposta; cancelar recusa preserva fixture.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
