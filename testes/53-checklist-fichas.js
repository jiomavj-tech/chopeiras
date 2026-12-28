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
  await pg.evaluate(()=>{
   CLIENTES=[{id:'c1',nomeFantasia:'\u0001=NOME-PRIVADO-A',telefone:'CONTATO-PRIVADO-A',endereco:'ENDERECO-PRIVADO-A'},{id:'c2',nomeFantasia:'NOME-PRIVADO-B'}];
   const base={clienteId:'c1',marca:'Marca',modelo:'Modelo',compressorModelo:'MODELO-FICTICIO',compressorGas:'G1',componentes:[{tipo:'Compressor',serie:'SERIE-PRIVADA-A'}],fotoId:'FOTO-PRIVADA',valor:123456.78,observacoes:'OBS-PRIVADA'};
   CHOPEIRAS=[
     ...Array.from({length:45},(_,i)=>({...base,id:'REF-PRIVADA-'+i,codigo:'00'+i,compressorModelo:'Não sei'})),
     {...base,id:'dupA',codigo:'0069'},
     {...base,id:'dupB',codigo:'0069'},
     {...base,id:'outraEmpresa',clienteId:'c2',codigo:'0069'},
     {...base,id:'vinculo',clienteId:'inexistente',codigo:'sem-vinculo'},
     {...base,id:'ausente',clienteId:'',codigo:'sem-empresa'},
     {...base,id:'formula',codigo:'\u0001=FORMULA-FICTICIA',compressorGas:''},
     {...base,id:'desconhecida',codigo:'Não sei',compressorGas:'Não informado'},
     {...base,id:'desativada',codigo:'ARQUIVADA',desativada:true}
   ];
   irPara('chopeiras');
  });
  let downloads=0;pg.on('download',()=>downloads++);
  const antes=await pg.evaluate(()=>JSON.stringify([CLIENTES,CHOPEIRAS,__LOJA]));
  const lerCsv=async()=>{const e=pg.waitForEvent('download');await pg.getByRole('button',{name:'Baixar checklist CSV'}).click();const d=await e;return {nome:d.suggestedFilename(),csv:fs.readFileSync(await d.path(),'utf8')};};
  const lista=pg.locator('#listaChopeiras'),filtro=pg.locator('#filtroFichas'),busca=pg.locator('#buscaChopeiras');
  assert.equal(await lista.locator('.reg').count(),40);assert((await pg.locator('#resumoChecklistFichas').innerText()).includes('53 ficha'));
  await filtro.selectOption('identidade');assert.equal(await lista.locator('.reg').count(),5);
  assert((await lista.innerText()).includes('Empresa não encontrada no cadastro carregado'));assert((await lista.innerText()).includes('Etiqueta a confirmar'));
  assert.equal(await lista.locator('.reg').filter({hasText:'Etiqueta repetida nesta empresa'}).count(),2);
  assert(!(await lista.innerText()).includes('outraEmpresa'));
  await filtro.selectOption('pendentes');assert((await pg.locator('#resumoChecklistFichas').innerText()).includes('51 ficha'));
  assert.equal(await lista.locator('.reg').count(),40);
  await pg.getByRole('group',{name:'Paginação — acima'}).getByRole('button',{name:'Próxima'}).click();
  assert.equal(await lista.locator('.reg').count(),11);
  assert.equal(downloads,0);
  const min=await lerCsv();assert(min.nome.includes('GIBA_Checklist_fichas_'));
  assert.equal(min.csv.trim().split(/\r?\n/).length,52);
  assert(min.csv.includes('"0069"'));assert(min.csv.includes('"\' =FORMULA-FICTICIA"'));
  assert(min.csv.includes('Modelo no resumo do compressor a confirmar'));assert(min.csv.includes('Gás no resumo do compressor não informado'));
  assert(!/NOME-PRIVADO|CONTATO-PRIVADO|ENDERECO-PRIVADO|FOTO-PRIVADA|OBS-PRIVADA|REF-PRIVADA|SERIE-PRIVADA|123456\.78|ARQUIVADA/.test(min.csv));
  assert(min.csv.includes('Conferido em campo (preencher)'));assert(min.csv.includes('Quantidade de séries de componentes registradas'));
  await pg.locator('#checkClientesFicha').check();await pg.locator('#checkSeriesFicha').check();
  const detalhado=await lerCsv();assert.equal(detalhado.csv.trim().split(/\r?\n/).length,52);
  assert(detalhado.csv.includes('"\' =NOME-PRIVADO-A"'));assert(detalhado.csv.includes('REF-PRIVADA-0'));assert(detalhado.csv.includes('Compressor: SERIE-PRIVADA-A'));assert(!/CONTATO-PRIVADO|ENDERECO-PRIVADO|FOTO-PRIVADA|OBS-PRIVADA|123456\.78/.test(detalhado.csv));
  assert(!(await pg.locator('#checkClientesFicha').isChecked()));assert(!(await pg.locator('#checkSeriesFicha').isChecked()));
  await pg.locator('#checkClientesFicha').check();await busca.fill('FORMULA-FICTICIA');assert(!(await pg.locator('#checkClientesFicha').isChecked()));
  assert((await pg.locator('#resumoChecklistFichas').innerText()).includes('1 ficha'));assert.equal((await lerCsv()).csv.trim().split(/\r?\n/).length,2);
  await busca.fill('NAO-EXISTE');const n=downloads;await pg.getByRole('button',{name:'Baixar checklist CSV'}).click();assert.equal(downloads,n);
  await busca.fill('');await filtro.selectOption('desativadas');assert.equal(await lista.locator('.reg').count(),1);assert((await lerCsv()).csv.includes('ARQUIVADA'));
  await filtro.selectOption('todas');
  for(const w of [320,390]){await pg.setViewportSize({width:w,height:800});assert(await pg.evaluate(w=>document.documentElement.scrollWidth<=w,w));}
  assert.equal(await pg.evaluate(()=>JSON.stringify([CLIENTES,CHOPEIRAS,__LOJA])),antes);
  await pg.evaluate(()=>{$('authGate').style.display='block';baixarChecklistFichas();});assert.equal(downloads,4); // min, detalhado, filtro, desativada = quatro; nenhuma automática
  await pg.evaluate(()=>{$('authGate').style.display='none';EU={...EU,admin:false,clienteId:'c2',uid:'cliente-ficticio'};irPara('chopeiras');baixarChecklistFichas();});
  assert.equal(await pg.getByRole('button',{name:'Baixar checklist CSV'}).count(),0);
  assert.equal(await lista.locator('.reg').count(),1);assert.equal(downloads,4);
  console.log('Checklist: filtro integral, identidade faltante/duplicada, campos ausentes/desconhecidos, opt-in e reset, CSV seguro e escopo, mobile 320/390, nenhum registro modificado.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
