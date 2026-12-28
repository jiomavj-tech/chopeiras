/* Entregas 4 e 5: laudo, PDF, agenda da semana e modo demonstração.

   Roda por `node testes/rodar.js`, que levanta o servidor antes.
   O Firestore é de mentira e o SDK verdadeiro é barrado: o que se
   testa aqui é o aplicativo, não o Google. */
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const fs = require('fs');
const path = require('path');
const BASE = __dirname;
const fake = fs.readFileSync(BASE + '/firestore-de-mentira.js', 'utf8');

const erros = [], passos = [];
const ok = t => passos.push('  ok   ' + t);
const falha = t => { passos.push('  FALHA ' + t); erros.push(t); };

/* Uma foto minúscula de verdade (JPEG 2×2), para o PDF ter o que embutir. */
const JPEG_2x2 = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsL' +
  'DBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAACAAIBAREA/8QAHwAAAQUBAQEBAQEA' +
  'AAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAk' +
  'M2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZ' +
  'mqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oACAEBAAA/APn+iiii' +
  'iiiiiiiiiiiiiiiiiiiiiv/Z';

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  const pg = await b.newPage({ viewport: { width: 412, height: 900 }, acceptDownloads: true });
  /* ERR_CERT_AUTHORITY_INVALID: em máquina atrás de proxy com certificado
     próprio, o Chromium recusa os scripts de fora. A página em teste vem
     por http do 127.0.0.1, então este erro nunca é do aplicativo. */
  const ruido = /gstatic|ERR_TUNNEL|ERR_CERT_AUTHORITY_INVALID|ERR_FAILED|sw\.js|service worker|A bad HTTP response code/i;
  pg.on('console', m => { if (m.type() === 'error' && !ruido.test(m.text())) erros.push('console: ' + m.text()); });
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
  const URL_BASE = process.env.URL_TESTE || 'http://127.0.0.1:8199/index.html';
  await pg.goto(URL_BASE);
  await pg.waitForSelector('#nav button');

  // cenário: uma ordem concluída com orçamento aprovado e foto, e duas em agenda
  await pg.evaluate((foto) => {
    const t = Date.now(), dia = 86400000, L = window.__LOJA;
    const iso = n => new Date(t - n*dia).toISOString();
    const data = n => { const d = new Date(t + n*dia), p = x => String(x).padStart(2,'0');
      return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()); };
    L.clientes = { c1:{cnpj:'11222333000181', razaoSocial:'Zé Comércio de Bebidas Ltda',
      nomeFantasia:'Bar do Zé', endereco:'Rua das Palmeiras, 210', cidade:'Florianópolis',
      uf:'SC', contato:'Zé', whatsapp:'48 99999-1234', telefone:'',
      emailsAutorizados:['ze@bardoze.com.br']} };
    L.chopeiras = { h1:{codigo:'CH-014', clienteId:'c1', marca:'Beertec', modelo:'BT-2T',
      tipo:'Banco de gelo', torneiras:'2', compressorMarca:'Embraco', compressorModelo:'EMIS70HER',
      compressorHp:'1/5 HP', compressorGas:'R134a', componentes:[{tipo:'Compressor',serie:'000987',modelo:'EMIS70HER'}], provisorio:false} };
    L.usuarios = { u2:{nome:'Zé', email:'ze@bardoze.com.br', papel:'cliente', ativo:true,
      clienteId:'c1', criadoEm:{__ts:t}} };
    L.fotos = { f1:{dataUrl:foto, clienteId:'c1', de:'ordem', criadoEm:{__ts:t}} };
    L.ordens = {
      o1:{numero:'OS-260819-K7QP', clienteId:'c1', chopeiraId:'h1', chopeiraCodigo:'CH-014',
        status:'concluido', problemaRelatado:'Não estava ligando de jeito nenhum.',
        fotos:['f1'], thumb:null,
        historico:[{status:'aberto', quando:iso(6), quem:'Zé', nota:''},
                   {status:'concluido', quando:iso(1), quem:'Giba', nota:''}],
        agenda:{recolhaPrevista:data(-5), entregaPrevista:data(1)},
        orcamento:{itens:[
          {tipo:'peca', pecaId:null, descricao:'Relé de partida voltimétrico', qtd:1, valorUnit:132},
          {tipo:'servico', pecaId:null, descricao:'Mão de obra', qtd:1, valorUnit:180}],
          totalPecas:132, totalServico:180, total:312, validadeDias:15, enviadoEm:iso(4)},
        decisaoCliente:{valor:'aprovado', motivo:'', quando:iso(3), por:'Zé', porUid:'u2'},
        abertoPor:{uid:'u2', nome:'Zé', email:'ze@bardoze.com.br'},
        naoLidoAdmin:false, naoLidoCliente:false,
        abertoEm:{__ts:t-6*dia}, atualizadoEm:{__ts:t-dia}},
      o2:{numero:'OS-260823-P2LM', clienteId:'c1', chopeiraId:'h1', chopeiraCodigo:'CH-014',
        status:'recolha_agendada', problemaRelatado:'Barulho alto.', fotos:[], thumb:null,
        historico:[{status:'aberto', quando:iso(2), quem:'Zé', nota:''}],
        agenda:{recolhaPrevista:data(-2), entregaPrevista:''},
        abertoPor:{uid:'u2', nome:'Zé', email:'ze@bardoze.com.br'},
        naoLidoAdmin:false, naoLidoCliente:false,
        abertoEm:{__ts:t-2*dia}, atualizadoEm:{__ts:t-2*dia}},
      o3:{numero:'OS-260824-Q8WN', clienteId:'c1', chopeiraId:'h1', chopeiraCodigo:'CH-014',
        status:'aguardando_peca', problemaRelatado:'Vazando.', fotos:[], thumb:null,
        historico:[{status:'aberto', quando:iso(1), quem:'Zé', nota:''}],
        agenda:{recolhaPrevista:'', entregaPrevista:''},
        abertoPor:{uid:'u2', nome:'Zé', email:'ze@bardoze.com.br'},
        naoLidoAdmin:false, naoLidoCliente:false,
        abertoEm:{__ts:t-dia}, atualizadoEm:{__ts:t-dia}}
    };
    window.__salvarLoja();
  }, JPEG_2x2);
  await pg.reload();
  await pg.waitForSelector('#nav button');

  // ── 1. o Giba abre na Semana
  const aba = await pg.$eval('#nav button.on', b => b.textContent);
  aba === 'Semana' ? ok('o dia começa na aba Semana') : falha('abriu em: ' + aba);

  // ── 2. os três grupos, com a ordem no grupo certo
  const semana = await pg.textContent('#tela');
  (semana.includes('Buscar (1)') && semana.includes('Na oficina (1)') && semana.includes('Entregar (1)'))
    ? ok('semana separa buscar, oficina e entregar') : falha('grupos: ' +
        (semana.match(/(Buscar|Na oficina|Entregar) \(\d\)/g) || []).join(' '));

  // ── 3. data vencida vira "atrasado", e conta os dias
  const atrasado = await pg.$$eval('.pill.dg', ps => ps.map(p => p.textContent));
  atrasado.some(t => /atrasado 2 dias/.test(t))
    ? ok('recolha vencida marcada como atrasada, com os dias certos')
    : falha('selos de atraso: ' + atrasado.join(' / '));

  // ── 4. o resumo conta o que está parado
  semana.includes('1 esperando peça') ? ok('resumo conta o que espera peça')
                                      : falha('resumo: ' + semana.slice(0,120));

  await pg.setViewportSize({width:390,height:844});
  (await pg.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
    ? ok('Semana sem rolagem horizontal em 390px') : falha('overflow mobile');
  // Busca e filtro sem regravar ou fundir patrimônio/série
  const busca = pg.locator('#buscaSemana'), filtro = pg.locator('#filtroSemana');
  await busca.fill('bar do ze');
  (await pg.locator('#listaSemana .reg').count()===3 && await busca.evaluate(e=>document.activeElement===e))
    ? ok('busca por cliente ignora acento e conserva foco/teclado') : falha('busca por cliente e foco');
  await busca.fill('000987');
  (await pg.locator('#listaSemana .reg').count()===3 &&
   (await pg.locator('#listaSemana').innerText()).includes('Série do componente Compressor: 000987') &&
   (await pg.locator('#listaSemana').innerText()).includes('Etiqueta: CH-014'))
    ? ok('série aparece separada da etiqueta sem mudar o cadastro') : falha('busca de série separada');
  await filtro.selectOption('aguardando_peca');
  (await pg.locator('#listaSemana .reg').count()===1 && (await pg.locator('#tela').innerText()).includes('3 em aberto'))
    ? ok('combina busca e estado, mantém total global') : falha('filtro combinado');
  await busca.fill('OS-260819-K7QP');
  (await pg.locator('#listaSemana .reg').count()===0 && (await pg.locator('#listaSemana').innerText()).includes('0 de 3'))
    ? ok('sem resultado não finge grupo vazio geral') : falha('resultado vazio');
  await filtro.selectOption('');
  (await pg.locator('#listaSemana .reg').count()===1) ? ok('localiza OS exata') : falha('busca de OS');
  await pg.locator('button:has-text("Limpar")').click();
  await filtro.selectOption('atrasados');
  (await pg.locator('#listaSemana .reg').count()===1 && (await pg.locator('#listaSemana').innerText()).includes('Recolha agendada'))
    ? ok('agenda atrasada exclui recolha antiga de OS concluída') : falha('filtro atrasado');
  // Exporta só a ordem filtrada; não inclui valores nem dados de contato.
  await pg.evaluate(()=>{const c=CLIENTES.find(x=>x.id==='c1');window.__nomeTesteCsv=c.nomeFantasia;c.nomeFantasia=' =1+1; "Teste"';});
  await pg.selectOption("#perfilCsv","conferencia");
  const baixar = pg.waitForEvent('download');
  await pg.getByRole('button',{name:'Baixar lista CSV'}).click();
  const baixado=await baixar;
  const csv=fs.readFileSync(await baixado.path(),'utf8');
  (baixado.suggestedFilename().endsWith('.csv') && csv.includes('OS-260823-P2LM') &&
   !csv.includes('OS-260819-K7QP') && !csv.includes('OS-260824-Q8WN') &&
   csv.includes('"Etiqueta";"Cliente"') && !csv.includes('48 99999-1234') &&
   !csv.includes('11222333000181') && !csv.includes('Rua das Palmeiras') && !csv.includes('312'))
    ? ok('CSV local contém só ordem filtrada e colunas mínimas') : falha('CSV trouxe dados indevidos');
  csv.includes('"\' =1+1; ""Teste"""')
    ? ok('CSV neutraliza fórmula e escapa aspas de nome') : falha('fórmula não neutralizada');
  await pg.evaluate(()=>{CLIENTES.find(x=>x.id==='c1').nomeFantasia=window.__nomeTesteCsv;});
  (await pg.evaluate(()=>dadosSemana({chopeiraId:'h1',clienteId:'outro'}).series.length===0))
    ? ok('série do cadastro só vinculada pelo id e cliente correto') : falha('vínculo de cliente');
  await pg.locator('button:has-text("Limpar")').click();
  (await pg.locator('#listaSemana .reg').count()===3)
    ? ok('limpar restaura os três grupos') : falha('limpar filtros');

  await pg.setViewportSize({width:412,height:900});

  // ── 5. abrir da semana leva à ficha do chamado
  await pg.locator('.reg').first().locator('button:has-text("Abrir")').click();
  await pg.waitForSelector('.linha', { timeout: 5000 });
  ok('abrir pela semana leva à ficha da ordem');

  // ── 6. o laudo só aparece quando há o que laudar
  await pg.click('button:has-text("Voltar")');
  await pg.waitForTimeout(300);
  await pg.click('#nav_chamados');
  await pg.waitForTimeout(300);
  const naOficina = pg.locator('.reg').filter({ hasText: 'Aguardando peça' }).first();
  await naOficina.locator('button:has-text("Abrir")').click();
  await pg.waitForSelector('.linha');
  const semLaudo = await pg.$('button:has-text("Emitir o laudo")');
  !semLaudo ? ok('chamado ainda em manutenção não oferece laudo')
            : falha('ofereceu laudo cedo demais');
  await pg.click('button:has-text("Voltar")');
  await pg.waitForTimeout(300);

  // ── 7. na concluída, o laudo é oferecido
  const concluida = pg.locator('.reg').filter({ hasText: 'Manutenção concluída' }).first();
  await concluida.locator('button:has-text("Abrir")').click();
  await pg.waitForSelector('button:has-text("Emitir o laudo")', { timeout: 5000 });
  ok('chamado concluído oferece emitir o laudo');

  // ── 8. orçamento é referência, sem presumir execução
  await pg.click('button:has-text("Emitir o laudo")');
  await pg.waitForSelector('#l_constatado');
  const pecas = await pg.evaluate(() => ({declaradas:editando.laudo.pecas,orcadas:editando.laudo.pecasOrcadas}));
  (pecas.declaradas.length===0 && pecas.orcadas.length===1 && pecas.orcadas[0].descricao.includes('Relé'))
    ? ok('orçamento aparece separado, sem presumir peça substituída')
    : falha('peças: '+JSON.stringify(pecas));

  // ── 9. o ensaio escolhido traz o texto do material do Giba
  await pg.selectOption('select[onchange^="porEnsaio"]', { label: 'Relé de partida voltimétrico' });
  await pg.waitForTimeout(400);
  const ensaio = await pg.evaluate(() => editando.laudo.componentes[0]);
  (ensaio && ensaio.ensaios.includes('20 kΩ') && ensaio.ensaios.includes('terminais 5 e 2'))
    ? ok('ensaio traz o texto real (escala 20 kΩ, terminais 5 e 2)')
    : falha('ensaio: ' + JSON.stringify(ensaio && ensaio.ensaios.slice(0,80)));

  // ── 10. relé e protetor trazem o aviso de que os testes são opostos
  ensaio.ensaios.includes('testes opostos')
    ? ok('relé traz o aviso de que relé e protetor têm testes opostos')
    : falha('sem o aviso do relé');

  // ── 11. um ensaio não entra duas vezes
  const desabilitado = await pg.$$eval('select[onchange^="porEnsaio"] option',
    os => os.filter(o => o.disabled).map(o => o.textContent));
  desabilitado.includes('Relé de partida voltimétrico')
    ? ok('ensaio já usado sai da lista de escolha') : falha('repetível: ' + desabilitado.join(','));

  // ── 12. laudo vazio é recusado
  await pg.click('#btLaudo');
  await pg.waitForTimeout(300);
  let t = await pg.textContent('#toast');
  t.includes('não diz nada') ? ok('laudo sem constatação nem serviço é recusado')
                             : falha('recusa: ' + t);

  // ── 13. salvar grava e avisa o cliente
  await pg.fill('#l_constatado', 'Relé voltimétrico com contato colado, mantendo o enrolamento de partida energizado.');
  await pg.fill('#l_servico', 'Substituído o relé de partida voltimétrico e testado o ciclo completo.');
  await pg.fill('#l_recomenda', 'Limpeza do condensador a cada três meses.');
  const conclusao = pg.locator('.itemOrc').first().locator('input').first();
  await conclusao.fill('componente condenado, substituído');
  await pg.fill('#qtdOrcada0','1');pg.once('dialog',d=>d.accept());await pg.click('button:has-text("Declarar substituição")');
  await pg.click('#btLaudo');
  await pg.waitForTimeout(700);
  const laudo = await pg.evaluate(() => window.__LOJA.ordens.o1.laudo);
  const avisa = await pg.evaluate(() => window.__LOJA.ordens.o1.naoLidoCliente);
  (laudo && laudo.componentes.length === 1 && laudo.problemaConstatado.includes('colado')
    && laudo.pecas.length === 1 && avisa === true)
    ? ok('laudo gravado com ensaios, peças e aviso ao cliente')
    : falha('laudo: ' + JSON.stringify(laudo && {c:laudo.componentes.length, p:laudo.pecas.length}));

  // ── 14. o PDF sai, e é um PDF de verdade com a foto dentro
  const espera = pg.waitForEvent('download', { timeout: 20000 });
  await pg.click('#btPdf');
  const dl = await espera;
  const destino = path.join(require('os').tmpdir(), 'laudo-teste.pdf');
  await dl.saveAs(destino);
  const bytes = fs.readFileSync(destino);
  const texto = bytes.toString('latin1');
  (bytes.slice(0,5).toString() === '%PDF-' && texto.includes('%%EOF')
    && texto.includes('/Type /Catalog') && texto.includes('DCTDecode'))
    ? ok('PDF válido (' + Math.round(bytes.length/1024) + ' KB), com a foto embutida')
    : falha('PDF suspeito: ' + bytes.length + ' bytes');

  (/\/Count (\d+)/.test(texto) && Number(texto.match(/\/Count (\d+)/)[1]) >= 1)
    ? ok('PDF declara as páginas montadas') : falha('sem contagem de páginas');
  fs.unlinkSync(destino);

  // ── 15. o cliente vê o laudo e também baixa o PDF
  await pg.evaluate(() => window.__trocarUsuario({uid:'u2', email:'ze@bardoze.com.br',
    displayName:'Zé', photoURL:''}));
  await pg.reload();
  await pg.waitForSelector('#nav button');
  const abasCli = await pg.$$eval('#nav button', bs => bs.map(b => b.textContent));
  !abasCli.includes('Semana') ? ok('cliente não recebe a aba Semana')
                              : falha('cliente viu a Semana');
  const doCliente = pg.locator('.reg').filter({ hasText: 'Manutenção concluída' }).first();
  await doCliente.locator('button:has-text("Abrir")').click();
  await pg.waitForSelector('.linha');
  const visto = await pg.textContent('#tela');
  const temBotaoPdf = await pg.$('#btPdf');
  const podeRefazer = await pg.$('button:has-text("Refazer")');
  (visto.includes('Laudo emitido') && visto.includes('condenado') && temBotaoPdf && !podeRefazer)
    ? ok('cliente lê o laudo e baixa o PDF, sem poder refazê-lo')
    : falha('lado do cliente: ' + visto.slice(0,150));

  // ── 16. o modo demonstração levanta sozinho, sem Firebase
  const pg2 = await b.newPage({ viewport: { width: 412, height: 900 } });
  pg2.on('pageerror', e => erros.push('demo pageerror: ' + e.message));
  await pg2.route('**/gstatic.com/**', r => r.abort());
  await pg2.route('**/sw.js', r => r.abort());
  await pg2.goto(URL_BASE.replace('index.html', 'index.html?demo'));
  await pg2.waitForSelector('#faixaDemo', { timeout: 10000 });
  await pg2.waitForSelector('#nav button');
  const demo = await pg2.textContent('#tela');
  (demo.includes('em aberto') && demo.includes('Buscar'))
    ? ok('demonstração abre com dados de exemplo, sem Firebase')
    : falha('demonstração: ' + demo.slice(0,120));

  // ── 17. e dá para ver dos dois lados
  await pg2.click('button:has-text("Ver como o cliente")');
  await pg2.waitForSelector('#faixaDemo');
  await pg2.waitForSelector('#nav button');
  const comoCliente = await pg2.$$eval('#nav button', bs => bs.map(b => b.textContent));
  comoCliente.join('|') === 'Chamados|Chopeiras|Empresa'
    ? ok('a demonstração troca para o lado do cliente')
    : falha('papel trocado: ' + comoCliente.join('|'));

  // ── 18. a página por configurar cai na demonstração, e o rodapé leva às instruções
  const pg3 = await b.newPage({ viewport: { width: 412, height: 900 } });
  pg3.on('pageerror', e => erros.push('cru pageerror: ' + e.message));
  await pg3.route('**/gstatic.com/**', r => r.abort());
  await pg3.route('**/sw.js', r => r.abort());
  await pg3.goto(URL_BASE.replace('index.html', 'cru.html'));
  await pg3.waitForSelector('#faixaDemo', { timeout: 10000 });
  ok('página sem configuração abre em demonstração, não em erro');

  await pg3.click('a:has-text("como ligar ao Firebase")');
  await pg3.waitForSelector('#agColar', { timeout: 5000 });
  ok('o rodapé leva ao passo a passo, com a caixa de colar');

  // ── 19. o bloco copiado do console é lido inteiro
  const lido = await pg3.evaluate(() => lerConfigColada(`
    const firebaseConfig = {
      apiKey: "AIzaSyExemplo-123",
      authDomain: "giba-chopeiras.firebaseapp.com",
      projectId: "giba-chopeiras",
      storageBucket: "giba-chopeiras.firebasestorage.app",
      messagingSenderId: "691468510418",
      appId: "1:691468510418:web:5f82bc4de3cbde79"
    };`));
  (lido.apiKey === 'AIzaSyExemplo-123' && lido.projectId === 'giba-chopeiras'
    && lido.appId.startsWith('1:691468510418') && lido.messagingSenderId === '691468510418')
    ? ok('o bloco do console é lido inteiro, sem separar campo por campo')
    : falha('parser: ' + JSON.stringify(lido));

  // ── 20. o JSON puro também serve
  const json = await pg3.evaluate(() => lerConfigColada(
    '{"apiKey":"AIza-json","authDomain":"x.firebaseapp.com","projectId":"x","appId":"1:2:web:3"}'));
  (json.apiKey === 'AIza-json' && json.appId === '1:2:web:3')
    ? ok('JSON puro também é aceito') : falha('json: ' + JSON.stringify(json));

  // ── 21. bloco incompleto diz o que falta, em vez de falhar depois no login
  await pg3.fill('#agColar', 'apiKey: "AIza-so-isso"');
  await pg3.click('button:has-text("Ligar com esta configuração")');
  await pg3.waitForTimeout(300);
  const erroColar = await pg3.textContent('#agColarErro');
  (erroColar.includes('authDomain') && erroColar.includes('projectId') && erroColar.includes('appId'))
    ? ok('configuração incompleta nomeia os campos que faltam')
    : falha('erro ao colar: ' + erroColar);

  const guardou = await pg3.evaluate(() => localStorage.getItem('chopeiras.cfg'));
  !guardou ? ok('configuração incompleta não é guardada') : falha('guardou meia configuração');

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
