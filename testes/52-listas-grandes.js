const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:320,height:800},isMobile:true,hasTouch:true});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  const local=new URL(process.env.URL_TESTE).origin;
  await pg.route('**/*',r=>r.request().url().startsWith(local)&&!r.request().url().includes('/sw.js')?r.continue():r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');await pg.waitForFunction(()=>CARGA.temDados);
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
        if(v==="semana")limparFiltrosSemana();else if(v==="chamados")window.__buscaChamados="";else if(v==="chopeiras")window.__buscaCho="";
        PAGINAS_LISTAS.delete(v);
        let t=performance.now();irPara(v);
        let nodes=document.querySelectorAll('#tela *').length,cards=document.querySelectorAll('#tela .reg').length,scroll=document.documentElement.scrollWidth,elapsed=performance.now()-t;
        let input=document.getElementById('busca'+k);t=performance.now();input.value='SERIE-799';input.dispatchEvent(new Event('input',{bubbles:true}));let filtered=document.querySelectorAll('#tela .reg').length;let width=document.documentElement.scrollWidth,search=performance.now()-t;
        t=performance.now();input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));let height=document.documentElement.scrollHeight;
        return {v,nodes,cards,scroll,elapsed,filtered,width,search,clear:performance.now()-t,height,css:[...document.styleSheets].some(s=>s.href?.includes('style.css')&&s.cssRules.length>0)};
      },[v,k]);console.log('PERF V73 '+w,JSON.stringify(m));
      assert(m.css);assert.equal(m.cards,40);assert(m.nodes<1200);assert(m.filtered>=1);assert(m.scroll<=w&&m.width<=w);
      assert((await pg.locator('#resumoPaginaLista').innerText()).includes('de '+n));
      const ids=()=>pg.locator('#tela .reg button[data-id]').evaluateAll(els=>els.map(x=>x.dataset.id));
      const primeira=await ids();
      const prox=pg.getByRole('group',{name:'Paginação — acima'}).getByRole('button',{name:'Próxima'});
      await prox.focus();await pg.keyboard.press('Enter');assert.equal(await pg.evaluate(()=>document.activeElement.id),'resumoPaginaLista');
      assert.equal((await ids()).length,40);assert(!(await ids()).some(id=>primeira.includes(id)));
      if(v==='semana'){
        const csv=pg.waitForEvent('download');await pg.getByRole('button',{name:'Baixar lista CSV'}).click();const linhas=fs.readFileSync(await (await csv).path(),'utf8').trim().split(/\r?\n/);
        assert.equal(linhas.length,801,'CSV contém todos os resultados, não só a página');
        assert(!linhas[0].includes('Cliente'));assert(!linhas.slice(1).some(x=>x.includes('Empresa fictícia')));
      }
      if(w===320){
        // Percorrer de ponta a ponta: IDs únicos, sem omitir ou duplicar.
        const todos=new Set([...primeira,...await ids()]);
        await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
        while(await prox.isEnabled()){await prox.click();for(const id of await ids()){assert(!todos.has(id),'ID repetido '+id);todos.add(id);}}
        assert.equal(todos.size,n);
        await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
      }
      await pg.locator('#busca'+k).fill('SERIE-799');assert.equal(await pg.locator('#tela .reg').count(),1);
      assert.equal(await pg.locator('#resumoPaginaLista').count(),0);assert.equal(await pg.evaluate(()=>document.activeElement.id),'busca'+k);
    }
  }
  // Roteiro também usa todas as páginas para exportação; escopo menor
  // não herda a página do administrador, mesmo quando filtros são iguais.
  await pg.evaluate(()=>{irPara('semana');mudarVistaSemana('roteiro');limparSemana();});
  const csv=pg.waitForEvent('download');await pg.getByRole('button',{name:'Baixar lista CSV'}).click();
  const linhas=fs.readFileSync(await (await csv).path(),'utf8').trim().split(/\r?\n/);assert.equal(linhas.length,801);
  await pg.evaluate(()=>{EU={...EU,admin:false,clienteId:'c19',uid:'cliente-ficticio'};editando=null;window.__filtroChamados='todos';window.__buscaChamados='';irPara('chamados');});
  assert((await pg.locator('#resumoPaginaLista').innerText()).includes('de 50'));
  assert(await pg.locator('#tela .reg button[data-id]').evaluateAll(els=>els.every(x=>Number(x.dataset.id.slice(1))%20===19)));
  await pg.evaluate(()=>{irPara('semana');limparSemana();});
  assert.equal(await pg.getByRole('button',{name:'Baixar lista CSV'}).count(),0);
  assert(await pg.locator('#tela .reg button[data-id]').evaluateAll(els=>els.every(x=>Number(x.dataset.id.slice(1))%20===19)));
  console.log('Paginação: todos os IDs preservados, busca integral, CSV completo, teclado e escopo de conta.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
