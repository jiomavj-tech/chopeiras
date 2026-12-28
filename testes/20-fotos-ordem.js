const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(async()=>{
    const jpeg=cor=>{const c=document.createElement('canvas');c.width=16;c.height=16;const ctx=c.getContext('2d');ctx.fillStyle=cor;ctx.fillRect(0,0,16,16);return c.toDataURL('image/jpeg');};
    const a=jpeg('red'),bb=jpeg('blue'),c=jpeg('green');
    __LOJA.clientes={c1:{nomeFantasia:'Empresa A'},c2:{nomeFantasia:'Empresa B'}};
    __LOJA.chopeiras={h1:{codigo:'TESTE-A',clienteId:'c1'},h2:{codigo:'TESTE-B',clienteId:'c2'}};
    __LOJA.fotos={fA:{clienteId:'c1',dataUrl:a},fB:{clienteId:'c2',dataUrl:bb},fC:{clienteId:'c1',dataUrl:c},semDono:{dataUrl:c},url:{clienteId:'c2',dataUrl:'https://example.test/nao-carregar'}};
    const laudo={numero:'LAUDO-TESTE',emitidoEm:'2026-01-01T12:00:00Z',problemaConstatado:'Teste',componentes:[],servicoExecutado:'Teste',recomendacoes:'',pecas:[],tecnico:'Fictício'};
    __LOJA.ordens={
      oA:{numero:'OS-A',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'TESTE-A',status:'concluido',historico:[],agenda:{},fotos:['fA'],laudo},
      oB:{numero:'OS-B',clienteId:'c2',chopeiraId:'h2',chopeiraCodigo:'TESTE-B',status:'concluido',historico:[],agenda:{},fotos:['fB','fC','semDono','url','ausente'],laudo},
      oF:{numero:'OS-FORA',clienteId:'c2',chopeiraId:'h1',chopeiraCodigo:'TESTE-A',status:'aberto',historico:[],agenda:{}}
    };
    for(const id of ['oA','oB']){
      const o=__LOJA.ordens[id],provas=[];
      for(const f of o.fotos)provas.push({id:f,sha:__LOJA.fotos[f]?.dataUrl?await hashImportacao(__LOJA.fotos[f].dataUrl):null});
      o.laudo={...laudo,contexto:contextoLaudo(o,__LOJA.clientes[o.clienteId],__LOJA.chopeiras[o.chopeiraId],provas)};
    }
    __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
    irPara('chamados');window.__bancoOriginal=db;
    window.__atrasar=id=>{
      let primeira=true;
      db={...__bancoOriginal,collection(n){
        const col=__bancoOriginal.collection(n);if(n!=='fotos')return col;
        return {...col,doc(fid){const ref=col.doc(fid);if(fid!==id)return ref;
          return {...ref,get:()=>primeira?(primeira=false,new Promise(r=>window.__liberarFotoOrdem=async()=>r(await ref.get()))):ref.get()};}};
      }};
    };
    __atrasar('fA');abrirOrdem('oA');
  });
  await pg.waitForFunction(()=>typeof window.__liberarFotoOrdem==='function');
  await pg.evaluate(()=>abrirOrdem('oB'));
  await pg.waitForFunction(()=>document.querySelector('#of_0').src===__LOJA.fotos.fB.dataUrl);
  await pg.evaluate(async()=>{await __liberarFotoOrdem();});
  assert.equal(await pg.locator('#of_0').getAttribute('src'),await pg.evaluate(()=>__LOJA.fotos.fB.dataUrl));
  for(let i=1;i<5;i++){
    await pg.waitForSelector('#of_aviso_'+i);
    assert.equal(await pg.locator('#of_'+i).getAttribute('src'),null);
  }
  // Re-render da mesma OS: elemento anterior não recebe foto da nova renderização.
  await pg.evaluate(()=>{__atrasar('fA');abrirOrdem('oA');});
  await pg.evaluate(()=>{window.__oldImg=document.querySelector('#of_0');verOrdem();});
  await pg.waitForFunction(()=>document.querySelector('#of_0').src===__LOJA.fotos.fA.dataUrl);
  await pg.evaluate(async()=>{await __liberarFotoOrdem();});
  assert.equal(await pg.evaluate(()=>__oldImg.getAttribute('src')),null);
  // O mesmo filtro vale para PDF; todos os acessos são fictícios.
  await pg.evaluate(async()=>{
    db=__bancoOriginal;await abrirOrdem('oB');
    window.__pdfFoto=null;window.__origEscrever=escreverPDF;
    escreverPDF=(paginas,imagens,dados)=>{__pdfFoto={ids:Object.keys(imagens),indisponiveis:dados.fotosIndisponiveis};return __origEscrever(paginas,imagens,dados);};
    Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});
    HTMLAnchorElement.prototype.click=function(){};
  });
  await pg.evaluate(()=>baixarLaudo());
  assert.deepEqual(await pg.evaluate(()=>__pdfFoto),{ids:['fB'],indisponiveis:4});
  // PDF iniciado em A não deve ser gerado quando a visita muda para B.
  await pg.evaluate(async()=>{db=__bancoOriginal;await abrirOrdem('oA');__pdfFoto=null;__atrasar('fA');window.__pdfPendente=baixarLaudo();});
  await pg.waitForFunction(()=>typeof window.__liberarFotoOrdem==='function');
  await pg.evaluate(async()=>{await abrirOrdem('oB');await __liberarFotoOrdem();await __pdfPendente;});
  assert.equal(await pg.evaluate(()=>__pdfFoto),null);
  assert.deepEqual(await pg.evaluate(()=>ordensDaChopeira('h1').map(o=>o.id)),['oA']);
  // Troca de conta durante resposta atrasada, inclusive tentativa de abrir ID externo.
  await pg.evaluate(()=>{__atrasar('fB');abrirOrdem('oB');});
  await pg.evaluate(()=>{
    const lista=ORDENS.slice(),maquinas=CHOPEIRAS.slice();
    EU={...EU,uid:'cliente-sintetico',admin:false,clienteId:'c1'};limparCarga();
    ORDENS=lista;CHOPEIRAS=maquinas;irPara('chamados');abrirOrdem('oB');
  });
  assert.equal(await pg.evaluate(()=>editando),null);
  await pg.evaluate(async()=>{await abrirOrdem('oA');await __liberarFotoOrdem();});
  await pg.waitForFunction(()=>document.querySelector('#of_0').src===__LOJA.fotos.fA.dataUrl);
  assert.equal(await pg.locator('#of_0').getAttribute('src'),await pg.evaluate(()=>__LOJA.fotos.fA.dataUrl));
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.fotos).length),5);
  console.log('Fotos OS: troca de ficha/renderização/conta, dono, referência indisponível, PDF e histórico por empresa aprovados.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});