const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  let remotas=0;
  await pg.route(/imagem-ficticia\.test/,r=>{remotas++;return r.abort();});
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  const id='Identificação "aspas" \'apóstrofo\' <texto> & barra\\';
  await pg.evaluate(id=>{
   const cv=document.createElement('canvas');cv.width=8;cv.height=8;cv.getContext('2d').fillRect(0,0,8,8);
   const png=cv.toDataURL('image/png'),jpeg=cv.toDataURL('image/jpeg');
   const remota='https://imagem-ficticia.test/miniatura';
   __LOJA.clientes={c1:{nomeFantasia:'Empresa pontuação'},c2:{nomeFantasia:'Outra empresa'}};
   __LOJA.chopeiras={[id]:{codigo:'PONTUAÇÃO',clienteId:'c1',thumb:png},
     fora:{codigo:'OUTRA',clienteId:'c2',thumb:remota,fotoId:'fRemota'},invalida:{codigo:'INVÁLIDA',clienteId:'c1',thumb:'data:image/png;base64,QUJDRA=='}};
   __LOJA.ordens={[id]:{numero:'OS-PONTUAÇÃO',clienteId:'c1',chopeiraId:id,chopeiraCodigo:'PONTUAÇÃO',status:'aberto',historico:[],fotos:[],thumb:jpeg},
     fora:{numero:'OS-FORA',clienteId:'c2',chopeiraId:'fora',status:'aberto',historico:[],fotos:[],thumb:remota}};
   __LOJA.fotos={fRemota:{clienteId:'c2',dataUrl:remota}};__salvarLoja();
  },id);
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>irPara('chopeiras'));
  assert.equal(await pg.locator('#listaChopeiras img').count(),1);
  const alvo=pg.locator('button[onclick="verChopeiraId(this.dataset.id)"]').filter({hasText:'Abrir'});
  const botoes=await alvo.all();
  let achou=false;
  for(const botao of botoes)if(await botao.getAttribute('data-id')===id){await botao.focus();await pg.keyboard.press('Enter');achou=true;break;}
  assert(achou);assert.equal(await pg.evaluate(()=>editando.id),id);
  await pg.evaluate(()=>{editando=null;verChopeiraId('fora');});
  await pg.waitForSelector('#fotoIndisponivel0');assert.equal(await pg.locator('#fotoGrande0').getAttribute('src'),null);
  await pg.evaluate(()=>{editando=null;irPara('chamados');});
  assert.equal(await pg.locator('#listaChamados img').count(),1);
  const ordens=await pg.locator('button[onclick="abrirOrdem(this.dataset.id)"]').all();
  for(const botao of ordens)if(await botao.getAttribute('data-id')===id){await botao.click();break;}
  assert.equal(await pg.evaluate(()=>editando.id),id);
  const a=await pg.evaluate(id=>{
   const d=document.createElement('div');d.innerHTML=cartaoUsuario({uid:id,email:'ficticio@example.test',clienteId:'c1'},true);
   const s=d.querySelector('select'),botao=d.querySelector('button');
   return [s.dataset.id,s.id,s.value,botao.dataset.id,d.querySelectorAll('texto').length];
  },id);
  assert.deepEqual(a,[id,'vinc_'+id,'c1',id,0]);
  await pg.evaluate(id=>{
   EU={...EU,admin:false,uid:'cliente-ficticio',clienteId:'c1'};editando=null;
   verChopeiraId('fora');editarChopeira(id);editarCliente('c1');editarPeca(id);
  },id);
  assert.equal(await pg.evaluate(()=>editando),null);assert.equal(remotas,0);
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.fotos).length),1);
  console.log('DOM: IDs literais, foco/Enter, conta e JPEG/PNG locais; nenhuma URL remota requisitada (390px).');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
