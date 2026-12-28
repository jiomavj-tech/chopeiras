/* Testes do núcleo — sem navegador, sem Firebase, sem esperar.
   Roda em menos de um segundo:  node testes/unidade.js

   Serve para o que dá para conferir com uma conta: documento válido,
   prazo que vira o mês, orçamento que vence, o texto que o cliente lê.
   Fluxo de tela continua sendo conferido pelas suítes do navegador. */

const N = require('../nucleo.js');

let ok = 0, falhas = [];
const eq = (rot, achado, esperado) => {
  const a = JSON.stringify(achado), e = JSON.stringify(esperado);
  a === e ? ok++ : falhas.push(rot + '\n      esperado ' + e + '\n      veio     ' + a);
};
const certo  = (rot, v) => eq(rot, !!v, true);
const errado = (rot, v) => eq(rot, !!v, false);

/* dia fixo, para os testes de prazo não mudarem de resultado amanhã */
const HOJE = new Date();
const dia = n => {const d=new Date(N.dataCivil(HOJE)+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};

/* ── documentos ───────────────────────────────────────────── */
eq('soDigitos tira tudo que não é número', N.soDigitos('11.222.333/0001-81'), '11222333000181');
eq('CNPJ ganha máscara enquanto se digita', N.cnpjFormatado('112223330001'), '11.222.333/0001');
certo('CNPJ válido passa',            N.cnpjValido('11222333000181'));
errado('CNPJ com dígito trocado cai',  N.cnpjValido('11222333000182'));
errado('CNPJ curto cai',               N.cnpjValido('112223330001'));
errado('CNPJ todo igual cai',          N.cnpjValido('11111111111111'));

eq('CPF ganha máscara', N.cpfFormatado('52998224725'), '529.982.247-25');
certo('CPF válido passa',              N.cpfValido('529.982.247-25'));
errado('CPF com dígito trocado cai',   N.cpfValido('52998224726'));
errado('CPF todo igual cai',           N.cpfValido('11111111111'));
errado('CPF curto cai',                N.cpfValido('5299822472'));

eq('WhatsApp ganha o 55',        N.soWhats('48 99999-1234'), '5548999991234');
eq('WhatsApp que já tem 55 fica', N.soWhats('5548999991234'), '5548999991234');
eq('telefone curto demais vira vazio', N.soWhats('1234'), '');
eq('ramal não vira outro destinatário',N.soWhats('48 99999-1234 ramal 567'),'');
eq('dois telefones não se juntam',N.soWhats('48 99999-1234 / 48 3333-1111'),'');
eq('internacional explícito permitido',N.soWhats('+1 (202) 555-0123'),'12025550123');
eq('prefixo brasileiro incorreto não vira outro número',N.soWhats('+55 48 123'),'');
eq('número longo sem país explícito é recusado',N.soWhats('123456789012'),'');

/* ── dinheiro ─────────────────────────────────────────────── */
eq('vírgula é decimal, não milhar', N.paraNumero('1.234,56'), 1234.56);
eq('número simples com vírgula',    N.paraNumero('42,50'), 42.5);
eq('texto sem número vira zero',    N.paraNumero('abc'), 0);
certo('reais formata em BRL', /R\$/.test(N.reais(1105)));

const soma = N.somarOrcamento([
  {tipo:'peca',    qtd:2, valorUnit:100},
  {tipo:'peca',    qtd:1, valorUnit:89.9},
  {tipo:'servico', qtd:1, valorUnit:180}
]);
eq('soma separa peças de serviço', [soma.totalPecas, soma.totalServico, soma.total], [289.9, 180, 469.9]);

/* ── prazos ───────────────────────────────────────────────── */
eq('hoje dá zero dias',        N.diasAte(dia(0)), 0);
eq('amanhã dá um',             N.diasAte(dia(1)), 1);
eq('ontem dá menos um',        N.diasAte(dia(-1)), -1);
eq('data vazia não dá número', N.diasAte(''), null);
eq('dia civil inválido rejeitado', N.diasAte('2026-02-30'), null);
eq('data local à noite não vira amanhã UTC', N.diasAte('2026-12-28T02:45:00Z',new Date('2026-12-27T21:00:00Z')), 0);
eq('prazo conta dia civil local no fim do mês', N.somaDias('2027-01-01T02:45:00Z',1), '2027-01-01');
eq('data civil sem conversão UTC', N.somaDias('2026-12-31',1), '2027-01-01');
eq('hoje de SC antes da meia-noite independente do fuso',N.hojeAgenda(new Date('2027-01-01T01:30:00Z')),'2026-12-31');
eq('hoje de SC depois da meia-noite',N.hojeAgenda(new Date('2027-01-01T03:00:00Z')),'2027-01-01');
eq('histórico e validade com mesma data SC',N.dataCivil('2027-01-01T02:59:59Z'),'2026-12-31');
eq('carimbo Firestore SC',N.dataCivil({toDate:()=>new Date('2027-01-01T02:00:00Z')}),'2026-12-31');
eq('timestamp sem fuso não recebe data deduzida',N.dataCivil('2026-12-31T22:00:00'),'');
eq('timestamp de dia impossível rejeitado',N.dataCivil('2026-02-30T10:00:00Z'),'');
eq('24h inválida não vira outro dia',N.dataCivil('2026-12-31T24:00:00Z'),'');
eq('dia de OS e numeração de emissão SC', [N.diaDaOrdem({abertoEm:'2027-01-01T02:15:00Z'}),N.numeroOS(new Date('2027-01-01T02:15:00Z')).slice(0,9),N.numeroLaudo(new Date('2027-01-01T02:15:00Z')).slice(0,10)],['2026-12-31','OS-261231','LAU-261231']);
eq('prazo e validade independentes do dispositivo',N.validoAte({orcamento:{enviadoEm:'2027-01-01T02:00:00Z',validadeDias:1}},new Date('2027-01-01T12:30:00Z')),'2027-01-01');
eq('agenda com timestamp inválido não se torna data exibida',N.dataAgendaCurta('2026-12-31T23:00:00Z'),'data a conferir');
certo('recado de entrega sem dia não presume compromisso',N.recadoCliente({status:'concluido',agenda:{}}).includes('Vamos combinar'));
eq('ordenação histórica SC sem horário declarado em dezembro',N.instanteOrdenacaoDiaSC('2026-12-04').toISOString(),'2026-12-04T15:00:00.000Z');

eq('dia 7 entra no roteiro',N.agendaPendenteClassificada({status:'recolha_agendada',agenda:{recolhaPrevista:'2027-01-07'}},'2026-12-31').janela,'proximos');
eq('dia 8 além da janela',N.agendaPendenteClassificada({status:'concluido',agenda:{entregaPrevista:'2027-01-08'}},'2026-12-31').janela,'alem');
eq('data inválida não é ausência',N.agendaPendenteClassificada({status:'aberto',agenda:{recolhaPrevista:'2026-02-30'}},'2026-12-31').janela,'dataInvalida');
eq('timestamp legado não vira dia inventado',N.agendaPendenteClassificada({status:'aberto',agenda:{recolhaPrevista:'2026-12-31T23:30:00Z'}},'2026-12-31').janela,'dataInvalida');
eq('recolha anterior não vira atraso de entrega',N.agendaPendenteClassificada({status:'concluido',agenda:{recolhaPrevista:'2026-12-30'}},'2026-12-31').janela,'semData');
eq('entrega usa data de entrega e ignora recolha antiga', N.dataAgendaPendente({status:'saiu_pra_entrega',agenda:{recolhaPrevista:'2026-12-01',entregaPrevista:'2026-12-30'}}),'2026-12-30');
eq('serviço na oficina não cobra recolha concluída', N.dataAgendaPendente({status:'em_teste',agenda:{recolhaPrevista:'2026-12-01'}}),'');
certo('saiu para entrega continua aberto', N.ehAberto({status:'saiu_pra_entrega'}));
eq('soma que vira o mês', N.somaDias('2026-08-28T10:00:00.000Z', 5), '2026-09-02');
eq('soma que vira o ano',  N.somaDias('2026-12-30T10:00:00.000Z', 3), '2027-01-02');

/* ── orçamento que vence ──────────────────────────────────── */
const orc = d => ({ status:'orcamento_enviado',
  orcamento:{ total:100,totalPecas:0,totalServico:100,itens:[{tipo:"servico",descricao:"Teste",qtd:1,valorUnit:100}], validadeDias:15,
              enviadoEm:new Date(Date.now() - d*864e5).toISOString() } });

errado('orçamento de 3 dias não venceu',  N.orcamentoVencido(orc(3)));
certo ('orçamento de 40 dias venceu',     N.orcamentoVencido(orc(40)));
eq    ('esperando resposta há 9 dias',    N.diasEsperandoResposta(orc(9)), 9);
eq    ('sem orçamento não há espera',     N.diasEsperandoResposta({status:'aberto'}), null);

const jaRespondeu = orc(40); jaRespondeu.decisaoCliente = {valor:'aprovado'};
errado('orçamento já respondido não vence', N.orcamentoVencido(jaRespondeu));

/* ── fluxo de status ──────────────────────────────────────── */
eq('status devolve o rótulo', N.status('orcamento_enviado').rot, 'Aguardando aprovação');
eq('status desconhecido não quebra', typeof N.status('nao_existe'), 'object');
eq('status desconhecido tem rótulo neutro',N.status('nao_existe').rot,'Situação a conferir');
certo('desconhecido nem aberto nem encerrado',N.situacaoAConferir({status:'legado'})&&!N.ehAberto({status:'legado'})&&!N.ehEncerrado({status:'legado'}));
certo('status ausente a conferir',N.situacaoAConferir({}));
certo('somente entregue e cancelado encerrados',N.ehEncerrado({status:'entregue'})&&N.ehEncerrado({status:'cancelado'})&&!N.ehEncerrado({status:'concluido'}));
eq('status especial não propõe movimento',N.proximoStatusSugerido('__proto__'),null);
eq('depois de aberto vem recolha', N.proximoStatusSugerido('aberto'), 'recolha_agendada');
eq('depois de concluído vem entrega', N.proximoStatusSugerido('concluido'), 'entrega_agendada');
certo('chamado aberto conta como aberto', N.ehAberto({status:'em_teste'}));
errado('entregue não conta como aberto',  N.ehAberto({status:'entregue'}));

/* ── o que o cliente lê ───────────────────────────────────── */
const recolha = N.recadoCliente({status:'recolha_agendada', agenda:{recolhaPrevista:'2026-09-10'}});
certo('recado de recolha traz a data', recolha.includes('10/09'));
certo('recado de recolha não fala em status', !recolha.toLowerCase().includes('agendad'));

const comOrc = N.recadoCliente({ status:'orcamento_enviado',
  orcamento:{ total:469.9,totalPecas:0,totalServico:469.9,itens:[{tipo:"servico",descricao:"Teste",qtd:1,valorUnit:469.9}], prazoDias:5, validadeDias:15, enviadoEm:new Date().toISOString() } });
certo('recado de orçamento traz o valor', /469,90/.test(comOrc));
certo('recado de orçamento traz o prazo', comOrc.includes('5 dias'));
certo('recado de orçamento traz até quando responder', /Responda at/.test(comOrc));

eq('próximo passo pede conferência se validade ausente',
   N.proximoPassoCliente({status:'orcamento_enviado',orcamento:{}}),'Confira o orçamento e a validade antes de responder.');
eq('próximo passo pede resposta em proposta válida',N.proximoPassoCliente(orc(3)),'Você precisa aprovar ou recusar para eu seguir.');
eq('validade zero não vira 15 dias',N.validoAte({...orc(3),orcamento:{...orc(3).orcamento,validadeDias:0}}),'');
eq('validade gigante não lança erro',N.somaDias('2026-12-31',Number.MAX_SAFE_INTEGER),'');
eq('envio futuro não autoriza resposta',N.estadoRespostaOrcamento(orc(-3)),'validade_a_conferir');
eq('concluído não fica vencido',N.estadoRespostaOrcamento({...orc(40),status:'concluido'}),'historico');
eq('decisão desconhecida não vira recusa',N.estadoRespostaOrcamento({...orc(3),decisaoCliente:{valor:'legado'}}),'decisao_a_conferir');
certo('orçamento vencido manda pedir outro',
   N.proximoPassoCliente(orc(40)).includes('venceu'));
eq('sem orçamento não há passo nenhum',
   N.proximoPassoCliente({status:'em_teste'}), '');
const invalido={...orc(40),orcamento:{...orc(40).orcamento,itens:[null],total:999}};
eq('proposta inválida antiga não conta vencida',N.situacaoOrcamentoOperacional(invalido),'conferir');
errado('proposta inválida não recebe selo vencido',N.orcamentoVencido(invalido));
eq('sem proposta não conta aguardando resposta',N.situacaoOrcamentoOperacional({status:'orcamento_enviado'}),'conferir');
certo('recado inválido não divulga valor ou pede aprovação',N.recadoCliente(invalido).includes('conferência')&&!N.recadoCliente(invalido).includes('999'));
certo('aprovação registrada sem proposta ainda protege revisão',N.orcamentoProtegido({status:'orcamento_aprovado'})&&!N.orcamentoPodeEditar({status:'orcamento_aprovado'}));
eq('histórico não estruturado não quebra métrica de espera',N.diasNoStatus({status:'aguardando_peca',historico:{antigo:true}}),null);


/* ── componentes da chopeira ──────────────────────────────── */
const comp = {tipo:'Compressor', marca:'Embraco', modelo:'EMIS80HER', serie:'SN-55', spec:'1/5 HP', obs:''};
eq('resumo junta o que existe', N.resumoComponente(comp), 'Embraco · EMIS80HER · série SN-55 · 1/5 HP');
eq('resumo vazio vira travessão', N.resumoComponente(N.componenteVazio()), '—');
errado('componente vazio não conta', N.componentePreenchido(N.componenteVazio()));
certo ('componente com marca conta',  N.componentePreenchido({marca:'Weg'}));
eq('acha por tipo', N.acharPorTipo([comp], 'Compressor').modelo, 'EMIS80HER');
eq('não acha o que não tem', N.acharPorTipo([comp], 'Torneira'), undefined);

/* ── etapas e contacto ────────────────────────────────────── */
eq('a buscar', N.ETAPAS.aBuscar, ['aberto','recolha_agendada']);
eq('nenhuma etapa se repete entre grupos que se excluem',
   N.ETAPAS.aBuscar.filter(x => N.ETAPAS.naEntrega.includes(x)), []);
certo('entregue está na entrega', N.ETAPAS.naEntrega.includes('entregue'));
certo('concluído fecha o serviço',  N.ETAPAS.fechando.includes('concluido'));
eq('toda etapa listada existe de verdade',
   Object.values(N.ETAPAS).flat().filter(id => !N.STATUS.some(s => s.id === id)), []);

eq('WhatsApp na frente do telefone',
   N.whatsDo({whatsapp:'48 99999-1234', telefone:'48 3333-1111'}), '5548999991234');
eq('sem WhatsApp usa o telefone',
   N.whatsDo({telefone:'48 3333-1111'}), '554833331111');
eq('sem nenhum dos dois, vazio', N.whatsDo({}), '');
eq('sem cliente, vazio', N.whatsDo(null), '');

/* ── numeração ────────────────────────────────────────────── */
certo('número de OS no formato',    /^OS-\d{6}-[A-Z0-9]{4}$/.test(N.numeroOS()));
certo('número de laudo no formato', /^LAU-\d{6}-[A-Z0-9]{4}$/.test(N.numeroLaudo()));
certo('dois laudos seguidos não colidem', N.numeroLaudo() !== N.numeroLaudo());

/* ── agenda ───────────────────────────────────────────────── */
const janela = N.janelaAgenda('2026-09-10', '09:00');
eq('compromisso de 2 horas', [janela.inicio, janela.fim],
   ['2026-09-10T09:00:00', '2026-09-10T11:00:00']);
eq('data inválida não vira compromisso', N.janelaAgenda('não é data', '09:00'), null);
certo('link da agenda leva o fuso',
   N.linkAgenda({data:'2026-09-10', hora:'09:00', titulo:'Retirar'}).includes('America%2FSao_Paulo'));

eq('compromisso atravessa ano', N.janelaAgenda('2026-12-31','23:15'),
   {inicio:'2026-12-31T23:15:00',fim:'2027-01-01T01:15:00'});
eq('dia impossível recusado',N.janelaAgenda('2026-02-30','09:00'),null);
eq('hora impossível recusada',N.janelaAgenda('2026-12-31','99:99'),null);
eq('minuto impossível recusado',N.janelaAgenda('2026-12-31','12:60'),null);
eq('hora ausente não inventa horário',N.janelaAgenda('2026-12-31',''),null);
eq('timestamp não é data civil',N.janelaAgenda('2026-12-31T20:00:00Z','09:00'),null);
eq('duração escolhida cruza ano',N.janelaAgenda('2026-12-31','23:45',30).fim,'2027-01-01T00:15:00');
eq('duração zero recusada',N.janelaAgenda('2026-12-31','09:00',0),null);
eq('aspas e delimitador no CSV',N.celulaCsv('A;"B"'),'"A;""B"""');
eq('neutraliza fórmula com espaço',N.celulaCsv(' =1+1'),'"\' =1+1"');
eq('neutraliza sinal +',N.celulaCsv('+123'),'"\'+123"');
eq('neutraliza sinal -',N.celulaCsv('-123'),'"\'-123"');
eq('neutraliza @',N.celulaCsv('@SUM(1)'),'"\'@SUM(1)"');
eq('neutraliza tabulação e nova linha',N.celulaCsv('\t=1\n2'),'"\' =1 2"');
eq('neutraliza controle antes de fórmula',N.celulaCsv('\u0001=1+1'),'"\' =1+1"');
certo('neutraliza fórmula após zero-width',N.celulaCsv('\u200b=1+1').startsWith('"\''));
const linhaPrivada={numero:'OS-FIC',cliente:'NOME-PRIVADO',referencia:'ID-PRIVADO',statusOriginal:'ORIGINAL-PRIVADO'};
certo('CSV mínimo exclui campos administrativos',!N.csvSemana([linhaPrivada]).includes('PRIVADO'));
certo('CSV conferência opt-in mantém campos permitidos',N.csvSemana([linhaPrivada],'conferencia').includes('NOME-PRIVADO'));
certo('CSV preserva zeros e sai com BOM',N.csvSemana([{etiqueta:'0069'}]).startsWith('\uFEFF') && N.csvSemana([{etiqueta:'0069'}]).includes('"0069"'));
const fichaCsv={etiqueta:"0069",situacao:"Provisória",identificacao:"Empresa a conferir",quantidadeSeries:2,cliente:"NOME-PROTEGIDO",referencia:"REF-PROTEGIDA",series:"SERIE-PROTEGIDA",telefone:"TEL-PROTEGIDO",foto:"FOTO-PROTEGIDA",pendencias:[{rot:"Marca não informada",estado:"ausente"},{rot:"Modelo a confirmar",estado:"desconhecido"},{rot:"Sem referência de foto"}]};
certo("checklist mínimo preserva etiqueta e exclui campos extras",N.csvChecklistFichas([fichaCsv]).includes('"0069"')&&!N.csvChecklistFichas([fichaCsv]).includes("PROTEGID"));
certo("checklist cliente só opt-in e não inclui contato/foto",N.csvChecklistFichas([fichaCsv],{clientes:true}).includes("NOME-PROTEGIDO")&&!/TEL-PROTEGIDO|FOTO-PROTEGIDA|SERIE-PROTEGIDA/.test(N.csvChecklistFichas([fichaCsv],{clientes:true})));
certo("checklist série separada só opt-in",N.csvChecklistFichas([fichaCsv],{series:true}).includes("SERIE-PROTEGIDA")&&!N.csvChecklistFichas([fichaCsv],{series:true}).includes("NOME-PROTEGIDO"));
certo("checklist distingue desconhecido e ausente",N.csvChecklistFichas([fichaCsv]).includes('"Marca não informada";"Modelo a confirmar";"Sem referência de foto"'));
certo("checklist neutraliza fórmula na etiqueta",N.csvChecklistFichas([{...fichaCsv,etiqueta:"\u0001=1+1"}]).includes(N.celulaCsv('\u0001=1+1')));


/* ── texto ────────────────────────────────────────────────── */
eq('esc fecha as tags', N.esc('<b>&"'), '&lt;b&gt;&amp;&quot;');
eq('esc aceita nulo', N.esc(null), '');
eq('nome de arquivo sem acento nem espaço', N.limparNome('Bar do Zé & Cia'), 'bar-do-ze-cia');
eq('nome Unicode não fica vazio',N.limparNome('名字 零'),'名字-零');
eq('nome só de separadores ganha fallback',N.limparNome('... / \\'),'documento');
certo('nome longo Unicode limitado em bytes',Buffer.byteLength(N.limparNome('名字 '.repeat(100)))<=96);

certo('busca ignora acentos e combina termos', N.combinaBusca('ZE 0069',['Bar do Zé','0069']));
errado('busca preserva zeros de etiqueta', N.combinaBusca('0069',['69']));
errado('termo ausente impede falso resultado', N.combinaBusca('Zé faltando',['Bar do Zé']));

/* ── ordenação ────────────────────────────────────────────── */
const ts = ms => ({toDate: () => new Date(ms)});
const ordenado = N.ordenar([
  {id:'velha', atualizadoEm: ts(1000)},
  {id:'nova',  atualizadoEm: ts(9000)},
  {id:'meio',  atualizadoEm: ts(5000)}
]).map(o => o.id);
eq('mais recente primeiro', ordenado, ['nova','meio','velha']);

/* ── o service worker conhece tudo o que a página pede? ──────
   Esta apanhou-me: separei o CSS para style.css e esqueci-o na lista do
   sw.js. Sem rede, o aplicativo abria sem estilo nenhum — e é defeito
   que só aparece longe do escritório, onde não há como consertar. */
const fs = require('fs'), caminho = require('path');
const raiz = caminho.join(__dirname, '..');
const html = fs.readFileSync(caminho.join(raiz, 'index.html'), 'utf8');
const sw   = fs.readFileSync(caminho.join(raiz, 'sw.js'), 'utf8');

const manifesto=JSON.parse(fs.readFileSync(caminho.join(raiz,'release-manifest.json'),'utf8'));
const pedidos=[...html.matchAll(/(?:src|href)="\.\/([^"?]+)(?:\?v=\d+)?"/g)].map(m=>m[1]);
const guardados=Object.keys(manifesto.assets);

eq('tudo o que o index.html pede está guardado para o offline',
   pedidos.filter(f => !guardados.includes(f)), []);
eq('nada é guardado sem existir no disco',
   guardados.filter(f => f && !fs.existsSync(caminho.join(raiz, f))), []);
certo('há ficheiros guardados', guardados.length>5);
const crypto=require('node:crypto');
certo('hashes de todos os ficheiros coincidem',guardados.every(p=>crypto.createHash('sha256').update(fs.readFileSync(caminho.join(raiz,p))).digest('hex')===manifesto.assets[p]));

/* ── o número da versão bate nos dois lugares? ────────────────
   O rodapé mostra o número lido da cache do service worker, mas antes
   de o service worker responder mostra o que está escrito à mão no
   index.html. Quando os dois discordam, o rodapé muda de número sozinho
   ao carregar — e quem foi conferir se a atualização chegou vê um número
   que não é o de nenhuma das duas versões. Já aconteceu: sw em v11,
   index a dizer 7. */
const versaoSw = (sw.match(/const VERSAO = 'chopeiras-v(\d+)'/) || [])[1];
const versaoHtml = (html.match(/id="versaoApp">versão (\d+)</) || [])[1];
certo('o service worker declara uma versão', !!versaoSw);
eq('o número escrito no rodapé é o mesmo da cache', versaoHtml, versaoSw);

/* ── ler a lista de equipamentos a importar ───────────────────
   Esta é a peneira: o que ela deixar passar vai direto para o cadastro
   de equipamentos, e um número de etiqueta errado só aparece meses
   depois, quando a máquina volta e não casa com registro nenhum. */
global.componenteVazio = N.componenteVazio;
global.componentePreenchido = N.componentePreenchido;
const IMP = require('../importar.js');
const ler = (obj, existentes) =>
  IMP.lerListaEquipamentos(typeof obj === 'string' ? obj : JSON.stringify(obj), existentes || []);
const codNumerico = IMP.lerListaEquipamentos(JSON.stringify({equipamentos:[{codigo:69,marca:"Teste"}]}),[]);
certo("etiqueta numérica sem aspas é recusada para preservar zeros",codNumerico.problemas.some(e=>e.includes("aspas")));


eq('texto que não é JSON é recusado, sem gravar nada',
   ler('isto não é json').equipamentos.length, 0);
certo('e diz que não é JSON', /JSON/.test(ler('nada disso').problemas[0]));
certo('lista sem o campo certo é recusada', ler({bla: []}).problemas.length > 0);
certo('lista vazia é recusada', ler({equipamentos: []}).problemas.length > 0);

const umBom = {equipamentos: [{codigo:'0069', marca:'Trink Bier', compressorModelo:'NE6211E',
  compressorGas:'R22', observacoes:'do orçamento', componentes:[
    {tipo:'Compressor', marca:'Embraco', modelo:'NE6211E'}]}]};
eq('equipamento bom passa', ler(umBom).problemas, []);
eq('e chega com o número lido', ler(umBom).equipamentos[0].codigo, '0069');
eq('a ficha técnica vem junto', ler(umBom).equipamentos[0].componentes.length, 1);

certo('sem número de etiqueta é recusado',
      /etiqueta/.test(ler({equipamentos:[{marca:'x'}]}).problemas.join(' ')));

/* Um campo escrito errado é pior do que um campo faltando: grava calado
   e o app nunca mais o lê. */
certo('campo desconhecido é recusado pelo nome',
      /compressorModelo2/.test(ler({equipamentos:[{codigo:'1', compressorModelo2:'x'}]}).problemas.join(' ')));

certo('número repetido dentro da própria lista é apanhado',
      /duas vezes/.test(ler({equipamentos:[{codigo:'A1'},{codigo:'a1'}]}).problemas.join(' ')));

/* Importar duas vezes não pode duplicar a máquina — e o número da
   etiqueta não distingue maiúscula de minúscula. */
const jaTem = ler({equipamentos:[{codigo:'A1'},{codigo:'B2'}]}, ['a1']);
eq('o que já está cadastrado vem marcado',
   jaTem.equipamentos.map(e => e.jaExiste), [true, false]);

eq('componente vazio não entra na ficha',
   ler({equipamentos:[{codigo:'1', componentes:[{tipo:'', marca:'', modelo:''}]}]})
     .equipamentos[0].componentes.length, 0);

eq('provisório só é verdade quando o texto diz',
   [ler({equipamentos:[{codigo:'1'}]}).equipamentos[0].provisorio,
    ler({equipamentos:[{codigo:'1', provisorio:true}]}).equipamentos[0].provisorio],
   [false, true]);

/* ── fotos na lista de importação ─────────────────────────────
   Uma chopeira passou a poder ter várias fotos, e a lista pode trazer só
   as fotos para um equipamento já cadastrado — é o caso de quem já
   cadastrou tudo à mão e só quer juntar as imagens do documento. */
const FOTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==';

const soFotos = ler({equipamentos:[{codigo:'0069', fotos:[FOTO, FOTO]}]}, ['0069']);
eq('lista só com fotos, de equipamento já cadastrado, vira acréscimo',
   soFotos.equipamentos[0].acao, 'sofotos');
eq('e traz as fotos todas', soFotos.equipamentos[0].fotos.length, 2);

eq('equipamento novo com foto continua sendo entrada nova',
   ler({equipamentos:[{codigo:'NOVA1', marca:'x', fotos:[FOTO]}]}).equipamentos[0].acao, 'novo');

eq('já cadastrado e com campos vira atualização da ficha',
   ler({equipamentos:[{codigo:'0069', marca:'x'}]}, ['0069']).equipamentos[0].acao, 'atualizar');

/* ── o que uma atualização mexe, e o que não mexe ─────────────
   Acrescentar, nunca substituir. Quem digitou "Banco de gelo" à mão não
   o perde porque um documento trouxe outra coisa — o documento não sabe
   mais do que quem esteve com a máquina na frente. */
const linhaUp = ler({equipamentos:[{codigo:'0069', marca:'Gel Chopp', modelo:'3L',
  tipo:'Direta', compressorGas:'R22', observacoes:'ficha nova',
  componentes:[{tipo:'Compressor', modelo:'NE6211E'}]}]}, ['0069']).equipamentos[0];

const atual = {marca:'Gel Chopp', modelo:'', tipo:'Banco de gelo', compressorGas:'',
  observacoes:'o que eu já tinha escrito',
  componentes:[{tipo:'Compressor', modelo:'NE6211E', serie:''}]};
const mudanca = IMP.oQueMuda(linhaUp, atual);

eq('só preenche o que está em branco',
   Object.keys(mudanca.campos).sort(), ['compressorGas', 'modelo']);
eq('campo com valor diferente é mantido, e a tela avisa qual',
   mudanca.mantidos, ['tipo']);
certo('observações são emendadas, não trocadas',
      mudanca.observacoes.indexOf('o que eu já tinha escrito') === 0
      && mudanca.observacoes.indexOf('ficha nova') > 0);
eq('componente que já está na ficha não entra duas vezes',
   mudanca.componentes.length, 0);

const compA={tipo:"Compressor",marca:"Marca A",modelo:"M",serie:"",spec:"1/3",obs:"original"};
const compB={...compA,serie:"0002"};
eq("multiconjunto sem série preserva uma linha adicional declarada",IMP.planejarComponentesImportados([compA],[compA,compA]).componentes,[compA]);
eq("reimportação da multiplicidade exata não acrescenta",IMP.planejarComponentesImportados([compA,compA],[compA,compA]).componentes,[]);
certo("sem série e observação divergente exige conferência",IMP.planejarComponentesImportados([compA],[{...compA,obs:"outra"}]).problemas.length);
certo("série idêntica com especificação divergente exige conferência",IMP.planejarComponentesImportados([compB],[{...compB,spec:"outra"}]).problemas.length);
certo("série repetida na fonte bloqueada",IMP.planejarComponentesImportados([],[compB,compB]).problemas.length);
eq("séries distintas preservam registros separados",IMP.planejarComponentesImportados([compB],[{...compB,serie:"0003"}]).componentes.length,1);
/* Importar a mesma lista duas vezes não pode emendar o mesmo texto de
   novo — senão a ficha cresce a cada toque no botão. */
const outraVez = IMP.oQueMuda(linhaUp,
  Object.assign({}, atual, {observacoes: mudanca.observacoes}));
eq('reimportar não emenda as mesmas observações outra vez', outraVez.observacoes, null);

/* Um endereço http aqui gravaria um link que um dia deixa de responder,
   e a ficha ficaria com um quadrado vazio sem ninguém saber porquê. */
/* O engano mais provável: o número da etiqueta na lista não é o mesmo
   que foi cadastrado. Criar a máquina na mesma faria nascer uma chopeira
   em branco, com fotos penduradas e mais nada. */
eq('fotos para um número que não existe não criam equipamento nenhum',
   ler({equipamentos:[{codigo:'NAO-EXISTE', fotos:[FOTO]}]}).equipamentos[0].acao, 'naoachei');

certo('foto que não é imagem embutida é recusada',
      /não é uma imagem/.test(
        ler({equipamentos:[{codigo:'1', fotos:['http://sitio/foto.jpg']}]}).problemas.join(' ')));
certo('miniatura inválida também é recusada',
      /miniatura/.test(
        ler({equipamentos:[{codigo:'1', thumb:'nada disto'}]}).problemas.join(' ')));

const problemasFoto=f=>ler({equipamentos:[{codigo:'1',fotos:[f]}]}).problemas.join(" ");
certo("base64 malformado recusado",problemasFoto('data:image/jpeg;base64,@@@=').includes('base64 inválido'));
certo("conteúdo incompatível com MIME recusado",problemasFoto(FOTO.replace("image/png","image/jpeg")).includes('tipo declarado'));
certo("foto acima do limite atual do documento bloqueada",problemasFoto('data:image/jpeg;base64,'+'A'.repeat(800000)).includes('800'));
certo("miniatura acima de 20 mil bloqueada",ler({equipamentos:[{codigo:'1',thumb:'data:image/jpeg;base64,'+'A'.repeat(20000)}]}).problemas.join(" ").includes('20'));
certo("fotos deve ser lista",ler({equipamentos:[{codigo:'1',fotos:FOTO}]}).problemas.join(" ").includes("fotos deve ser uma lista"));
eq("PNG sintético correto aceito",ler({equipamentos:[{codigo:'1',fotos:[FOTO],thumb:FOTO}]}).problemas,[]);

/* ── chamados na lista de importação ──────────────────────────
   Serviço feito em campo, sem chamado aberto antes. É a porta pela qual
   entra uma ordem de serviço inteira — e uma ordem errada vira laudo
   errado na mão do cliente, por isso a peneira aqui é apertada. */
global.STATUS = N.STATUS;
for(const nome of ["hojeISO","diaCivilValido","instanteOrdenacaoDiaSC","instanteRegistrado","dataCivil"])global[nome]=N[nome];
const cham = (c, cods, refs) => IMP.lerListaEquipamentos(
  JSON.stringify({chamados: Array.isArray(c) ? c : [c]}), cods || [], refs || []);

const bom = {ref:'at-01', chopeiraCodigo:'0069', status:'entregue', quando:'2026-12-04',
  problemaRelatado:'Pressostato travado.',
  servicos:[{tipo:'Outro', detalhe:'Pressostato destravado.'}]};

eq('chamado bom passa', cham(bom, ['0069']).problemas, []);
eq('data histórica civil preservada sem horário de serviço', [cham(bom,['0069']).chamados[0].dataAtendimento,cham(bom,['0069']).chamados[0].servicos[0].quando,cham(bom,['0069']).chamados[0].quando],['2026-12-04','2026-12-04','2026-12-04T15:00:00.000Z']);
certo('data de atendimento ausente não vira data da importação',/informe a data/.test(cham({...bom,quando:''},['0069']).problemas.join(' ')));
certo('dia histórico impossível bloqueado',/não é uma data/.test(cham({...bom,quando:'2026-02-30'},['0069']).problemas.join(' ')));
eq('e vem pronto para abrir', cham(bom, ['0069']).chamados[0].acao, 'novo');
eq('com o serviço junto', cham(bom, ['0069']).chamados[0].servicos.length, 1);

/* Reimportar o mesmo arquivo não pode abrir a mesma ordem outra vez —
   duas OS do mesmo atendimento, e nenhuma errada o bastante para
   alguém reparar. */
eq('ref já usada exige resolver o registro completo, não assumir duplicata',
   cham(bom, ['0069'], ['at-01']).chamados[0].acao, 'conferirRef');
eq('referência NFC e caixa mantém acento',IMP.chaveRefImportacao('  CAFÉ  '),IMP.chaveRefImportacao('Cafe\u0301'));
certo('referência sem acento não é identidade exata',IMP.chaveRefImportacao('cafe')!==IMP.chaveRefImportacao('café'));
eq('referência semelhante só serve para conferência',IMP.refParecida('cafe'),IMP.refParecida('café'));
certo('referência semelhante na lista bloqueada',cham([bom,{...bom,ref:'AT-01'}],['0069']).problemas.length);
certo('chamado sem ref é recusado',
      /sem "ref"/.test(cham({chopeiraCodigo:'0069', status:'aberto'}, ['0069']).problemas.join(' ')));

eq('chamado para máquina que não existe não é aberto',
   cham(bom, []).chamados[0].acao, 'naoachei');

certo('status inventado é recusado pelo nome',
      /não existe/.test(cham(Object.assign({}, bom, {status:'pronto'}), ['0069']).problemas.join(' ')));

/* Data no futuro é engano de digitação, e desarruma agenda e laudo. */
certo('data no futuro é recusada',
      /futuro/.test(cham(Object.assign({}, bom, {quando:'2099-01-01'}), ['0069']).problemas.join(' ')));
certo('data que não é data é recusada',
      /não é uma data/.test(cham(Object.assign({}, bom, {quando:'ontem'}), ['0069']).problemas.join(' ')));

/* Mesma exigência da tela de serviços: ou diz o que fez, ou qual peça entrou. */
certo('serviço sem detalhe e sem peça é recusado',
      /o que foi feito/.test(cham(Object.assign({}, bom,
        {servicos:[{tipo:'Outro'}]}), ['0069']).problemas.join(' ')));
eq('serviço de troca passa só com a peça',
   cham(Object.assign({}, bom, {servicos:[{tipo:'Troca de peça',
     componente:{tipo:'Compressor', modelo:'NE6211E'}}]}), ['0069']).problemas, []);

certo('campo desconhecido no chamado é recusado pelo nome',
      /xpto/.test(cham(Object.assign({}, bom, {xpto:1}), ['0069']).problemas.join(' ')));

/* O chamado pode apontar para uma máquina criada na mesma importação. */
const juntos = IMP.lerListaEquipamentos(JSON.stringify({
  equipamentos:[{codigo:'NOVA-1', marca:'x'}],
  chamados:[{ref:'r1', chopeiraCodigo:'NOVA-1', status:'concluido',quando:'2026-12-04',
             servicos:[{tipo:'Limpeza', detalhe:'Higienizada.'}]}]}), [], []);
eq('chamado acha a máquina que entra na mesma importação',
   [juntos.problemas.length, juntos.chamados[0].acao], [0, 'novo']);

/* ── o catálogo do Giba Compressores ──────────────────────────
   É um arquivo de dados, e arquivo de dados estraga calado: basta uma
   vírgula a mais, ou o gerador rodar com a tabela errada, para o botão
   "Trazer do Compressores" passar a trazer meia dúzia de itens sem que
   nada dê erro. */
const cat = JSON.parse(fs.readFileSync(caminho.join(raiz, 'pecas-compressores.json'), 'utf8'));
const pecas = cat.pecas || [];

certo('o catálogo traz o acervo inteiro, não um pedaço', pecas.length > 350);
certo('o material elétrico entrou no catálogo',
      pecas.filter(p => p.aplicacao === 'Material elétrico').length > 150);
certo('os compressores entraram no catálogo',
      pecas.filter(p => p.aplicacao === 'Compressor').length > 100);
eq('nenhuma peça do catálogo chega com preço de fábrica',
   pecas.filter(p => p.precoVenda !== 0).length, 0);
eq('toda peça do catálogo tem descrição e unidade',
   pecas.filter(p => !p.descricao || !p.unidade).length, 0);

/* A importação recusa repetido por código OU por descrição. Se o
   próprio arquivo trouxer repetidos, a segunda importação fica a
   comparar consigo mesma e o técnico vê a peça duas vezes na lista. */
const codigos = pecas.map(p => (p.codigo || '').toLowerCase()).filter(Boolean);
eq('sem código repetido dentro do catálogo', codigos.length - new Set(codigos).size, 0);
const descr = pecas.map(p => (p.descricao || '').toLowerCase());
eq('sem descrição repetida dentro do catálogo', descr.length - new Set(descr).size, 0);

/* O técnico procura pelo modelo escrito no compressor, não pelo código
   do relé — e quem carrega essa ligação são as observações. */
certo('dá para chegar ao relé pelo modelo do compressor',
      pecas.some(p => p.aplicacao === 'Material elétrico'
        && /FG70AK/.test(p.observacoes || '')));

/* ── as regras do Firestore dizem o que devem dizer? ─────────
   Não substituem o emulador, mas apanham o esquecimento: um campo novo
   que a regra devia proteger e não protege. Duas destas falhas já
   aconteceram nesta sessão. */
const regras = fs.readFileSync(caminho.join(raiz, 'firestore.rules'), 'utf8');

certo('a foto tem teto de tamanho',      /dataUrl\.size\(\) <= \d+/.test(regras));
certo('o chamado nasce com campos fechados', /keys\(\)\.hasOnly\(/.test(regras));
certo('o bloqueio trava a auto-liberação',
      /get\('bloqueado', false\) != true/.test(regras));
eq('nenhum campo de acesso fica desprotegido na regra do próprio nome',
   ['ativo','papel','clienteId','email','bloqueado']
     .filter(c => !new RegExp("hasAny\\(\\[[^\\]]*'" + c + "'").test(regras)), []);
certo('o chamado do cliente continua a nascer como aberto',
      /request\.resource\.data\.status == 'aberto'/.test(regras));

eq("estado vazio",N.estadoInformacao("  "),"ausente");
eq("estado explicitamente desconhecido",N.estadoInformacao("Não sei"),"desconhecido");
eq("zero da etiqueta é informação",N.estadoInformacao("000"),"informado");
eq("sem dados não é inventado",N.estadoInformacao("Sem dados"),"desconhecido");
const ficha={codigo:"000",marca:"Marca A",modelo:"Modelo A",compressorModelo:"não sei",compressorGas:"",componentes:[{tipo:"Compressor",serie:"X"}],fotos:["legado"]};
eq("resumo desconhecido não inferido da ficha",N.pendenciasFicha(ficha),[
  {chave:"compressor",rot:"Modelo no resumo do compressor a confirmar",estado:"desconhecido"},
  {chave:"gas",rot:"Gás no resumo do compressor não informado",estado:"ausente"}
]);
eq("ficha não muda após conferência",ficha.compressorModelo,"não sei");
eq("referência de foto legada conta",N.pendenciasFicha({...ficha,fotos:[],fotoId:"ref"}).some(x=>x.chave==="foto"),false);
eq("componentes vazios não contam",N.pendenciasFicha({...ficha,componentes:[{}]}).some(x=>x.chave==="componentes"),true);
const eqs=[{id:"a",clienteId:"c1",codigo:"0007",componentes:[{serie:"S-2"}]},
  {id:"b",clienteId:"c2",codigo:"X"},{id:"c",clienteId:"c1",codigo:"DUP"},
  {id:"d",clienteId:"c1",codigo:"dup"}];
eq("sem empresa não resolve",N.resolverEtiqueta(eqs,"","0007",true).tipo,"incompleto");
eq("zeros preservados",N.resolverEtiqueta(eqs,"c1","7",true).tipo,"nova");
eq("etiqueta repetida bloqueia",N.resolverEtiqueta(eqs,"c1","DuP",true).tipo,"ambigua");
eq("empresa divergente bloqueia admin",N.resolverEtiqueta(eqs,"c1","X",true).tipo,"divergente");
eq("cliente não recebe informação externa",N.resolverEtiqueta(eqs,"c1","X",false).tipo,"nova");
eq("série não vira etiqueta",N.resolverEtiqueta(eqs,"c1","S-2",true).tipo,"serie");
eq("consulta exata preserva vínculo",N.resolverEtiqueta(eqs,"c1"," 0007 ",true),{tipo:"existente",id:"a"});
const catTeste=[{id:"p1",descricao:"Peça Á",codigo:"007",unidade:"un",precoVenda:12.34,observacoes:"original"}];
const conferirPecas=(linhas,cat=catTeste)=>{const erros=[];return {itens:IMP.lerPecas(linhas,erros,cat),erros};};
certo("preço zero válido",IMP.precoValidoImportacao(0));
errado("preço textual inválido",IMP.precoValidoImportacao("0"));
errado("preço fracionário de centavo",IMP.precoValidoImportacao(0.001));
errado("preço infinito inválido",IMP.precoValidoImportacao(Infinity));
certo("preço decimal válido",IMP.precoValidoImportacao(19.99));
eq("prévia velho e novo preserva zero",conferirPecas([{descricao:"Peça Á",codigo:"007",precoVenda:0}]).itens.map(x=>[x.id,x.precoAntigo,x.precoVenda]),[["p1",12.34,0]]);
certo("descrição parecida não vira novo item",conferirPecas([{descricao:"PECA A",precoVenda:2}]).erros.length);
certo("código divergente bloqueia",conferirPecas([{descricao:"Peça Á",codigo:"7",precoVenda:2}]).erros.length);
certo("unidade divergente bloqueia",conferirPecas([{descricao:"Peça Á",unidade:"kg",precoVenda:2}]).erros.length);
certo("código igual e descrição diferente bloqueia",conferirPecas([{descricao:"Outra peça",codigo:"007",precoVenda:2}]).erros.length);
certo("ambiguidade cadastro bloqueia",conferirPecas([{descricao:"Peça Á",precoVenda:2}],catTeste.concat({...catTeste[0],id:"p2"})).erros.length);
certo("preço anterior inválido não vira zero",conferirPecas([{descricao:"Peça Á",precoVenda:0}],[{...catTeste[0],precoVenda:""}]).erros.length);
certo("descrições próximas na mesma lista bloqueiam",conferirPecas([{descricao:"Peça B",precoVenda:2},{descricao:"PECA  B",precoVenda:3}]).erros.length);
certo("código repetido na lista bloqueia",conferirPecas([{descricao:"Peça B",codigo:"08",precoVenda:2},{descricao:"Peça C",codigo:"08",precoVenda:3}]).erros.length);
errado("assinatura inclui código e unidade",IMP.assinaturaPrecos([{descricao:"Peça Á"}],catTeste)===IMP.assinaturaPrecos([{descricao:"Peça Á"}],[{...catTeste[0],unidade:"kg"}]));
eq("preço vazio não é zero",N.decimalCadastro("",2),null);
eq("zero explícito",N.decimalCadastro("0",2),0);
eq("preço BRL agrupado",N.decimalCadastro("1.234,56",2),1234.56);
eq("preço com texto rejeitado",N.decimalCadastro("abc10",2),null);
eq("negativo rejeitado",N.decimalCadastro("-2",2),null);
eq("fração centavo rejeitada",N.decimalCadastro("0,001",2),null);
eq("centavo arredondado por linha",N.centavosLinha({qtd:"0,5",valorUnit:"0,01"}),1);
eq("quantidade zero rejeitada",N.centavosLinha({qtd:0,valorUnit:3}),null);
const calculoEstrito=N.calcularOrcamento([{tipo:"peca",descricao:"A",qtd:0.5,valorUnit:0.01},{tipo:"servico",descricao:"B",qtd:0.5,valorUnit:0.01}]);
eq("duas linhas somam centavos exibidos",calculoEstrito.total,0.02);
errado("descrição ausente não some",N.calcularOrcamento([{tipo:"peca",descricao:"",qtd:1,valorUnit:5}]).valido);
errado("preço ausente impede total",N.calcularOrcamento([{tipo:"servico",descricao:"A",qtd:1,valorUnit:""}]).valido);
certo("zero explícito é válido",N.calcularOrcamento([{tipo:"servico",descricao:"Garantia",qtd:1,valorUnit:0}]).valido);
certo("histórico de aprovação protege",N.orcamentoProtegido({orcamento:{},historico:[{status:"orcamento_aprovado"}]}));
errado("total divergente impede aprovação",N.orcamentoConferido({...calculoEstrito,total:0.01}));
certo("total válido",N.orcamentoConferido(calculoEstrito));
const capaComp={tipo:"Capacitor",marca:"Fictícia",modelo:"A",serie:"001",spec:"",obs:""};
const capbComp={...capaComp,modelo:"B",serie:"002"};
eq("múltiplos tipos iguais reordenados não geram mudança",N.mudancasComponentes([capaComp,capbComp],[capbComp,capaComp]),[]);
eq("multiconjunto de registros iguais não desaparece",N.compararComponentes([capaComp,capaComp],[capaComp]).retirados.length,1);
eq("mesma série única: revisão de dados",N.compararComponentes([capaComp,capbComp],[{...capaComp,obs:"nota"},capbComp]).atuais.map(x=>x.estado),["revisado","igual"]);
eq("série diferente não comprova substituição",N.mudancasComponentes([capaComp,capbComp],[{...capaComp,serie:"003"},capbComp]).map(x=>x.natureza),["Registro acrescentado","Registro retirado da ficha"]);
eq("serial desconhecido não identifica peça",N.compararComponentes([{...capaComp,serie:"s/n"}],[{...capbComp,serie:"s/n"}]).atuais[0].estado,"acrescentado");
eq("série duplicada não determina revisão",N.compararComponentes([capaComp,{...capbComp,serie:"001"}],[{...capaComp,modelo:"C"},{...capbComp,serie:"001",modelo:"D"}]).atuais.map(x=>x.estado),["acrescentado","acrescentado"]);
/* ── resultado ────────────────────────────────────────────── */
console.log('');
if(falhas.length){
  console.log('  ' + ok + ' passaram, ' + falhas.length + ' FALHARAM\n');
  falhas.forEach(f => console.log('  ✗ ' + f + '\n'));
  process.exit(1);
}
console.log('  ' + ok + ' verificações do núcleo, todas certas.\n');
