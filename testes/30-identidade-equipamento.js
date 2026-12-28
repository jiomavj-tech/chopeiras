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
  await pg.evaluate(()=>{
   __LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia'},c2:{nomeFantasia:'Outra Empresa'}};
   __LOJA.chopeiras={legado:{codigo:'ANTIGA',clienteId:'c1',componentes:[{tipo:'Compressor',serie:'SYN-SERIE'}]}};
   __LOJA.usuarios.u2={nome:'Cliente',email:'fixture@example.invalid',ativo:true,clienteId:'c1',papel:'cliente'};
   __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  const ids=await pg.evaluate(async()=>Promise.all([idEquipamentoNovo('c1',' 0007 '),idEquipamentoNovo('c1','0007'),idEquipamentoNovo('c2','0007'),idEquipamentoNovo('c1','7')]));
  assert.equal(ids[0],ids[1]);assert.notEqual(ids[0],ids[2]);assert.notEqual(ids[0],ids[3]);
  await pg.evaluate(()=>{irPara('chopeiras');novaChopeira();});
  await pg.selectOption('#c_cliente','c1');await pg.fill('#c_codigo','SYN-SERIE');await pg.click('#btSalvarCho');
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('série de componente'));
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.chopeiras).length),1);
  await pg.fill('#c_codigo','0007');
  await pg.evaluate(async()=>{
    const id=await idEquipamentoNovo('c1','0007');
    __antesTransacao=()=>{__LOJA.chopeiras[id]={codigo:'0007',clienteId:'c1',marca:'Concorrente',fotoId:'intacta'};__salvarLoja();};
  });
  await pg.click('#btSalvarCho');await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('já ocupado'));
  assert.equal(await pg.evaluate(id=>__LOJA.chopeiras[id].marca,ids[0]),'Concorrente');
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.chopeiras).length),2);
  // Importação administrativa usa o mesmo gerador, sem alterar o legado.
  await pg.reload();await pg.waitForSelector('#nav button');await pg.evaluate(()=>{irPara('chopeiras');importarEquipamentos();});
  await pg.selectOption('#imp_cliente','c1');await pg.fill('#imp_texto',JSON.stringify({equipamentos:[{codigo:'IMP-01',marca:'Fixture'}]}));
  await pg.click('button:has-text("Conferir")');await pg.waitForFunction(()=>!!editando.dados.lido&&!editando.dados.validando);
  await pg.click('#btImportarEq');await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('confirmados'));
  assert(await pg.evaluate(async()=>!!__LOJA.chopeiras[await idEquipamentoNovo('c1','IMP-01')]&&!!__LOJA.chopeiras.legado));
  // Outra sessão criou a provisória depois da consulta do cliente.
  await pg.evaluate(()=>__trocarUsuario({uid:'u2',email:'fixture@example.invalid',displayName:'Cliente'}));
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>novoChamado());await pg.fill('#ch_busca','PROV-01');await pg.fill('#ch_problema','Problema fictício');
  await pg.evaluate(async()=>{
   const id=await idEquipamentoNovo('c1','PROV-01');
   window.__bloquearUpdateCliente=true;
   __antesLote=()=>{__LOJA.chopeiras[id]={codigo:'PROV-01',clienteId:'c1',marca:'Concorrente cliente',provisorio:true};__salvarLoja();};
  });
  await pg.click('#btEnviar');await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('criação concorrente sintética recusada'));
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.ordens||{}).length),0);
  assert.equal(await pg.locator('#ch_problema').inputValue(),'Problema fictício');
  assert(await pg.evaluate(async()=>__LOJA.chopeiras[await idEquipamentoNovo('c1','PROV-01')].marca==='Concorrente cliente'));
  await pg.click('#btEnviar');await pg.waitForFunction(()=>Object.keys(__LOJA.ordens||{}).length===1);
  assert(await pg.evaluate(async()=>Object.values(__LOJA.ordens)[0].chopeiraId===await idEquipamentoNovo('c1','PROV-01')));
  assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('Identidade estável: empresa, zeros, série distinta, corrida admin/cliente simulada, cadastro legado e formulário preservados.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
