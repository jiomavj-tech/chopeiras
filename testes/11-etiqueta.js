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
        a:{codigo:'DUP',clienteId:'c1'},b:{codigo:'dup',clienteId:'c1'},
        c:{codigo:'EXTERNA',clienteId:'c2'},d:{codigo:'0007',clienteId:'c1',componentes:[{tipo:'Compressor',serie:'SER-A'}]}
      };__salvarLoja();
    });
    await pg.reload();await pg.waitForSelector('#nav button');
    await pg.evaluate(()=>{irPara('chamados');novoChamado();trocarEmpresaChamado('c1');});
    const label=pg.locator('#ch_busca'),msg=pg.locator('#ch_achou'),toast=pg.locator('#toast');
    const count=()=>pg.evaluate(()=>({equip:Object.keys(__LOJA.chopeiras).length,os:Object.keys(__LOJA.ordens||{}).length}));
    for(const [codigo,esperado] of [['DUP','repetida'],['EXTERNA','fora da empresa'],['SER-A','série de componente']]){
      await label.fill(codigo);assert((await msg.innerText()).includes(esperado));
      await pg.locator('#ch_problema').fill('Teste fictício');await pg.locator('#btEnviar').click();
      assert((await toast.innerText()).includes(esperado));assert.deepEqual(await count(),{equip:4,os:0});
    }
    await pg.evaluate(()=>usarChopeira('c'));assert.equal(await label.inputValue(),'SER-A');
    // seleção e mudança de empresa preservam a descrição.
    await pg.evaluate(()=>usarChopeira('d'));
    assert.equal(await pg.locator('#ch_problema').inputValue(),'Teste fictício');
    // Cadastro alterado depois da consulta local não permite gravar vínculo antigo.
    await pg.evaluate(()=>{__LOJA.chopeiras.d.clienteId='c2';__salvarLoja();});
    await pg.locator('#btEnviar').click();assert((await toast.innerText()).includes('fora da empresa'));
    assert.deepEqual(await count(),{equip:4,os:0});
    // Falha na ordem depois de criar provisória. Nova leitura reutiliza a existente.
    await label.fill('NOVA');await pg.evaluate(()=>{
      window.__origDb=db;db={collection(n){
        const col=__origDb.collection(n);
        return n==='ordens'?{...col,add:()=>Promise.reject(new Error('falha sintética'))}:col;
      }};
    });
    await pg.locator('#btEnviar').click();await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('falha sintética'));
    assert.deepEqual(await count(),{equip:5,os:0});
    await pg.evaluate(()=>{db=__origDb;});
    await pg.locator('#btEnviar').click();await pg.waitForFunction(()=>Object.keys(__LOJA.ordens||{}).length===1);
    assert.deepEqual(await count(),{equip:5,os:1});
    assert.equal(await pg.evaluate(()=>__LOJA.chopeiras[Object.values(__LOJA.ordens)[0].chopeiraId].codigo),'NOVA');
    await pg.evaluate(()=>__trocarUsuario({uid:'u2',email:'teste@example.test',displayName:'Pessoa A',photoURL:''}));
    await pg.reload();await pg.waitForSelector('#nav button');
    await pg.evaluate(()=>novoChamado());await label.fill('EXTERNA');
    assert((await msg.innerText()).includes('provisória'));
    assert(!(await msg.innerText()).includes('fora da empresa'));
    assert.deepEqual(await count(),{equip:5,os:1});
    console.log('Etiqueta: duplicidade, empresa, série, cadastro alterado, retry de provisória e privacidade aprovados (390px).');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
