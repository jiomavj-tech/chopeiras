const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:320,height:800},isMobile:true,hasTouch:true});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  const local=new URL(process.env.URL_TESTE).origin;
  await pg.route('**/*',r=>r.request().url().startsWith(local)&&!r.request().url().includes('/sw.js')?r.continue():r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  const cdp=await pg.context().newCDPSession(pg);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await pg.evaluate(()=>{
    CLIENTES=Array.from({length:20},(_,i)=>({id:'c'+i,nomeFantasia:'Empresa fictícia '+i}));
    CHOPEIRAS=Array.from({length:800},(_,i)=>({id:'h'+i,clienteId:'c'+i%20,codigo:'EQ-'+i,marca:'Marca fictícia',modelo:'Modelo '+i,componentes:[{tipo:'Compressor',serie:'SERIE-'+i,modelo:'CORRETO'}]}));
    ORDENS=Array.from({length:1000},(_,i)=>({id:'o'+i,clienteId:'c'+(i%800)%20,chopeiraId:'h'+i%800,chopeiraCodigo:'EQ-'+i%800,numero:'OS-'+i,status:['aberto','aguardando_peca','entregue','legado','recebido'][i%5],problemaRelatado:'Problema fictício',historico:[],servicos:[],agenda:{}}));
    window.__filtroChamados='todos';
  });
  for(const w of [320,390]){
    await pg.setViewportSize({width:w,height:800});
    for(const [v,k,n] of [['semana','Semana',800],['chamados','Chamados',1000],['chopeiras','Chopeiras',800]]){
      const m=await pg.evaluate(([v,k])=>{
        let t=performance.now();irPara(v);
        let nodes=document.querySelectorAll('#tela *').length,cards=document.querySelectorAll('#tela .reg').length,scroll=document.documentElement.scrollWidth,elapsed=performance.now()-t;
        let input=document.getElementById('busca'+k);t=performance.now();input.value='SERIE-799';input.dispatchEvent(new Event('input',{bubbles:true}));let filtered=document.querySelectorAll('#tela .reg').length;let width=document.documentElement.scrollWidth,search=performance.now()-t;
        t=performance.now();input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));let height=document.documentElement.scrollHeight;
        return {v,nodes,cards,scroll,elapsed,filtered,width,search,clear:performance.now()-t,height,css:[...document.styleSheets].some(s=>s.href?.includes('style.css')&&s.cssRules.length>0)};
      },[v,k]);console.log('PERF BASE '+w,JSON.stringify(m));
      assert(m.css);assert.equal(m.cards,n);assert(m.nodes>n*5);assert(m.filtered>=1);assert(m.scroll<=w&&m.width<=w);
    }
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
