/* Apenas três PNG sintéticos de 1x1 e banco de mentira. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const png=s=>'data:image/png;base64,'+s;
const vermelha=png('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==');
const verde=png('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNg+M/wHwAEAQH/cetH5QAAAABJRU5ErkJggg==');
const azul=png('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYPj/HwADAgH/5ncLrgAAAABJRU5ErkJggg==');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
  try{
    const pg=await b.newPage({viewport:{width:390,height:844}});
    await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
    await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
    await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
    await pg.evaluate(({vermelha,verde,azul})=>{
      __LOJA.clientes={c1:{nomeFantasia:'Cliente sintético'}};
      __LOJA.chopeiras={
        h1:{codigo:'A-TESTE',clienteId:'c1',fotoId:'fLegado',fotos:['fGaleria'],thumb:vermelha},
        h2:{codigo:'B-TESTE',clienteId:'c1',fotoId:'fB',thumb:azul},
        h3:{codigo:'C-TESTE',clienteId:'c1',fotoId:'refOrfa'}
      };
      __LOJA.fotos={
        fLegado:{clienteId:'c1',dataUrl:vermelha},fGaleria:{clienteId:'c1',dataUrl:verde},fB:{clienteId:'c1',dataUrl:azul}
      };
      __salvarLoja();
    },{vermelha,verde,azul});
    await pg.reload();await pg.waitForSelector('#nav button');
    await pg.evaluate(()=>{irPara('chopeiras');editarChopeira('h1');window.__bancoFotos=db;});
    await pg.evaluate(({azul})=>{
      editando.novaFoto=azul;editando.novaThumb=azul;
      db={collection(n){
        const col=__bancoFotos.collection(n);
        if(n!=='chopeiras') return col;
        return {...col,doc:id=>({...col.doc(id),update:()=>Promise.reject(new Error('falha sintética'))})};
      }};
    },{azul});
    await pg.evaluate(()=>salvarChopeira());
    const falha=await pg.evaluate(()=>({maquina:__LOJA.chopeiras.h1,ids:Object.keys(__LOJA.fotos),nova:editando.fotoEnviada}));
    assert.equal(falha.maquina.fotoId,'fLegado');
    assert.deepEqual(falha.maquina.fotos,['fGaleria']);
    assert(falha.ids.includes('fLegado') && falha.ids.includes('fGaleria') && falha.ids.includes(falha.nova));
    assert.equal(falha.ids.length,4,'nova foto sem vínculo preservada para conferência');
    await pg.evaluate(async()=>{db=__bancoFotos;await salvarChopeira();});
    const ok=await pg.evaluate(()=>({maquina:__LOJA.chopeiras.h1,ids:Object.keys(__LOJA.fotos),lista:fotosDa(__LOJA.chopeiras.h1)}));
    assert.equal(ok.maquina.fotoId,'fLegado');
    assert.equal(ok.maquina.thumb,vermelha);
    assert.deepEqual(ok.lista,['fLegado','fGaleria',falha.nova]);
    assert.equal(ok.ids.length,4,'repetição conferida reutiliza nova foto');
    // Leitura de galeria atrasada não injeta imagem da ficha A na B.
    await pg.evaluate(()=>{
      const original=__bancoFotos;
      db={collection(n){
        const c=original.collection(n);if(n!=='fotos')return c;
        return {...c,doc(id){const d=c.doc(id);if(id!=='fLegado')return d;
          return {...d,get:()=>new Promise(r=>window.__liberarFoto=async()=>r(await d.get()))};
        }};
      }};
      verChopeiraId('h1');verChopeiraId('h2');
    });
    await pg.waitForFunction(v=>document.querySelector('#fotoGrande0').src===v,azul);
    await pg.evaluate(async()=>{await window.__liberarFoto();});
    assert.equal(await pg.locator('#fotoGrande0').getAttribute('src'),azul);
    // Mesmo para a prévia de edição.
    await pg.evaluate(()=>{editarChopeira('h1');editarChopeira('h2');});
    await pg.waitForFunction(v=>document.querySelector('#previa').src===v,azul);
    await pg.evaluate(async()=>{await window.__liberarFoto();});
    assert.equal(await pg.locator('#previa').getAttribute('src'),azul);
    // Redução que termina depois de trocar de ficha não muda seleção de B.
    await pg.evaluate(({verde})=>{
      let primeira=true;
      reduzirImagem=()=>primeira?(primeira=false,new Promise(r=>window.__liberarReducao=()=>r(verde))):Promise.resolve(verde);
      editarChopeira('h1');
      window.__red=pegarFoto({files:[{}]});
      editarChopeira('h2');
    },{verde});
    await pg.evaluate(async()=>{window.__liberarReducao();await window.__red;});
    assert.equal(await pg.evaluate(()=>editando.novaFoto),null);
    // Referência antiga órfã permanece; não procura nem apaga outras fotos.
    await pg.evaluate(()=>{db=__bancoFotos;verChopeiraId('h3');});
    await pg.waitForSelector('#fotoIndisponivel0');
    assert((await pg.locator('#fotoIndisponivel0').innerText()).includes('referência preservada'));
    assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h3.fotoId),'refOrfa');
    assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.fotos).length),4);
    console.log('Fotos: falha, retry, referência legada e órfã, galeria, capa e navegação assíncrona aprovadas (390px).');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
