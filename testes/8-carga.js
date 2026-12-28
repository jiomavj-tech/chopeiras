/* Carga, falhas, cache e troca de conta: banco inteiramente fictício. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
  try{
    const pg=await b.newPage({viewport:{width:390,height:844}});
    await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
    await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
    await pg.goto(process.env.URL_TESTE);
    await pg.waitForSelector('#nav button');
    await pg.evaluate(()=>{
      __LOJA.clientes={cx:{nomeFantasia:'Cliente-TESTE',razaoSocial:'Cliente-TESTE'}};
      __LOJA.chopeiras={hx:{codigo:'ETIQUETA-TESTE',clienteId:'cx'}};
      __LOJA.ordens={ox:{numero:'OS-TESTE',clienteId:'cx',chopeiraId:'hx',chopeiraCodigo:'ETIQUETA-TESTE',status:'aberto',agenda:{}}};
      __salvarLoja();
    });
    await pg.reload();
    await pg.waitForSelector('#listaSemana .reg');
    await pg.evaluate(()=>{
      window.__originalCarga=db;
      window.__falhaCarga={collection(){throw new Error('erro de teste');}};
      db=window.__falhaCarga;
    });
    await pg.getByRole('button',{name:'Atualizar',exact:true}).click();
    assert((await pg.locator('#faixaCarga').innerText()).includes('dados anteriores'));
    assert((await pg.locator('#listaSemana').innerText()).includes('ETIQUETA-TESTE'));
    assert(!(await pg.locator('#toast').innerText()).includes('Pronto'));
    // Resposta de cache não é confirmação de servidor.
    await pg.evaluate(()=>{
      const original=__originalCarga;
      function marca(q){
        return Object.assign({},q,{
          get:async()=>Object.assign({},await q.get(),{metadata:{fromCache:true}})
        });
      }
      db={collection:n=>{
        const c=original.collection(n);
        return Object.assign({},marca(c),{orderBy:(...a)=>marca(c.orderBy(...a))});
      }};
    });
    await pg.getByRole('button',{name:'Atualizar',exact:true}).click();
    assert((await pg.locator('#faixaCarga').innerText()).includes('servidor não confirmada'));
    assert((await pg.locator('#toast').innerText()).includes('Dados do aparelho'));
    // Resposta de servidor de todas as consultas restaura estado atual.
    await pg.evaluate(()=>{
      const original=__originalCarga;
      function marca(q){return Object.assign({},q,{get:async()=>Object.assign({},await q.get(),{metadata:{fromCache:false}})});}
      db={collection:n=>{const c=original.collection(n);return Object.assign({},marca(c),{orderBy:(...a)=>marca(c.orderBy(...a))});}};
    });
    await pg.getByRole('button',{name:'Atualizar',exact:true}).click();
    assert(await pg.locator('#faixaCarga').isHidden());
    assert((await pg.locator('#toast').innerText()).includes('Dados atualizados'));
    // Resposta antiga de admin não pode preencher a tela de outra conta.
    await pg.evaluate(()=>{
      const original=__originalCarga;
      const pendente=new Promise(r=>window.__soltarCarga=r);
      function atrasado(q){return Object.assign({},q,{get:async()=>{await pendente;return q.get();}});}
      db={collection:n=>{const c=original.collection(n);return Object.assign({},atrasado(c),{orderBy:(...a)=>atrasado(c.orderBy(...a))});}};
      window.__consultaAntiga=recarregar();
    });
    await pg.evaluate(async()=>{
      EU={uid:'outra-conta-teste',email:'teste@example.invalid',nome:'Cliente teste',clienteId:'cy',admin:false};
      db=window.__falhaCarga;
      await iniciar();
      window.__soltarCarga();
      await window.__consultaAntiga;
    });
    assert((await pg.locator('#tela').innerText()).includes('Não foi possível carregar o cadastro'));
    assert(!(await pg.locator('#tela').innerText()).includes('ETIQUETA-TESTE'));
    assert.equal(await pg.evaluate(()=>CLIENTES.length+CHOPEIRAS.length+ORDENS.length+PECAS.length),0);
    assert(await pg.getByRole('button',{name:'Tentar novamente'}).isVisible());
    // Erro OAuth vira texto literal, sem executar elemento injetado.
    await pg.evaluate(()=>{
      const auth=firebase.auth;
      const fakeAuth=()=>({signInWithPopup:()=>Promise.reject(new Error('<img src=x onerror="window.__injeccao=1">'))});
      fakeAuth.GoogleAuthProvider=auth.GoogleAuthProvider;
      firebase.auth=fakeAuth;
      document.getElementById('authGate').style.display='flex';
      agMostrar('agLogin');agEntrar();
    });
    await pg.waitForFunction(()=>document.getElementById('agErro').textContent.includes('<img'));
    assert.equal(await pg.locator('#agErro img').count(),0);
    assert.equal(await pg.evaluate(()=>!!window.__injeccao),false);
    // Falha de acesso não afirma que usuário está pendente.
    await pg.evaluate(async()=>{db={collection:()=>({doc:()=>({get:()=>Promise.reject(Error('falha de teste'))})})};await portao({uid:'teste',email:'teste@example.invalid'});});
    assert(await pg.locator('#agFalha').isVisible());
    assert(await pg.locator('#agPendente').isHidden());
    console.log('Carga: erro não confirma sucesso, cache distinguida, atualização real simulada, troca de conta e escape do login aprovados (390px).');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
