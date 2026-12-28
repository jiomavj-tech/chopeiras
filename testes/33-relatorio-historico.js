const assert=require('node:assert/strict');
const fs=require('fs'),os=require('os'),path=require('path');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'relatorio-fixture-'));
 try{
  const pg=await b.newPage({viewport:{width:390,height:844},timezoneId:'America/Sao_Paulo'});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.addInitScript(()=>Object.defineProperty(navigator,'canShare',{value:()=>false}));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
    __LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia'},c2:{nomeFantasia:'Outra Empresa'}};
    __LOJA.chopeiras={h1:{codigo:'FIC-01',clienteId:'c1',marca:'Marca fictícia'},h2:{codigo:'FIC-01',clienteId:'c1'},h3:{codigo:'OUTRA',clienteId:'c2'}};
    const base={clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'FIC-01',historico:[],abertoEm:{__ts:Date.parse('2026-12-05T01:15:00Z')}};
    const comp={tipo:'Compressor',marca:'Marca fictícia',modelo:'Modelo A',serie:'0007',spec:'Especificação teste',obs:'Observação da peça'};
    __LOJA.ordens={
      o1:{...base,numero:'OS-ENTREGUE',status:'entregue',laudo:{numero:'LAU-ATUAL'},laudosAnteriores:[{numero:'LAU-ANTIGO'}],
       servicos:[{tipo:'Troca de peça',detalhe:'Motivo explicitado',componente:comp,substituicao:{modo:'substituir',linha:0,anterior:{...comp,serie:'0001',obs:'Observação anterior'},mesmosDados:false}}]},
      o2:{...base,numero:'OS-CANCELADO',status:'cancelado',servicos:[{tipo:'Inspeção',detalhe:'Apenas observado',componente:{...comp,obs:'Componente observado'}}]},
      o3:{...base,numero:'OS-ABERTO',status:'em_manutencao',servicos:[{tipo:'Troca de peça',detalhe:'Histórico sem confirmação',componente:comp}]},
      o4:{...base,numero:'OS-INDEFINIDA',status:'legado-desconhecido',servicos:{antigo:'preservar'}},
      outraEmpresa:{...base,clienteId:'c2',numero:'NAO-MOSTRAR-C2',status:'entregue'},
      outraMaquina:{...base,chopeiraId:'h2',numero:'NAO-MOSTRAR-H2',status:'entregue'}
    };
    const primeira=__LOJA.ordens.o1,c=__LOJA.clientes.c1,h=__LOJA.chopeiras.h1;
    primeira.laudo.contexto=contextoLaudo(primeira,c,h);
    // Uma referência histórica sem contexto permanece registro não verificável.
    primeira.laudosAnteriores.push({numero:'LAU-DIVERGENTE-OMITIR',contexto:{...primeira.laudo.contexto,numero:'OUTRA-OS'}});
    __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{irPara('chopeiras');verChopeiraId('h1');});
  const base=await pg.evaluate(()=>JSON.stringify(__LOJA.ordens));
  const dados=await pg.evaluate(()=>dadosRelatorioHistorico(CHOPEIRAS.find(c=>c.id==='h1'),ORDENS,'Empresa fictícia','local'));
  assert.equal(dados.visitas.length,4);const l=dados.visitas.find(x=>x.numeroOS==='OS-ENTREGUE');assert.equal(l.numeroLaudo,'LAU-ATUAL');assert.equal(l.laudosLegados,1);assert.equal(l.laudosIndisponiveis,1);assert.deepEqual(l.anteriores,[]);assert.equal(dados.trocasTotal,1);assert.equal(dados.componentesSemConfirmacao,2);
  assert(dados.visitas.every(x=>x.data==='04/12/2026'));
  assert(dados.visitas.find(x=>x.numeroOS==='OS-ENTREGUE').situacao.includes('Entregue'));
  assert(dados.visitas.find(x=>x.numeroOS==='OS-CANCELADO').situacao.includes('Cancelado'));
  assert(dados.visitas.find(x=>x.numeroOS==='OS-ABERTO').situacao.includes('Em manutenção'));
  assert(dados.visitas.find(x=>x.numeroOS==='OS-INDEFINIDA').situacao.includes('não confirmada'));
  assert(dados.visitas.find(x=>x.numeroOS==='OS-ENTREGUE').trocas[0].includes('Observação anterior'));
  assert(dados.visitas.find(x=>x.numeroOS==='OS-CANCELADO').outros[0].includes('Apenas observado'));
  assert(dados.visitas.find(x=>x.numeroOS==='OS-CANCELADO').outros[0].includes('Componente observado'));
  assert(dados.origemDados.includes('não confirmada'));
  await pg.evaluate(()=>{CARGA.estado='local';});
  const espera=pg.waitForEvent('download');
  await pg.click('button:has-text("Relatório de manutenção")');
  const dl=await espera;const destino=path.join(tmp,'fixture-relatorio.pdf');await dl.saveAs(destino);
  const bytes=fs.readFileSync(destino),txt=bytes.toString('latin1');
  assert(bytes.slice(0,5).toString()==='%PDF-'&&txt.includes('%%EOF'));
  const texto=Array.from(txt.matchAll(/\(((?:\\.|[^\\()])*)\) Tj/g),m=>m[1].replace(/\\([0-7]{3}|[\\()])/g,(_,x)=>x.length===3?String.fromCharCode(parseInt(x,8)):x)).join(' ');
  for(const v of ['OS-ENTREGUE','OS-CANCELADO','OS-ABERTO','OS-INDEFINIDA','LAU-ATUAL','registro(s) legado(s)','vínculo divergente','Entregue','Cancelado','Em manutenção','Motivo explicitado','Observação anterior','Observação da peça','Apenas observado','Histórico sem confirmação'])
    assert(texto.includes(v),'PDF perdeu: '+v);
  assert(!txt.includes('NAO-MOSTRAR-C2')&&!txt.includes('NAO-MOSTRAR-H2')&&!texto.includes('LAU-ANTIGO')&&!texto.includes('LAU-DIVERGENTE-OMITIR'));
  assert(!txt.includes('Em andamento'));
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.ordens)),base);
  if(process.env.PDF_FIXTURE_DIR)fs.copyFileSync(destino,path.join(process.env.PDF_FIXTURE_DIR,'fixture-relatorio.pdf'));
  console.log('Relatório PDF: estado real, vínculo exato, troca declarada versus componente documentado, detalhe/obs, data local, revisão e cache identificados.');
 }finally{await b.close();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exit(1);});
