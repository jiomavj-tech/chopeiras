const assert=require('node:assert/strict');
const fs=require('fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  const c={tipo:'Compressor',marca:'Marca fictícia',modelo:'M',serie:'SYN-001',spec:'1/3',obs:'original'};
  const sem={tipo:'Torneira',marca:'Marca fictícia',modelo:'T',serie:'',spec:'',obs:'registro'};
  await pg.evaluate(({c,sem})=>{__LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia'}};__LOJA.chopeiras={h1:{codigo:'FIC-01',clienteId:'c1',componentes:[c,sem],fichaOriginal:{itens:[c,sem]},trocas:[{natureza:'Preservar'}]}};__salvarLoja();},{c,sem});
  await pg.reload();await pg.waitForSelector('#nav button');await pg.evaluate(()=>{irPara('chopeiras');importarEquipamentos();});
  const base=await pg.evaluate(()=>JSON.stringify(__LOJA.chopeiras.h1));
  async function previa(components,pretty=false){
    await pg.fill('#imp_texto',JSON.stringify({equipamentos:[{codigo:'FIC-01',componentes:components}]},null,pretty?2:0));
    await pg.click('button:has-text("Conferir")');
    await pg.waitForFunction(()=>!!editando.dados.lido&&!editando.dados.validando);
  }
  for(const [lista,aviso] of [
   [[{...c,spec:'divergente'}],'Série já registrada'],
   [[{...sem,obs:'divergente'}],'sem série inequívoca'],
   [[c,c],'Série de componente repetida'],
   [[{...c,serie:123}],'série deve ser texto']
  ]){
    await previa(lista);assert((await pg.textContent('#imp_resultado')).includes(aviso));assert.equal(await pg.locator('#btImportarEq').count(),0);
    assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.chopeiras.h1)),base);
  }
  const nova={...c,serie:'SYN-002',obs:'novo registro'};
  await previa([c,sem,sem,nova]);
  assert((await pg.textContent('#imp_resultado')).includes('novo registro'));
  await pg.evaluate(()=>{__LOJA.chopeiras.h1.componentes[0].obs='concorrente';__salvarLoja();});
  await pg.click('#btImportarEq');await pg.waitForFunction(()=>document.querySelector('#imp_resultado').textContent.includes('bloqueada antes'));
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.componentes.length),2);
  await pg.evaluate(({c})=>{__LOJA.chopeiras.h1.componentes[0]=c;__salvarLoja();},{c});
  await pg.reload();await pg.waitForSelector('#nav button');await pg.evaluate(()=>{irPara('chopeiras');importarEquipamentos();});
  await previa([c,sem,sem,nova]);await pg.click('#btImportarEq');
  await pg.waitForFunction(()=>__LOJA.chopeiras.h1.componentes.length===4);
  const depois=await pg.evaluate(()=>JSON.stringify(__LOJA.chopeiras.h1));
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.trocas[0].natureza),'Preservar');
  await pg.reload();await pg.waitForSelector('#nav button');await pg.evaluate(()=>{irPara('chopeiras');importarEquipamentos();});
  await previa([c,sem,sem,nova],true);
  assert.equal(await pg.locator('#btImportarEq').count(),0);
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.chopeiras.h1)),depois);
  assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('Componentes importados: identidade, série, multiplicidade, conflito, concorrência, reimportação e histórico preservados.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
