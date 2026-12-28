const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
  try{
    const pg=await b.newPage({viewport:{width:390,height:844}});
    await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
    await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)|wa\.me/,r=>r.abort());
    await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
    await pg.evaluate(()=>{
      irPara('avulsos');novoOrcAvulso();
      window.__pdfs=[];window.__links=[];
      baixarPDF=async(paginas,dados,nome)=>{
        const blob=escreverPDF(paginas,[],dados);
        const bytes=Array.from(new Uint8Array(await blob.arrayBuffer()));
        __pdfs.push({nome,bytes});
      };
      window.open=url=>{__links.push(url);};
    });
    await pg.locator('#av_nome').fill('Cliente fictício');
    await pg.locator('#av_tel').fill('48999999999');
    const item=pg.locator('.itemOrc').first().locator('input');
    await item.nth(0).fill('Linha fictícia');
    const gerar=pg.locator('button:has-text("Gerar PDF")'),whats=pg.locator('button:has-text("Mandar no WhatsApp")');
    async function bloqueado(){
      await gerar.click();await whats.click();
      assert.deepEqual(await pg.evaluate(()=>[__pdfs.length,__links.length]),[0,0]);
    }
    await bloqueado(); // valor ausente
    await item.nth(2).fill('abc10');await bloqueado();
    await item.nth(2).fill('0,001');await bloqueado();
    await item.nth(2).fill('0,01');await item.nth(1).fill('-1');await bloqueado();
    await item.nth(1).fill('0,5');
    await pg.locator('button:has-text("+ Item")').click();
    const segundo=pg.locator('.itemOrc').nth(1).locator('input');
    await segundo.nth(1).fill('0,5');await segundo.nth(2).fill('0,01');
    await bloqueado(); // descrição ausente não é omitida
    await segundo.nth(0).fill('Segunda linha fictícia');
    assert((await pg.locator('#somaAvulso').innerText()).includes('0,02'));
    await pg.locator('input[oninput="editando.dados.validadeDias=this.value"]').fill('0');
    await bloqueado();
    await pg.locator('input[oninput="editando.dados.validadeDias=this.value"]').fill('15');
    await gerar.click();
    await pg.waitForFunction(()=>__pdfs.length===1);
    await whats.click();await pg.waitForSelector("#previaMensagem");
    assert.equal(await pg.evaluate(()=>__links.length),0);
    await pg.getByRole("button",{name:"Abrir WhatsApp",exact:true}).click();
    const saidas=await pg.evaluate(()=>({pdf:__pdfs[0],link:__links[0]}));
    const bytes=Buffer.from(saidas.pdf.bytes),pdf=bytes.toString('latin1');
    assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
    assert(pdf.includes('%%EOF'));
    assert((pdf.match(/0,01/g)||[]).length>=2);
    assert(pdf.includes('0,02'));
    assert(decodeURIComponent(saidas.link).includes('0,02'));
    await segundo.nth(2).fill('0'); // zero explicitamente indicado
    assert((await pg.locator('#somaAvulso').innerText()).includes('0,01'));
    // Guard de renderização também bloqueia total manipulado.
    assert(await pg.evaluate(()=>{
      try{montarAvulso({titulo:'Teste',cliente:{nome:'Teste'},itens:[{descricao:'A',qtd:1,valorUnit:3}],total:99,dataEmissao:'01/01/2027'});return false;}
      catch(e){return e.message.includes('não conferem');}
    }));
    await pg.evaluate(()=>{novaVisita();editando.dados.nome='Cliente fictício';editando.dados.itens[0]={equipamento:'TESTE',detalhe:'Relatório de teste'};formVisita();});
    await pg.locator('button:has-text("Gerar PDF")').click();await pg.waitForFunction(()=>__pdfs.length===2);
    const visita=await pg.evaluate(()=>__pdfs[1]);
    assert(Buffer.from(visita.bytes).toString('latin1').includes('%%EOF'));
    assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.ordens||{}).length),0);
    assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.pecas||{}).length),0);
    console.log('Avulso: PDF real sintético, WhatsApp interceptado, centavos, validação e relatório de visita preservado (390px).');
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
