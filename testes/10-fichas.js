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
      __LOJA.clientes={c1:{nomeFantasia:'Empresa A'},c2:{nomeFantasia:'Empresa B'}};
      __LOJA.usuarios={u2:{nome:'Pessoa A',email:'teste@example.test',papel:'cliente',ativo:true,clienteId:'c1'}};
      __LOJA.chopeiras={
        h1:{codigo:'000',clienteId:'c1',marca:'Marca',modelo:'Modelo',compressorModelo:'C1',compressorGas:'G1',componentes:[{tipo:'Compressor'}],fotoId:'ref'},
        h2:{codigo:'A-PROV',clienteId:'c1',provisorio:true,compressorModelo:'Não sei',componentes:[{tipo:'Compressor',modelo:'OUTRO',serie:'SER-A'}]},
        h3:{codigo:'B-PRIV',clienteId:'c2',compressorGas:'Não informado'}
      };
      __salvarLoja();
    });
    await pg.reload();await pg.waitForSelector('#nav button');
    await pg.evaluate(()=>irPara('chopeiras'));
    const lista=pg.locator('#listaChopeiras');
    assert.equal(await lista.locator('.reg').count(),3);
    await pg.locator('#filtroFichas').selectOption('pendentes');
    assert.equal(await lista.locator('.reg').count(),2);
    assert(!((await lista.innerText()).includes('000')));
    await pg.locator('#filtroFichas').selectOption('provisoria');
    assert.equal(await lista.locator('.reg').count(),1);
    assert((await lista.innerText()).includes('A-PROV'));
    await pg.locator('#filtroFichas').selectOption('desconhecido');
    assert.equal(await lista.locator('.reg').count(),2);
    await pg.locator('#buscaChopeiras').fill('SER-A');
    assert.equal(await lista.locator('.reg').count(),1);
    assert((await lista.innerText()).includes('Modelo no resumo do compressor a confirmar'));
    assert((await lista.innerText()).includes('Gás no resumo do compressor não informado'));
    assert.equal(await pg.locator('#buscaChopeiras').evaluate(e=>e===document.activeElement),true);
    assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h2.compressorModelo),'Não sei');
    assert.equal(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await pg.evaluate(()=>__trocarUsuario({uid:'u2',email:'teste@example.test',displayName:'Pessoa A',photoURL:''}));
    await pg.reload();await pg.waitForSelector('#nav button');
    await pg.evaluate(()=>irPara('chopeiras'));
    assert.equal(await pg.locator('#filtroFichas').count(),0);
    assert.equal(await lista.locator('.reg').count(),2);
    assert(!((await lista.innerText()).includes('B-PRIV')));
    assert.equal(await pg.locator('#buscaChopeiras').inputValue(),'');
    console.log('Fichas: filtros combinados, informação desconhecida/ausente, preservação, escopo e mobile aprovados.');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
