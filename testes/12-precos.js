const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
  try{
    const pg=await b.newPage({viewport:{width:390,height:844}});
    await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
    await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
    await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
    await pg.evaluate(()=>{
      __LOJA.pecas={
        p1:{descricao:'Peça Á fictícia',codigo:'007',unidade:'un',precoVenda:12.34,observacoes:'Manter original'},
        p2:{descricao:'Peça sem preço',codigo:'008',unidade:'un',precoVenda:''},
        p3:{descricao:'Item repetido',codigo:'009',precoVenda:5},
        p4:{descricao:'item repetido',codigo:'010',precoVenda:6}
      };__salvarLoja();
    });
    await pg.reload();await pg.waitForSelector('#nav button');
    await pg.evaluate(()=>{irPara('chopeiras');importarEquipamentos();});
    async function conferir(pecas){
      await pg.locator('#imp_texto').fill(JSON.stringify({pecas}));
      await pg.locator('button:has-text("Conferir")').click();
      await pg.waitForFunction(()=>!!editando.dados.lido && !editando.dados.validando);
    }
    for(const [entrada,aviso] of [
      [{descricao:'Peça sem preço',precoVenda:0},'preço anterior inválido'],
      [{descricao:'Item repetido',precoVenda:7},'cadastro ambíguo'],
      [{descricao:'PECA A FICTÍCIA',precoVenda:7},'descrição semelhante'],
      [{descricao:'Peça Á fictícia',codigo:'7',precoVenda:7},'código divergente'],
      [{descricao:'Peça Á fictícia',precoVenda:0.001},'duas casas decimais']
    ]){
      await conferir([entrada]);assert((await pg.locator('#imp_resultado').innerText()).includes(aviso));
      assert.equal(await pg.locator('#btImportarEq').count(),0);
    }
    const entrada={descricao:'Peça Á fictícia',codigo:'007',precoVenda:0,observacoes:'Não substituir'};
    await conferir([entrada]);
    assert((await pg.locator('#imp_resultado').innerText()).includes('Anterior:'));
    assert((await pg.locator('#imp_resultado').innerText()).includes('12,34'));
    assert((await pg.locator('#imp_resultado').innerText()).includes('Novo:'));
    assert((await pg.locator('#imp_resultado').innerText()).includes('0,00'));
    assert.equal(await pg.evaluate(()=>__LOJA.pecas.p1.precoVenda),12.34);
    // Servidor mudou desde a prévia; zero gravações da lista antiga.
    await pg.evaluate(()=>{__LOJA.pecas.p1.precoVenda=23.45;__salvarLoja();});
    await pg.locator('#btImportarEq').click();
    await pg.waitForFunction(()=>document.querySelector('#imp_resultado').textContent.includes('bloqueada antes de qualquer gravação'));
    assert.equal(await pg.evaluate(()=>__LOJA.pecas.p1.precoVenda),23.45);
    await conferir([entrada]);assert((await pg.locator('#imp_resultado').innerText()).includes('23,45'));
    await pg.locator('#btImportarEq').click();
    await pg.waitForFunction(()=>__LOJA.pecas.p1.precoVenda===0);
    const salvo=await pg.evaluate(()=>__LOJA.pecas.p1);
    assert.deepEqual(salvo,{descricao:'Peça Á fictícia',codigo:'007',unidade:'un',precoVenda:0,precoDefinido:true,observacoes:'Manter original'});
    assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.pecas).length),4);
    console.log('Preços: duplicidade, semelhança, código, precisão, zero, prévia antiga/servidor e preservação aprovados.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
