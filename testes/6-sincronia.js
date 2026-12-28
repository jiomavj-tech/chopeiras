/* Simula apenas promessas de escrita; não grava dados reais nem usa Firebase. */
const assert = require('node:assert/strict');
const fs = require('fs');
const {chromium} = require(process.env.PLAYWRIGHT || 'playwright');
(async()=>{
  const b = await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
  try{
    const pg = await b.newPage({viewport:{width:390,height:844}});
    await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
    await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
    await pg.goto(process.env.URL_TESTE);
    await pg.waitForSelector('#nav button');
    const faixa = pg.locator('#faixaRede');
    await pg.waitForFunction(()=>SINCRONIA.pendentes===0);
    await pg.evaluate(()=>{seguirSincronia(new Promise(r=>{window.__confirmarTeste=r;}));});
    assert(await faixa.isVisible(),'faixa de confirmação realmente visível com CSS');
    assert((await faixa.innerText()).includes('aguarda confirmação do servidor'));
    await pg.evaluate(()=>window.__confirmarTeste());
    await pg.waitForFunction(()=>document.querySelector('#faixaRede').style.display==='none');
    await pg.evaluate(()=>{
      Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false});
      PERSISTENCIA='indisponivel';
      seguirSincronia(new Promise((r,j)=>{window.__recusarTeste=j;}));
      window.dispatchEvent(new Event('offline'));
    });
    assert((await faixa.innerText()).includes('Armazenamento offline não confirmado'));
    await pg.evaluate(()=>window.__recusarTeste(new Error('segredo-teste-nunca-guardar')));
    await pg.waitForFunction(()=>document.querySelector('#faixaRede').textContent.includes('gravação não foi confirmada'));
    const texto=await faixa.innerText();
    assert(texto.includes('Confira o registro'));
    assert(!texto.includes('segredo-teste'));
    assert(!await pg.evaluate(()=>JSON.stringify(sessionStorage).includes('segredo-teste')));
    await pg.evaluate(()=>{
      Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true});
      window.dispatchEvent(new Event('online'));
    });
    assert((await faixa.innerText()).includes('gravação não foi confirmada'));
    await pg.reload();
    await pg.waitForSelector('#nav button');
    assert((await faixa.innerText()).includes('gravação não foi confirmada'),'aviso sobrevive recarga');
    await faixa.getByRole('button',{name:'Já conferi'}).click();
    await pg.waitForFunction(()=>SINCRONIA.falhas===0);
    await pg.evaluate(()=>seguirSincronia(new Promise(()=>{})));
    await pg.reload();
    await pg.waitForSelector('#nav button');
    assert((await faixa.innerText()).includes('sem confirmação ao recarregar'));
    await pg.evaluate(()=>ativarSincroniaUsuario('outro-usuario-de-teste'));
    assert(!await faixa.isVisible(),'outra conta não recebe aviso');
    await pg.evaluate(()=>ativarSincroniaUsuario('u1'));
    assert((await faixa.innerText()).includes('sem confirmação ao recarregar'),'aviso continua na conta original');
    await faixa.getByRole('button',{name:'Já conferi'}).click();
    await pg.waitForFunction(()=>document.querySelector('#faixaRede').style.display==='none');
    console.log('Sincronia: fila, confirmação, rejeição offline, recarga, isolamento por conta e revisão manual aprovados (390px).');
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
