const assert=require('node:assert/strict');
const fs=require('fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  pg.on('dialog',d=>d.accept());
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
   __LOJA.clientes={c1:{tipoPessoa:'juridica',cnpj:'11222333000181',cpf:'00000000000',razaoSocial:'Empresa fictícia',nomeFantasia:'Fixture',emailsAutorizados:['fixture@example.invalid']},
      c2:{tipoPessoa:'juridica',nomeFantasia:'Outra',historicoIdentificacao:[{antes:{cpf:'11144477735'}}]}};
   __LOJA.usuarios.u2={nome:'Cliente',email:'fixture@example.invalid',ativo:true,clienteId:'c1',papel:'cliente'};
   __LOJA.convites={'fixture@example.invalid':{clienteId:'c1'}};
   __LOJA.chopeiras={h1:{clienteId:'c1',codigo:'FIC-01'}};
   __LOJA.ordens={o1:{clienteId:'c1',chopeiraId:'h1',status:'entregue'}};
   __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{irPara('clientes');novoCliente();});
  await pg.fill('#f_cnpj','11222333000181');await pg.fill('#f_razao','Rascunho PJ');
  await pg.fill('#f_endereco','Endereço sintético');await pg.fill('#f_cidade','Cidade fictícia');
  await pg.fill('#f_contato','Contato fictício');await pg.fill('#f_obs','Observações de teste');
  await pg.fill('#f_email_novo','pendente@example.invalid');
  await pg.check('input[name="tipo"][value="fisica"]');await pg.fill('#f_nome','Rascunho PF');await pg.fill('#f_cpf','52998224725');
  for(const [id,v] of [['#f_endereco','Endereço sintético'],['#f_cidade','Cidade fictícia'],['#f_contato','Contato fictício'],['#f_obs','Observações de teste'],['#f_email_novo','pendente@example.invalid']])assert.equal(await pg.locator(id).inputValue(),v);
  await pg.check('input[name="tipo"][value="juridica"]');assert.equal(await pg.locator('#f_razao').inputValue(),'Rascunho PJ');assert.equal(await pg.locator('#f_cnpj').inputValue(),'11.222.333/0001-81');
  await pg.check('input[name="tipo"][value="fisica"]');assert.equal(await pg.locator('#f_nome').inputValue(),'Rascunho PF');assert.equal(await pg.locator('#f_cpf').inputValue(),'529.982.247-25');
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.clientes).length),2);
  await pg.evaluate(()=>editarCliente('c1'));
  assert(await pg.locator('#f_cnpj').isDisabled());assert(await pg.locator('input[name="tipo"][value="fisica"]').isDisabled());
  const inicial=await pg.evaluate(()=>JSON.stringify(__LOJA.clientes.c1));
  await pg.evaluate(()=>$('f_cnpj').value='99999999999999');await pg.click('#btSalvar');
  assert((await pg.textContent('#toast')).includes('Identificação protegida'));assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.clientes.c1)),inicial);
  await pg.evaluate(()=>editarCliente('c1'));await pg.click('button:has-text("Corrigir identificação")');
  await pg.check('input[name="tipo"][value="fisica"]');await pg.fill('#f_nome','Pessoa fictícia');
  await pg.fill('#f_cpf','11144477735');await pg.selectOption('#ident_motivo',{label:'Tipo cadastrado incorretamente'});
  await pg.click('#btSalvar');await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('histórico de outra empresa'));
  await pg.fill('#f_cpf','52998224725');await pg.fill('#f_email_novo','nova@example.invalid');await pg.click('#f_emails_lista button:has-text("Liberar")');
  await pg.click('#btSalvar');await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('separadamente'));
  await pg.locator('button[onclick="removerEmail(1)"]').click();
  const outros=await pg.evaluate(()=>JSON.stringify({u:__LOJA.usuarios.u2,v:__LOJA.convites,o:__LOJA.ordens,h:__LOJA.chopeiras}));
  await pg.evaluate(()=>__modoLote='rejeitar');await pg.click('#btSalvar');await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('falha sintética'));
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.clientes.c1)),inicial);
  await pg.click('#btSalvar');await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('confirmados pelo servidor'));
  const salvo=await pg.evaluate(()=>__LOJA.clientes.c1);
  assert.equal(salvo.tipoPessoa,'fisica');assert.equal(salvo.cpf,'52998224725');assert.equal(salvo.cnpj,'');
  assert.equal(salvo.historicoIdentificacao[0].antes.cnpj,'11222333000181');
  assert.equal(salvo.historicoIdentificacao[0].antes.cpf,'00000000000');
  assert.equal(await pg.evaluate(()=>JSON.stringify({u:__LOJA.usuarios.u2,v:__LOJA.convites,o:__LOJA.ordens,h:__LOJA.chopeiras})),outros);
  assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('Rascunho preservado, identificação bloqueada, correção explícita e histórico legado, colisão e separação de convites, vínculos intactos.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
