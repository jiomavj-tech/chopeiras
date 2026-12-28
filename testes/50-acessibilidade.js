/* Diagnóstico em fixtures: axe WCAG A/AA, CSS aplicado e ampliação de texto.
   Não é certificação. Sem conta, serviço externo nem dados reais. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const axe=require.resolve('axe-core/axe.min.js');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:320,height:820}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|calendar\.google\.com|wa\.me|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
   __LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia',razaoSocial:'Empresa fictícia',contato:'Contato fictício'}};
   __LOJA.chopeiras={h1:{codigo:'FICTICIO-01',clienteId:'c1',componentes:[{tipo:'Compressor',marca:'Marca',modelo:'Modelo',serie:'0001'}]}};
   __LOJA.ordens={o1:{numero:'OS-FICTICIO',chopeiraCodigo:'FICTICIO-01',chopeiraId:'h1',clienteId:'c1',status:'orcamento_enviado',
     historico:[],servicos:[],agenda:{},orcamento:{itens:[{tipo:'servico',descricao:'Serviço fictício',qtd:1,valorUnit:10}],totalPecas:0,totalServico:10,total:10,
       enviadoEm:new Date().toISOString(),validadeDias:5,prazoDias:1}}};
   __LOJA.usuarios.u2={email:'fixture@example.test',nome:'Cliente fictício',ativo:false,clienteId:'c1'};
   __LOJA.pecas={p1:{descricao:'Peça fictícia',codigo:'TESTE',unidade:'un',precoVenda:10}};
   __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');await pg.waitForFunction(()=>CARGA.temDados);
  await pg.addScriptTag({path:axe});
  const rel=[];
  async function medir(nome){
   const r=await pg.evaluate(async()=>{
    const style=[...document.styleSheets].some(s=>s.href?.includes('style.css')&&s.cssRules?.length>0);
    const axe=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
    const medidas=()=>({largura:innerWidth,doc:document.documentElement.scrollWidth});
    const normal=medidas(),els=[...document.querySelectorAll('body,body *')].filter(e=>e.getBoundingClientRect().width&&getComputedStyle(e).display!=='none'&&!['SCRIPT','STYLE','SVG','PATH'].includes(e.tagName));
    const params=els.map(e=>[e,e.style.fontSize,parseFloat(getComputedStyle(e).fontSize)]);
    for(const [e,_,px] of params)if(Number.isFinite(px))e.style.fontSize=(px*1.5)+'px';
    const ampliada=medidas(),overflow=[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().width&&e.getBoundingClientRect().right>innerWidth+1).slice(0,8).map(e=>[e.tagName,e.id,String(e.className).slice(0,50),Math.round(e.getBoundingClientRect().right)]);
    for(const [e,v] of params)e.style.fontSize=v;
    return {style,normal,ampliada,overflow,violacoes:axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({alvo:n.target.join(' '),resumo:n.failureSummary?.slice(0,280)}))}))};
   });
   assert(r.style,'CSS aplicado');rel.push({nome,...r});
   console.log('AUDITORIA',nome,JSON.stringify(r));
  }
  async function ir(v,acao){await pg.evaluate(({v,acao})=>{editando=null;limparRascunhoTela();irPara(v);if(acao)window[acao]();},{v,acao});}
  await medir('admin-semana-320');
  await ir('chamados');await medir('admin-chamados-320');
  await ir('chamados','novoChamado');await medir('admin-abrir-chamado-320');
  await ir('chopeiras','novaChopeira');await medir('admin-equipamento-320');
  await ir('clientes','novoCliente');await medir('admin-empresa-320');
  await ir('pecas','novaPeca');await medir('admin-peca-320');
  await ir('avulsos','novoOrcAvulso');await medir('admin-orcamento-avulso-320');
  await ir('avulsos','novaVisita');await medir('admin-visita-320');
  await ir('acessos');await pg.waitForSelector('#vinc_u2');await medir('admin-acessos-320');
  await pg.setViewportSize({width:390,height:844});
  await pg.evaluate(async()=>{editando=null;irPara('chamados');await abrirOrdem('o1');});await medir('admin-os-390');
  await pg.evaluate(()=>montarOrcamento());await medir('admin-editar-orcamento-390');
  await pg.evaluate(()=>{editando=null;irPara('chopeiras');editarComponentes('h1');});await medir('admin-componentes-390');
  // Cliente sintético, listas ainda no mock para verificar o filtro/UX.
  await pg.evaluate(()=>{EU={...EU,uid:'cliente-fixture',admin:false,clienteId:'c1'};editando=null;desenharNav();irPara('chamados');});
  await medir('cliente-chamados-390');
  await pg.evaluate(()=>novoChamado());await medir('cliente-abrir-chamado-390');
  await pg.evaluate(async()=>{editando=null;irPara('chamados');await abrirOrdem('o1');});await medir('cliente-os-390');
  await ir('empresa');await medir('cliente-empresa-390');
  const falhas=rel.filter(x=>x.violacoes.length||x.normal.doc>x.normal.largura||x.ampliada.doc>x.ampliada.largura);
  console.log('DIAGNÓSTICO (nenhuma aprovação):',falhas.map(x=>({nome:x.nome,ids:x.violacoes.map(v=>[v.id,v.nodes.length]),normal:x.normal,ampliada:x.ampliada})));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
