const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844},timezoneId:'Asia/Tokyo'});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|calendar\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
   __LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia'}};
   __LOJA.chopeiras={h1:{codigo:'FIC',clienteId:'c1',fichaOriginal:{quando:'2026-12-05T02:00:00Z',itens:[]}}};
   const o={clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'FIC',status:'aberto',agenda:{recolhaPrevista:'2026-12-06T02:00:00Z'},
     historico:[{status:'aberto',quando:'2026-12-05T02:00:00Z'}],servicos:[]};
   __LOJA.ordens={a:{...o,numero:'OS-INSTANTE',abertoEm:{__ts:Date.parse('2026-12-05T02:00:00Z')}},
     b:{...o,numero:'OS-DIA',dataAtendimento:'2026-12-04',abertoEm:{__ts:Date.parse('2026-12-04T15:00:00Z')},historico:[{status:'aberto',quando:'2026-12-04'}]}};
   __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>irPara('chamados'));
  const a=pg.locator('#listaChamados .reg').filter({hasText:'OS-INSTANTE'}),bcard=pg.locator('#listaChamados .reg').filter({hasText:'OS-DIA'});
  assert((await a.innerText()).includes('04/12/26')&&(await a.innerText()).includes('23:00'));
  assert((await bcard.innerText()).includes('04/12/26')&&!(await bcard.innerText()).includes('12:00'));
  assert((await a.innerText()).includes('data a conferir'));
  const dados=await pg.evaluate(()=>{
   const cho=CHOPEIRAS.find(c=>c.id==='h1'),rel=dadosRelatorioHistorico(cho,ORDENS,'Fictício','servidor');
   const i=lerListaEquipamentos(JSON.stringify({chamados:[{ref:'fuso-1',chopeiraCodigo:'FIC',status:'entregue',quando:'2026-12-04',servicos:[{tipo:'Limpeza',detalhe:'Fictício'}]}]}),['fic'],[]);
   return {visitas:rel.visitas.map(x=>x.data),problemas:i.problemas,data:i.chamados[0].dataAtendimento,quando:i.chamados[0].quando,servico:i.chamados[0].servicos[0].quando,
      envio:validoAte({orcamento:{enviadoEm:'2026-12-05T02:00:00Z',validadeDias:1}},new Date('2026-12-05T12:00:00Z'))};
  });
  assert.deepEqual(dados,{visitas:['04/12/2026','04/12/2026'],problemas:[],data:'2026-12-04',quando:'2026-12-04T15:00:00.000Z',servico:'2026-12-04',envio:'2026-12-05'});
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.ordens).length),2);
  console.log('Fuso SC: aparelho em Tóquio, horário real, dia sem hora, validade, relatório e importador histórico consistentes (sem gravação).');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
