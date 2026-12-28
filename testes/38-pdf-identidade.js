const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  const saida=await pg.evaluate(async()=>{
    const id='FIC-'+('IDW9_'.repeat(34))+'-Ω-ç-📦-FINAL',c={nomeFantasia:'Empresa fictícia — Café (teste)'},
      h={id:'h1',codigo:'PATRIMÔNIO-'+('W9'.repeat(115))+'-FINAL',clienteId:'c1',marca:'Marca fictícia'};
    const o={id:'o1',numero:'OS-'+('W8'.repeat(110))+'-FINAL',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:h.codigo,status:'concluido',servicos:[],fotos:[],historico:[]};
    const l={numero:'LAUDO-'+('W7'.repeat(120))+'-FINAL',contexto:contextoLaudo(o,c,h,[],true,'o1'),versaoVinculo:1,criterioPecas:2};
    o.laudo=l;o.laudosAnteriores=[{numero:'DIVERGENTE-NAO-EXIBIR',contexto:{...l.contexto,ordemId:'o2'}},{numero:'LEGADO-NAO-EXIBIR'},{numero:'INCOMPLETO-NAO-EXIBIR',criterioPecas:2}];
    const dados=dadosRelatorioHistorico(h,[o],c.nomeFantasia,'servidor');
    const rel=montarRelatorio(dados);
    const vis=montarAvulso({titulo:'Relatório de visita',cliente:{nome:'Empresa fictícia — Café '+('Longa '.repeat(30)),telefone:'',local:'São José (SC)'},visita:[
       {equipamento:'Chopeira (fictícia) — Ação '+('X'.repeat(100))+' · cadastro '+id,equipamentoId:id,detalhe:'Observação fictícia: pressão, conexão, 22 °C, 35 µF.'},
       ...Array.from({length:12},(_,i)=>({equipamento:'Equipamento fictício '+i,detalhe:'Detalhes '.repeat(18)}))
      ],observacoes:'Fim fictício',assinaturas:true,dataVisita:'03/01/2026',dataEmissao:'28/12/2026',tecnico:'Técnico fictício'});
    const validar=paginas=>{
      const texto=[],erros=[];
      for(const ops of paginas)for(const op of ops){
        const m=op.match(/\/(F[12]) ([\d.]+) Tf 1 0 0 1 ([\d.-]+) ([\d.-]+) Tm \(((?:\\.|[^\\()])*)\) Tj/);
        if(!m)continue;
        const t=m[5].replace(/\\([0-7]{3}|[\\()])/g,(_,x)=>x.length===3?String.fromCharCode(parseInt(x,8)):x);
        texto.push(t);
        const fim=Number(m[3])+largura(t,Number(m[2]),m[1]==='F2');
        if(fim>PAG.w-PAG.mr+0.25||Number(m[4])<0||Number(m[4])>PAG.h)erros.push({t,fim});
      }
      return {texto:texto.join(' '),erros,paginas:paginas.length};
    };
    const blob=async (paginas,d)=>Array.from(new Uint8Array(await escreverPDF(paginas,{},d).arrayBuffer()));
    return {rel:validar(rel),vis:validar(vis),dados,escapes:[identificadorPDF('Ω'),identificadorPDF('[U+03A9]')],arquivos:[await blob(rel,dados),await blob(vis,{tituloPDF:'Visita fictícia',tecnico:'Fictício'})]};
  });
  assert.notEqual(saida.escapes[0],saida.escapes[1]);assert.deepEqual(saida.rel.erros,[]);assert.deepEqual(saida.vis.erros,[]);
  assert(saida.vis.paginas>1);assert(saida.rel.texto.includes('FINAL'));
  assert(saida.vis.texto.includes('[U+03A9]')&&saida.vis.texto.includes('[U+1F4E6]')&&saida.vis.texto.includes('ç')&&saida.vis.texto.includes('FINAL'));
  for(const t of ['DIVERGENTE-NAO-EXIBIR','LEGADO-NAO-EXIBIR','INCOMPLETO-NAO-EXIBIR'])assert(!saida.rel.texto.includes(t));
  assert.equal(saida.dados.visitas[0].laudosLegados,1);assert.equal(saida.dados.visitas[0].laudosIndisponiveis,2);
  assert(saida.rel.texto.includes('Numera')&&saida.rel.texto.includes('legado'));
  for(const [i,n] of ['relatorio-identidade.pdf','visita-identidade.pdf'].entries()){
    const bytes=Buffer.from(saida.arquivos[i]);assert(bytes.subarray(0,5).toString()==='%PDF-');
    if(process.env.PDF_FIXTURE_DIR)fs.writeFileSync(path.join(process.env.PDF_FIXTURE_DIR,n),bytes);
  }
  console.log('Identidade PDF: laudos não confirmados sem número, códigos longos, acentos, Unicode explícito, múltiplas páginas sem ultrapassar margens.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
