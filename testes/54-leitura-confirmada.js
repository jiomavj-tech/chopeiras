const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:320,height:800}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  const local=new URL(process.env.URL_TESTE).origin;
  await pg.route('**/*',r=>r.request().url().startsWith(local)&&!r.request().url().includes('/sw.js')?r.continue():r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');await pg.waitForFunction(()=>CARGA.temDados);
  await pg.evaluate(()=>{
    __LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia'}};
    __LOJA.chopeiras={h1:{codigo:'0069',clienteId:'c1'}};
    __LOJA.ordens={os:{numero:'OS-AVISO',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'0069',status:'aberto',historico:[],servicos:[],agenda:{},naoLidoAdmin:true,naoLidoCliente:false,atualizadoEm:{__ts:1000}}};
    __salvarLoja();
  });
  await pg.reload();await pg.waitForFunction(()=>CARGA.temDados&&ORDENS.some(o=>o.id==='os'));
  await pg.evaluate(async()=>{
    // Another operator publishes an update while this tab still displays the old version.
    __LOJA.ordens.os.historico.push({status:'aberto',nota:'NOVA-ATUALIZACAO-FICTICIA'});
    __LOJA.ordens.os.atualizadoEm={__ts:2000};
    await abrirOrdem('os');
  });
  const flags=await pg.evaluate(()=>({servidor:__LOJA.ordens.os.naoLidoAdmin,local:ORDENS.find(o=>o.id==='os').naoLidoAdmin,historico:__LOJA.ordens.os.historico.length}));
  console.log('AVISO COM VERSAO DIVERGENTE',JSON.stringify(flags));
  assert.equal(flags.servidor,true,'A nova atualização não foi vista e não deve ter aviso limpo');
  assert.equal(flags.local,true);assert.equal(flags.historico,1);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
