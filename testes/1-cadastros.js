/* Entrega 1: portão de acesso, empresas e chopeiras.

   Roda por `node testes/rodar.js`, que levanta o servidor antes.
   O Firestore é de mentira e o SDK verdadeiro é barrado: o que se
   testa aqui é o aplicativo, não o Google. */
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const fs = require('fs');
const BASE = __dirname;
const fake = fs.readFileSync(BASE + '/firestore-de-mentira.js', 'utf8');

const erros = [];
const passos = [];
function ok(t){ passos.push('  ok   ' + t); }
function falha(t){ passos.push('  FALHA ' + t); erros.push(t); }

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  const pg = await b.newPage({ viewport: { width: 412, height: 900 } });

  /* o SDK real e o service worker são barrados de propósito neste teste:
     as falhas de rede que eles geram não são erro do aplicativo. */
  /* ERR_CERT_AUTHORITY_INVALID: em máquina atrás de proxy com certificado
     próprio, o Chromium recusa os scripts de fora. A página em teste vem
     por http do 127.0.0.1, então este erro nunca é do aplicativo. */
  const ruido = /gstatic|ERR_TUNNEL|ERR_CERT_AUTHORITY_INVALID|ERR_FAILED|sw\.js|service worker|A bad HTTP response code/i;
  pg.on('console', m => {
    if (m.type() === 'error' && !ruido.test(m.text())) erros.push('console: ' + m.text());
  });
  pg.on('pageerror', e => erros.push('pageerror: ' + e.message));

  await pg.addInitScript(fake);
  /* Barrar TUDO o que é de fora: o que se testa aqui é o aplicativo, não
     o Google. Em expressão regular, e não no glob que estava aqui antes:
     aquele padrão pedia uma barra logo antes de "gstatic.com", e no
     endereço verdadeiro o que vem antes é "www.", com ponto. Nunca casou.
     As suítes passaram meses a depender de a rede estar quebrada — quando
     o ambiente ganhou saída para a internet, o SDK verdadeiro carregou
     por cima do de mentira e as quatro caíram de uma vez, sem nada ter
     mudado no aplicativo. */
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com/,
                 r => r.abort());
  await pg.route(/\/sw\.js(\?|$)/, r => r.abort());

  await pg.goto(process.env.URL_TESTE || 'http://127.0.0.1:8199/index.html');
  await pg.waitForSelector('#nav button', { timeout: 8000 });

  // ── 1. o portão deixou o admin passar e montou a navegação de admin
  const abas = await pg.$$eval('#nav button', bs => bs.map(b => b.textContent));
  abas.join('|') === 'Semana|Chamados|Chopeiras|Clientes|Peças|Avulsos|Acessos'
    ? ok('portão liberou o admin e montou as 7 abas') : falha('abas erradas: ' + abas.join('|'));

  // ── 2. cadastrar uma empresa, com CNPJ que confere
  await pg.click('#nav_clientes');
  await pg.waitForTimeout(200);
  await pg.click('button:has-text("+ Nova empresa")');
  await pg.fill('#f_cnpj', '11222333000181');
  const aviso = await pg.textContent('#cnpjAviso');
  aviso.includes('confere') ? ok('CNPJ válido reconhecido') : falha('CNPJ válido recusado: ' + aviso);

  await pg.fill('#f_cnpj', '11222333000180');
  const aviso2 = await pg.textContent('#cnpjAviso');
  aviso2.includes('não bate') ? ok('CNPJ com dígito errado barrado') : falha('CNPJ inválido passou: ' + aviso2);

  await pg.fill('#f_cnpj', '11222333000181');
  await pg.fill('#f_razao', 'Bar do Zé Comércio de Bebidas Ltda');
  await pg.fill('#f_fantasia', 'Bar do Zé');
  await pg.fill('#f_cidade', 'Florianópolis');
  await pg.fill('#f_uf', 'sc');
  await pg.fill('#f_whats', '48 99999-1234');
  /* Os e-mails deixaram de ser uma caixa de texto solta: agora cada um
     entra pelo botão Liberar e aparece na lista, com o duplicado barrado. */
  for(const e of ['ze@bardoze.com.br', 'GERENTE@bardoze.com.br']){
    await pg.fill('#f_email_novo', e);
    await pg.click('button:has-text("Liberar")');
    await pg.waitForTimeout(120);
  }
  const naLista = await pg.$$eval('#f_emails_lista div', ns =>
    ns.map(n => n.textContent).filter(t => t.includes('@')).length);
  naLista >= 2 ? ok('dois e-mails liberados na lista')
               : falha('e-mails na lista: ' + naLista);
  pg.once('dialog',d=>d.accept());
  await pg.click('#btSalvar');
  await pg.waitForSelector('.reg .nm', { timeout: 5000 });

  const cnpjMostrado = await pg.textContent('.reg .dt.mono');
  cnpjMostrado.trim() === '11.222.333/0001-81'
    ? ok('CNPJ gravado só com dígitos e exibido com máscara') : falha('máscara: ' + cnpjMostrado);

  // ── 3. os convites nasceram junto, em minúsculas, um por e-mail
  const convites = await pg.evaluate(() => Object.keys(window.__LOJA.convites || {}));
  (convites.length === 2 && convites.includes('ze@bardoze.com.br') && convites.includes('gerente@bardoze.com.br'))
    ? ok('convites criados em minúsculas: ' + convites.join(', '))
    : falha('convites errados: ' + JSON.stringify(convites));

  // ── 4. CNPJ repetido em outra empresa é recusado
  await pg.click('button:has-text("+ Nova empresa")');
  await pg.fill('#f_cnpj', '11222333000181');
  await pg.fill('#f_fantasia', 'Outro Bar');
  await pg.click('#btSalvar');
  await pg.waitForTimeout(400);
  const t1 = await pg.textContent('#toast');
  t1.includes('já está em') ? ok('CNPJ repetido recusado') : falha('repetido passou: ' + t1);
  await pg.click('button:has-text("Cancelar")');

  // ── 5. cadastrar uma chopeira ligada à empresa
  await pg.click('#nav_chopeiras');
  await pg.click('button:has-text("+ Nova chopeira")');
  await pg.fill('#c_codigo', 'CH-014');
  await pg.selectOption('#c_cliente', { index: 1 });
  await pg.fill('#c_local', 'balcão da frente');
  await pg.fill('#c_marca', 'Beertec');
  await pg.fill('#c_modelo', 'BT-2T');
  await pg.selectOption('#c_tipo', 'Banco de gelo');
  await pg.fill('#c_torneiras', '2');
  await pg.fill('#c_cmarca', 'Embraco');
  await pg.fill('#c_cgas', 'R134a');
  await pg.click('#btSalvarCho');
  await pg.waitForSelector('.reg .nm.mono', { timeout: 5000 });
  const cod = await pg.textContent('.reg .nm.mono');
  cod.trim() === 'CH-014' ? ok('chopeira cadastrada e listada') : falha('lista: ' + cod);

  // ── 6. número repetido é recusado
  await pg.click('button:has-text("+ Nova chopeira")');
  await pg.fill('#c_codigo', 'ch-014');
  await pg.selectOption('#c_cliente', { index: 1 });
  await pg.click('#btSalvarCho');
  await pg.waitForTimeout(400);
  const t2 = await pg.textContent('#toast');
  t2.includes('Já existe') ? ok('número de chopeira repetido recusado (sem ligar a maiúscula)')
                           : falha('repetida passou: ' + t2);
  await pg.click('button:has-text("Cancelar")');

  // ── 7. chopeira sem empresa é recusada
  await pg.click('button:has-text("+ Nova chopeira")');
  await pg.fill('#c_codigo', 'CH-999');
  await pg.selectOption('#c_cliente', '');
  await pg.click('#btSalvarCho');
  await pg.waitForTimeout(400);
  const t3 = await pg.textContent('#toast');
  t3.includes('Escolha de qual empresa') ? ok('chopeira sem empresa recusada') : falha('passou: ' + t3);
  await pg.click('button:has-text("Cancelar")');

  // ── 7b. importar uma lista inteira de equipamentos
  /* Cadastrar vinte máquinas uma a uma é onde se erra a etiqueta. Esta
     tela recebe a lista pronta — e o que ela deixar passar vai direto
     para o cadastro, por isso o teste conferir também o que ela RECUSA. */
  await pg.click('button:has-text("Importar lista")');
  await pg.waitForSelector('#imp_texto');

  await pg.fill('#imp_texto', 'isto não é json');
  await pg.click('button:has-text("Conferir")');
  await pg.waitForTimeout(300);
  let tela = await pg.textContent('#tela');
  (tela.includes('JSON') && tela.includes('Nada foi gravado'))
    ? ok('lista inválida é recusada antes de gravar qualquer coisa')
    : falha('recusa da lista inválida: ' + tela.slice(0, 160));

  const lista = JSON.stringify({equipamentos: [
    {codigo:'0069', marca:'Trink Bier', modelo:'Gel Chopp / Aquagel 3L',
     compressorMarca:'Embraco', compressorModelo:'NE6211E', compressorGas:'R22',
     observacoes:'Importado do orçamento REV32, item C02.',
     componentes:[{tipo:'Compressor', marca:'Embraco', modelo:'NE6211E',serie:'000987'},
                  {tipo:'Gás refrigerante', modelo:'R22', spec:'3,700 kg'}]},
    {codigo:'ORC-C09', marca:'Chopeira preta Elgin', provisorio:true,
     observacoes:'SEM ETIQUETA. Número provisório.'},
    {codigo:'CH-014', marca:'Beertec'}       /* já existe: não pode duplicar */
  ]});
  // Código de série não é patrimônio; não cria outra máquina por engano.
  await pg.evaluate(()=>{const c=CHOPEIRAS.find(x=>x.codigo==='CH-014'); c.__componentesAntes=c.componentes; c.componentes=[{tipo:'Compressor',serie:'SYN-SERIE-1'}];});
  await pg.fill('#imp_texto', JSON.stringify({equipamentos:[{codigo:'SYN-SERIE-1',marca:'Teste'}]}));
  await pg.click('button:has-text("Conferir")');
  ((await pg.textContent('#tela')).includes('coincide com série de componente') && await pg.locator('#btImportarEq').count()===0)
    ? ok('código coincidente só com série não cria etiqueta nova') : falha('série virou etiqueta');
  await pg.evaluate(()=>{const c=CHOPEIRAS.find(x=>x.codigo==='CH-014'); c.componentes=c.__componentesAntes; delete c.__componentesAntes;});
  await pg.fill('#imp_texto', lista);
  await pg.click('button:has-text("Conferir")');
  await pg.waitForTimeout(400);
  tela = await pg.textContent('#tela');
  (tela.includes('2 equipamentos') && tela.includes('CH-014') && tela.includes('provisório'))
    ? ok('conferência mostra os 2 novos, o repetido de fora, e o provisório marcado')
    : falha('conferência: ' + tela.slice(0, 300));

  const antes = await pg.evaluate(() => Object.keys(window.__LOJA.chopeiras).length);

  /* Com mais de uma empresa cadastrada nenhuma vem escolhida, e o botão
     de gravar só existe depois de haver empresa. Escolher tem de
     redesenhar a tela — sem isso não aparecia botão nenhum, e quem tem
     duas empresas ficava sem saída. */
  await pg.evaluate(() => { CLIENTES.push({id:'c2', razaoSocial:'Outra Empresa',
    nomeFantasia:'Outra Empresa', cnpj:'11444777000161'}); });
  await pg.evaluate(() => { editando.dados.clienteId = ''; telaChopeiras(); });
  (await pg.locator('#btImportarEq').count()) === 0
    ? ok('sem empresa escolhida não há botão de gravar')
    : falha('botão apareceu sem empresa');
  await pg.selectOption('#imp_cliente', { label: 'Outra Empresa' });
  await pg.waitForTimeout(250);
  ((await pg.locator('#btImportarEq').count()) === 0 && (await pg.textContent('#tela')).includes('pertence a outra empresa'))
    ? ok('outra empresa com etiqueta existente é bloqueada')
    : falha('permitiu destinar lista à empresa errada');

  await pg.selectOption('#imp_cliente', { index: 1 });
  await pg.waitForTimeout(250);
  (await pg.locator('#btImportarEq').count()===1)
    ? ok('empresa certa refaz conferência e libera gravação') : falha('empresa certa bloqueada');
  // Editar após conferência invalida o botão, sem escrever nenhum cadastro.
  await pg.fill('#imp_texto', JSON.stringify({equipamentos:[{codigo:'ALTERADO-TESTE',marca:'X'}]}));
  (await pg.locator('#btImportarEq').count()===0 && (await pg.textContent('#tela')).includes('Texto alterado'))
    ? ok('texto modificado invalida prévia imediatamente') : falha('prévia antiga ainda ativa');
  await pg.evaluate(()=>gravarLista());
  (await pg.evaluate(()=>Object.keys(window.__LOJA.chopeiras).length)===antes)
    ? ok('chamada direta de gravar sem nova conferência não escreve') : falha('gravou prévia antiga');
  await pg.fill('#imp_texto', lista);
  await pg.click('button:has-text("Conferir")');
  // Simula mudança no cadastro carregado entre prévia e gravação.
  await pg.evaluate(()=>CHOPEIRAS.push({id:'duplicada-teste',codigo:'ch-014',clienteId:'c2'}));
  await pg.click('#btImportarEq');
  ((await pg.textContent('#tela')).includes('cadastro mudou') && await pg.evaluate(()=>Object.keys(window.__LOJA.chopeiras).length)===antes)
    ? ok('duplicata surgida após conferência bloqueia todas as escritas') : falha('gravou com cadastro alterado');
  await pg.click('button:has-text("Conferir")');
  ((await pg.textContent('#tela')).includes('mais de um cadastro') && await pg.locator('#btImportarEq').count()===0)
    ? ok('etiqueta duplicada armazenada não escolhe o primeiro cadastro') : falha('duplicata passou na prévia');
  await pg.evaluate(()=>{CHOPEIRAS=CHOPEIRAS.filter(x=>x.id!=='duplicada-teste');});
  await pg.click('button:has-text("Conferir")');
  await pg.click('#btImportarEq');
  await pg.waitForTimeout(900);
  const depoisImp = await pg.evaluate(() => Object.values(window.__LOJA.chopeiras));
  (depoisImp.length === antes + 2)
    ? ok('importou exatamente os 2 novos, sem duplicar o que já existia')
    : falha('tinha ' + antes + ', ficou com ' + depoisImp.length);

  const trink = depoisImp.find(c => c.codigo === '0069');
  (trink && trink.clienteId && trink.compressorModelo === 'NE6211E'
    && trink.componentes && trink.componentes.length === 2
    && trink.observacoes.includes('REV32'))
    ? ok('o equipamento chega com empresa, compressor, ficha técnica e a origem')
    : falha('importado: ' + JSON.stringify(trink).slice(0, 220));

  const prov = depoisImp.find(c => c.codigo === 'ORC-C09');
  (prov && prov.provisorio === true && !prov.compressorModelo)
    ? ok('o que o documento não sabia fica em branco, e o registro fica provisório')
    : falha('provisório: ' + JSON.stringify(prov).slice(0, 180));

  // ── 8. busca pelo número
  await pg.fill('.busca input', 'CH-014');
  await pg.waitForTimeout(200);
  let n = await pg.$$eval('.reg', r => r.length);
  n === 1 ? ok('busca encontra pelo número') : falha('busca achou ' + n);
  await pg.setViewportSize({width:390,height:844});
  await pg.fill('#buscaChopeiras','000987');
  ((await pg.locator('#listaChopeiras .reg').count())===1 &&
   (await pg.textContent('#listaChopeiras')).includes('Série do componente Compressor: 000987') &&
   (await pg.textContent('#listaChopeiras')).includes('0069') &&
   await pg.locator('#buscaChopeiras').evaluate(e=>document.activeElement===e))
    ? ok('busca de série preserva etiqueta e foco em 390px') : falha('busca de componente');
  await pg.fill('#buscaChopeiras','embraco 000987');
  (await pg.locator('#listaChopeiras .reg').count()===1)
    ? ok('busca combina marca e série') : falha('busca combinada de componente');
  (await pg.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
    ? ok('Chopeiras sem rolagem horizontal em 390px') : falha('overflow Chopeiras');
  await pg.setViewportSize({width:412,height:900});
  await pg.fill('.busca input', 'zzz');
  await pg.waitForTimeout(200);
  const vazio = await pg.textContent('.vazio');
  vazio.includes('Nada encontrado') ? ok('busca sem resultado avisa') : falha('vazio: ' + vazio);
  await pg.fill('.busca input', '');

  // ── 7c. acrescentar fotos a quem já está cadastrado
  /* O caso real: os equipamentos já foram cadastrados à mão, e as fotos
     vêm depois, de um documento. Só as fotos podem entrar — o resto do
     que já foi preenchido não se toca. */
  const FOTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==';
  await pg.click('button:has-text("Importar lista")');
  await pg.waitForSelector('#imp_texto');
  const antesValidacao=await pg.evaluate(()=>JSON.stringify(window.__LOJA));
  // Assinatura PNG correta, mas arquivo truncado: precisa falhar no decoder.
  await pg.fill('#imp_texto',JSON.stringify({equipamentos:[{codigo:'0069',fotos:['data:image/png;base64,iVBORw0KGgo=']}]}));
  await pg.click('button:has-text("Conferir")');
  await pg.waitForFunction(()=>document.querySelector('#imp_resultado').innerText.includes('não pôde ser aberta'));
  ((await pg.locator('#btImportarEq').count())===0 && await pg.evaluate(()=>JSON.stringify(window.__LOJA))===antesValidacao)
    ? ok('foto truncada de cabeçalho válido é recusada antes de gravar') : falha('decodificação inválida permitida');
  await pg.fill('#imp_texto',JSON.stringify({equipamentos:[{codigo:'0069',fotos:[FOTO]}]}));
  await pg.click('button:has-text("Conferir")');
  await pg.waitForSelector('#btImportarEq');
  // A carga do cadastro falhou depois da conferência.
  await pg.evaluate(()=>{window.__cargaAntesFoto=CARGA.estado; CARGA.estado='falha';});
  await pg.click('#btImportarEq');
  ((await pg.textContent('#imp_resultado')).includes('não carregou por completo') &&
   (await pg.locator('#btImportarEq').count())===0 && await pg.evaluate(()=>JSON.stringify(window.__LOJA))===antesValidacao)
    ? ok('carga falha após prévia impede importação e invalida botão') : falha('importou com carga falha');
  await pg.evaluate(()=>{CARGA.estado=window.__cargaAntesFoto;});
  await pg.fill('#imp_texto', JSON.stringify({equipamentos: [
    {codigo:'0069', fotos:[FOTO, FOTO, FOTO]},
    {codigo:'CH-014', fotos:[FOTO]}
  ]}));
  await pg.click('button:has-text("Conferir")');
  await pg.waitForTimeout(400);
  tela = await pg.textContent('#tela');
  (tela.includes('2 já cadastrados') && tela.includes('4 fotos'))
    ? ok('conferência entende que são só fotos para equipamento já cadastrado')
    : falha('conferência de fotos: ' + tela.slice(0, 260));

  const antesFotos = await pg.evaluate(() => Object.keys(window.__LOJA.fotos || {}).length);
  await pg.click('#btImportarEq');
  await pg.waitForTimeout(900);
  const depoisFotos = await pg.evaluate(() => ({
    fotos: Object.keys(window.__LOJA.fotos || {}).length,
    maquinas: Object.values(window.__LOJA.chopeiras)
  }));
  (depoisFotos.fotos === antesFotos + 4)
    ? ok('as 4 fotos foram guardadas, cada uma no seu documento')
    : falha('fotos guardadas: ' + antesFotos + ' → ' + depoisFotos.fotos);

  (await pg.evaluate((f)=>Object.values(window.__LOJA.fotos).filter(x=>x.dataUrl===f).length===4,FOTO))
    ? ok('fotos validadas guardam bytes originais, sem recompressão') : falha('foto importada alterada');
  const comFoto = depoisFotos.maquinas.find(c => c.codigo === '0069');
  (comFoto && comFoto.fotos && comFoto.fotos.length === 3 && comFoto.fotoId === comFoto.fotos[0]
    && comFoto.marca === 'Trink Bier' && comFoto.compressorModelo === 'NE6211E')
    ? ok('ficou com as 3 fotos e nada do que já estava preenchido mudou')
    : falha('depois das fotos: ' + JSON.stringify(comFoto).slice(0, 200));

  // importar as mesmas fotos de novo ACRESCENTA, não substitui
  await pg.click('button:has-text("Importar lista")');
  await pg.waitForSelector('#imp_texto');
  await pg.fill('#imp_texto', JSON.stringify({equipamentos: [{codigo:'0069', fotos:[FOTO]}]}));
  await pg.click('button:has-text("Conferir")');
  await pg.waitForTimeout(350);
  await pg.click('#btImportarEq');
  await pg.waitForTimeout(800);
  const acumulou = await pg.evaluate(() =>
    Object.values(window.__LOJA.chopeiras).find(c => c.codigo === '0069').fotos.length);
  acumulou === 4
    ? ok('foto nova acrescenta à galeria, não apaga as que já lá estavam')
    : falha('depois de acrescentar: ' + acumulou + ' fotos');

  // ── 7d. atualizar a ficha de quem já está cadastrado
  /* O caso real: a máquina já existe no cadastro e chega uma ficha nova,
     de outro levantamento. Só o que está em branco entra; o que já foi
     preenchido fica. */
  await pg.click('button:has-text("Importar lista")');
  await pg.waitForSelector('#imp_texto');
  await pg.fill('#imp_texto', JSON.stringify({equipamentos: [
    {codigo:'CH-014', marca:'OUTRA MARCA', modelo:'BT-2T', local:'depósito',
     compressorModelo:'NE6211E', observacoes:'Levantamento de dezembro.',
     componentes:[{tipo:'Pressostato de baixa (KP1)', marca:'Danfoss'}]}
  ]}));
  await pg.click('button:has-text("Conferir")');
  await pg.waitForTimeout(400);
  tela = await pg.textContent('#tela');
  (tela.includes('recebem ficha nova') || tela.includes('recebe ficha nova'))
    ? ok('conferência entende que é ficha nova para equipamento já cadastrado')
    : falha('conferência de atualização: ' + tela.slice(0, 280));
  (tela.includes('não mexo em') && tela.includes('marca'))
    ? ok('e avisa que não vai mexer na marca que já estava preenchida')
    : falha('não avisou do campo mantido: ' + tela.slice(0, 320));

  const antesUp = await pg.evaluate(() =>
    Object.values(window.__LOJA.chopeiras).find(c => c.codigo === 'CH-014'));
  await pg.click('#btImportarEq');
  await pg.waitForTimeout(900);
  const depoisUp = await pg.evaluate(() =>
    Object.values(window.__LOJA.chopeiras).find(c => c.codigo === 'CH-014'));

  (depoisUp.marca === 'Beertec' && depoisUp.local === 'balcão da frente')
    ? ok('o que já estava preenchido não foi trocado pela ficha nova')
    : falha('sobrescreveu: marca=' + depoisUp.marca + ' local=' + depoisUp.local);

  (depoisUp.compressorModelo === 'NE6211E' && antesUp.compressorModelo !== 'NE6211E')
    ? ok('o campo que estava em branco foi preenchido')
    : falha('não preencheu o compressor: ' + depoisUp.compressorModelo);

  (depoisUp.observacoes && depoisUp.observacoes.includes('Levantamento de dezembro')
    && (depoisUp.componentes || []).some(c => c.marca === 'Danfoss'))
    ? ok('observações emendadas e componente novo juntado à ficha')
    : falha('ficha depois: ' + JSON.stringify(depoisUp.componentes));

  // de novo: não há nada a fazer, e a tela diz isso
  await pg.click('button:has-text("Importar lista")');
  await pg.waitForSelector('#imp_texto');
  await pg.fill('#imp_texto', JSON.stringify({equipamentos: [
    {codigo:'CH-014', marca:'OUTRA MARCA', modelo:'BT-2T', local:'depósito',
     compressorModelo:'NE6211E', observacoes:'Levantamento de dezembro.',
     componentes:[{tipo:'Pressostato de baixa (KP1)', marca:'Danfoss'}]}
  ]}));
  await pg.click('button:has-text("Conferir")');
  await pg.waitForTimeout(400);
  tela = await pg.textContent('#tela');
  tela.includes('Não há nada a fazer')
    ? ok('importar a mesma ficha de novo não promete gravação que não muda nada')
    : falha('segunda vez: ' + tela.slice(0, 220));
  await pg.click('button:has-text("Sair sem gravar")');
  await pg.waitForTimeout(250);

  // ── 7e. abrir chamado já com o serviço feito
  /* Trabalho feito em campo, sem chamado aberto antes. Entra no estado
     em que o serviço realmente está, e o serviço vai junto — é dele que
     sai o laudo. */
  await pg.click('button:has-text("Importar lista")');
  await pg.waitForSelector('#imp_texto');
  await pg.fill('#imp_texto', JSON.stringify({chamados: [
    {ref:'teste-pressostato', chopeiraCodigo:'CH-014', status:'concluido',
     quando:'2026-12-04', problemaRelatado:'Pressostato travado.',
     servicos:[{tipo:'Outro', detalhe:'Pressostato destravado.'},
               {tipo:'Troca de peça',
                componente:{tipo:'Filtro secador', marca:'Danfoss', modelo:'DML 053'}}]}
  ]}));
  await pg.click('button:has-text("Conferir")');
  await pg.waitForTimeout(400);
  tela = await pg.textContent('#tela');
  (tela.includes('1 chamado') && tela.includes('Manutenção concluída')
    && tela.includes('Pressostato destravado'))
    ? ok('conferência mostra o chamado, o estado e o serviço antes de gravar')
    : falha('conferência do chamado: ' + tela.slice(0, 320));

  await pg.click('#btImportarEq');
  await pg.waitForTimeout(1000);
  const os = await pg.evaluate(() => Object.values(window.__LOJA.ordens || {})
    .find(o => o.refImportacao === 'teste-pressostato'));
  (os && os.status === 'concluido' && os.chopeiraCodigo === 'CH-014'
    && os.servicos.length === 2 && os.clienteId
    && os.numero && /^OS-/.test(os.numero))
    ? ok('chamado aberto com número, empresa, estado e os 2 serviços')
    : falha('ordem criada: ' + JSON.stringify(os && {s:os.status, n:os.numero,
        sv:(os.servicos||[]).length}));

  (os.historico.length === 2 && os.historico[0].status === 'aberto'
    && os.historico[1].status === 'concluido'
    && os.historico[0].nota.includes('não houve chamado aberto antes'))
    ? ok('o histórico diz que veio de registo de campo, sem inventar etapas')
    : falha('histórico: ' + JSON.stringify(os.historico));

  (os.abertoEm && os.abertoEm.__ts
    && new Date(os.abertoEm.__ts).toISOString().slice(0,10) === '2026-12-04')
    ? ok('a data do chamado é a do atendimento, não a da importação')
    : falha('data: ' + JSON.stringify(os.abertoEm));

  (os.naoLidoAdmin === false && os.naoLidoCliente === false)
    ? ok('registo do que já passou não acende aviso de não lido')
    : falha('avisos: ' + os.naoLidoAdmin + '/' + os.naoLidoCliente);

  const maqTroca = await pg.evaluate(() =>
    Object.values(window.__LOJA.chopeiras).find(c => c.codigo === 'CH-014'));
  !(maqTroca.componentes || []).some(c => c.modelo === 'DML 053') &&
    os.servicos.some(s=>s.componente?.modelo==='DML 053')
    ? ok('componente da OS histórica permanece na OS, sem inferir ficha atual')
    : falha('história alterou ficha atual ou perdeu evidência: ' + JSON.stringify(maqTroca.componentes));

  /* Máquina e chamado na mesma importação: a máquina ainda não está na
     lista em memória quando o chamado é gravado. Era descartado em
     silêncio — a conferência prometia o chamado e ele não aparecia. */
  await pg.click('button:has-text("Importar lista")');
  await pg.waitForSelector('#imp_texto');
  await pg.fill('#imp_texto', JSON.stringify({
    equipamentos:[{codigo:'JUNTO-1', marca:'Beertec'}],
    chamados:[{ref:'junto-1', chopeiraCodigo:'JUNTO-1', status:'entregue',
               quando:'2026-12-04', servicos:[{tipo:'Limpeza', detalhe:'Higienizada.'}]}]}));
  await pg.click('button:has-text("Conferir")');
  await pg.waitForTimeout(400);
  await pg.selectOption('#imp_cliente', { index: 1 });
  await pg.waitForTimeout(250);
  await pg.click('#btImportarEq');
  await pg.waitForTimeout(1000);
  const osJunto = await pg.evaluate(() => Object.values(window.__LOJA.ordens || {})
    .find(o => o.refImportacao === 'junto-1'));
  (osJunto && osJunto.chopeiraId && osJunto.clienteId && osJunto.status === 'entregue')
    ? ok('chamado da máquina criada na mesma importação é aberto, e fica ligado a ela')
    : falha('chamado junto: ' + JSON.stringify(osJunto || null));

  // reimportar não abre a mesma OS de novo
  await pg.click('button:has-text("Importar lista")');
  await pg.waitForSelector('#imp_texto');
  await pg.fill('#imp_texto', JSON.stringify({chamados: [
    {ref:'teste-pressostato', chopeiraCodigo:'CH-014', status:'concluido',
     quando:'2026-12-04', problemaRelatado:'Pressostato travado.',
     servicos:[{tipo:'Outro', detalhe:'Pressostato destravado.'},
               {tipo:'Troca de peça', componente:{tipo:'Filtro secador', marca:'Danfoss', modelo:'DML 053'}}]}
  ]}));
  await pg.click('button:has-text("Conferir")');
  await pg.waitForTimeout(400);
  tela = await pg.textContent('#tela');
  const quantasOS = await pg.evaluate(() => Object.values(window.__LOJA.ordens || {})
    .filter(o => o.refImportacao === 'teste-pressostato').length);
  (tela.includes('Não há nada a fazer') && quantasOS === 1)
    ? ok('reimportar o mesmo atendimento não abre uma segunda ordem')
    : falha('reimportou: ' + quantasOS + ' ordens · ' + tela.slice(0, 180));
  await pg.click('button:has-text("Sair sem gravar")');
  await pg.waitForTimeout(250);

  // ── 7f. trazer a tabela de preços
  /* Enquanto a tabela viver numa planilha, cada orçamento é digitado à
     mão, e é aí que o preço sai diferente do combinado. */
  await pg.click('button:has-text("Importar lista")');
  await pg.waitForSelector('#imp_texto');
  await pg.fill('#imp_texto', JSON.stringify({pecas: [
    {descricao:'Regulagem de pressostato', unidade:'un', precoVenda:150,
     aplicacao:'Serviço — Elétrica', observacoes:'urgente: R$ 230'},
    {descricao:'Troca de compressor', unidade:'un', precoVenda:350, aplicacao:'Serviço — Refrigeração'}
  ]}));
  await pg.click('button:has-text("Conferir")');
  await pg.waitForTimeout(400);
  tela = await pg.textContent('#tela');
  /* Sem o "R$ " junto: reais() separa o símbolo do número com espaço
     não separável, e um includes com espaço comum nunca casa. */
  tela.includes('2 itens') && tela.includes('150,00')
    ? ok('conferência mostra os itens de preço antes de gravar')
    : falha('conferência de preços: ' + tela.slice(0, 260));
  await pg.click('#btImportarEq');
  await pg.waitForTimeout(800);
  const precos = await pg.evaluate(() => Object.values(window.__LOJA.pecas)
    .filter(p => /Serviço/.test(p.aplicacao || '')));
  (precos.length === 2 && precos.some(p => p.descricao === 'Troca de compressor' && p.precoVenda === 350))
    ? ok('tabela de preços entra no cadastro de peças')
    : falha('preços gravados: ' + JSON.stringify(precos.map(p => [p.descricao, p.precoVenda])));

  // reimportar com preço novo: muda, e a tela diz de quanto para quanto
  await pg.click('button:has-text("Importar lista")');
  await pg.waitForSelector('#imp_texto');
  await pg.fill('#imp_texto', JSON.stringify({pecas: [
    {descricao:'Troca de compressor', unidade:'un', precoVenda:450, aplicacao:'Serviço — Refrigeração'}
  ]}));
  await pg.click('button:has-text("Conferir")');
  await pg.waitForTimeout(400);
  tela = await pg.textContent('#tela');
  (tela.includes('1 preço') && tela.includes('350,00') && tela.includes('450,00'))
    ? ok('preço revisto aparece de quanto para quanto, antes de gravar')
    : falha('mudança de preço: ' + tela.slice(0, 300));
  await pg.click('#btImportarEq');
  await pg.waitForTimeout(800);
  const novoPreco = await pg.evaluate(() => Object.values(window.__LOJA.pecas)
    .find(p => p.descricao === 'Troca de compressor').precoVenda);
  novoPreco === 450 ? ok('o preço foi atualizado') : falha('preço ficou ' + novoPreco);

  /* "R$ 150,00" colado aqui viraria texto e o orçamento somaria zero. */
  await pg.click('button:has-text("Importar lista")');
  await pg.waitForSelector('#imp_texto');
  await pg.fill('#imp_texto', JSON.stringify({pecas:[{descricao:'X', precoVenda:'R$ 150,00'}]}));
  await pg.click('button:has-text("Conferir")');
  await pg.waitForTimeout(400);
  tela = await pg.textContent('#tela');
  tela.includes('tem de ser número')
    ? ok('preço em texto é recusado, em vez de somar zero no orçamento')
    : falha('aceitou preço em texto: ' + tela.slice(0, 200));
  /* A tela de problemas não traz "Sair sem gravar" — a saída é o
     Cancelar do próprio formulário. */
  await pg.click('button:has-text("Cancelar")');
  await pg.waitForTimeout(250);

  // ── 9. abrir a ficha da chopeira
  /* Pelo número, e não pelo primeiro da lista: a importação acima pôs
     mais equipamentos na frente deste. */
  await pg.fill('.busca input', 'CH-014');
  await pg.waitForTimeout(250);
  await pg.locator('.reg').first().locator('button:has-text("Abrir")').click();
  await pg.waitForSelector('h2.mono');
  const ficha = await pg.textContent('.card');
  (ficha.includes('CH-014') && ficha.includes('Embraco') && ficha.includes('Bar do Zé'))
    ? ok('ficha mostra equipamento, compressor e dono') : falha('ficha incompleta');
  await pg.click('button:has-text("Voltar")');

  // ── 10. aba de acessos lista o admin sem botão de bloquear
  await pg.click('#nav_acessos');
  await pg.waitForSelector('.reg', { timeout: 5000 });
  const acessos = await pg.textContent('#tela');
  (acessos.includes('Administrador') && acessos.includes('Ninguém na fila'))
    ? ok('acessos: admin marcado, fila vazia') : falha('acessos: ' + acessos.slice(0, 200));

  // ── 11. um cliente pendente aparece na fila e pode ser ligado e aprovado
  await pg.evaluate(() => {
    window.__LOJA.usuarios['u2'] = { nome:'Zé', email:'ze@bardoze.com.br', papel:'cliente',
      ativo:false, clienteId:null, criadoEm:{__ts:true} };
    window.__salvarLoja();
  });
  await pg.click('button:has-text("Atualizar")');
  await pg.waitForTimeout(400);
  const fila = await pg.textContent('#tela');
  fila.includes('Esperando aprovação (1)') ? ok('pendente aparece na fila') : falha('fila não mostrou o pendente');

  await pg.selectOption('#vinc_u2', { index: 1 });
  await pg.waitForTimeout(400);
  const ligado = await pg.evaluate(() => window.__LOJA.usuarios.u2.clienteId);
  ligado ? ok('pendente ligado à empresa') : falha('não ligou à empresa');

  // Colisão visível em outro cadastro impede aprovação antes de gravar.
  await pg.evaluate(()=>{window.__LOJA.clientes['colisao']={nomeFantasia:'Cliente fictício',emailsAutorizados:['ZE@BARDOZE.COM.BR']};window.__salvarLoja();});
  await pg.click('button:has-text("Aprovar")');
  await pg.waitForTimeout(250);
  ((await pg.textContent('#toast')).includes('outra empresa') && await pg.evaluate(()=>window.__LOJA.usuarios.u2.ativo===false))
    ? ok('colisão entre empresas bloqueada antes de aprovar') : falha('colisão não bloqueada');
  await pg.evaluate(()=>{delete window.__LOJA.clientes.colisao;window.__salvarLoja();window.__modoLote='rejeitar';});
  const antesAcesso=await pg.evaluate(()=>JSON.stringify({u:window.__LOJA.usuarios.u2,c:window.__LOJA.convites['ze@bardoze.com.br']}));
  await pg.click('button:has-text("Aprovar")');
  await pg.waitForTimeout(250);
  (await pg.evaluate(()=>JSON.stringify({u:window.__LOJA.usuarios.u2,c:window.__LOJA.convites['ze@bardoze.com.br']}))===antesAcesso)
    ? ok('falha transacional não altera usuário nem convite') : falha('aprovação parcial');
    pg.once('dialog', d => d.accept());
  await pg.click('button:has-text("Aprovar")');
  await pg.waitForTimeout(400);
  const ativo = await pg.evaluate(() => window.__LOJA.usuarios.u2.ativo);
  ativo === true ? ok('acesso aprovado') : falha('não aprovou');

  // ── 12. agora entrar como esse cliente: vê só o que é dele
  await pg.evaluate(() => window.__trocarUsuario({ uid:'u2', email:'ze@bardoze.com.br',
    displayName:'Zé', photoURL:'' }));
  await pg.reload();
  await pg.waitForSelector('#nav button', { timeout: 8000 });
  const abasCli = await pg.$$eval('#nav button', bs => bs.map(b => b.textContent));
  abasCli.join('|') === 'Chamados|Chopeiras|Empresa'
    ? ok('cliente vê apenas as suas 3 abas') : falha('abas do cliente: ' + abasCli.join('|'));

  await pg.click('#nav_chopeiras');
  await pg.waitForTimeout(300);
  const telaCli = await pg.textContent('#tela');
  (!telaCli.includes('Nova chopeira') && telaCli.includes('CH-014'))
    ? ok('cliente vê a chopeira e não vê botão de cadastrar') : falha('tela do cliente errada');

  await pg.click('#nav_empresa');
  await pg.waitForTimeout(300);
  const emp = await pg.textContent('#tela');
  (emp.includes('Bar do Zé') && emp.includes('11.222.333/0001-81'))
    ? ok('cliente vê a ficha da própria empresa') : falha('empresa: ' + emp.slice(0, 150));

  // ── 13. um cliente aprovado mas sem empresa é avisado, não fica na tela em branco
  await pg.evaluate(() => {
    window.__LOJA.usuarios['u3'] = { nome:'Solto', email:'solto@x.com', papel:'cliente',
      ativo:true, clienteId:null, criadoEm:{__ts:true} };
    window.__salvarLoja();
    window.__trocarUsuario({ uid:'u3', email:'solto@x.com', displayName:'Solto', photoURL:'' });
  });
  await pg.reload();
  await pg.waitForSelector('#tela .alert', { timeout: 8000 });
  const solto = await pg.textContent('#tela');
  solto.includes('não está ligado a uma empresa')
    ? ok('cliente sem empresa recebe explicação') : falha('sem empresa: ' + solto.slice(0, 150));

  // ── 14. sem convite, o primeiro acesso nasce pendente
  await pg.evaluate(() => {
    delete window.__LOJA.usuarios['u4'];
    window.__salvarLoja();
    window.__trocarUsuario({ uid:'u4', email:'estranho@x.com', displayName:'Estranho', photoURL:'' });
  });
  await pg.reload();
  await pg.waitForSelector('#agPendente:not([style*="display: none"])', { timeout: 8000 });
  const novo = await pg.evaluate(() => window.__LOJA.usuarios.u4);
  (novo && novo.ativo === false && novo.clienteId === null)
    ? ok('sem convite: nasce pendente e sem empresa') : falha('nasceu: ' + JSON.stringify(novo));

  // ── 15. com convite, o primeiro acesso já entra ligado e liberado
  await pg.evaluate(() => {
    delete window.__LOJA.usuarios['u5'];
    window.__salvarLoja();
    window.__trocarUsuario({ uid:'u5', email:'GERENTE@bardoze.com.br', displayName:'Gerente', photoURL:'' });
  });
  await pg.reload();
  await pg.waitForSelector('#nav button', { timeout: 8000 });
  const conv = await pg.evaluate(() => window.__LOJA.usuarios.u5);
  (conv && conv.ativo === true && conv.clienteId)
    ? ok('com convite: entra ligado e liberado, sem passar pela fila')
    : falha('convite não funcionou: ' + JSON.stringify(conv));

  await b.close();

  console.log(passos.join('\n'));
  console.log('\n' + (erros.length ? erros.length + ' PROBLEMA(S):\n - ' + erros.join('\n - ')
                                   : 'tudo passou, sem erro de console'));
  process.exit(erros.length ? 1 : 0);
})().catch(e => {
  console.log(passos.join('\n'));
  console.error('\nquebrou em: ' + e.message.split('\n')[0]);
  if (erros.length) console.error('erros de página:\n - ' + erros.join('\n - '));
  process.exit(2);
});
