# Chopeiras — gestão de manutenção

👉 quando publicado: `https://jiomavj-tech.github.io/chopeiras/`

Cadastro das chopeiras de cada cliente, com acesso controlado: o cliente entra com a conta Google
dele e vê apenas os equipamentos da própria empresa. O Giba vê e mantém tudo.

**Versão 75 (28/12/2026).** Cadastro, chamados, serviços, orçamentos, laudos e relatórios foram revisados com foco em uso no celular, preservação de histórico, confirmação no servidor e funcionamento offline limitado. A demonstração é um ambiente separado para aprender sem modificar cadastros reais. O que continua de fora está no fim.

## Experimentar sem configurar nada

Enquanto o Firebase não estiver ligado — ou acrescentando `?demo` ao endereço — o aplicativo abre
em **modo demonstração**: um banco de exemplo que vive dentro do navegador, com duas empresas,
três chopeiras, um orçamento à espera de resposta e um serviço já entregue com laudo.

Dá para percorrer tudo, dos dois lados: a faixa no topo tem o botão **Ver como o cliente**, que
troca de papel sem sair da página, e **Recomeçar**, que devolve o exemplo ao estado inicial. Nada
sai do aparelho e nada ali é real — é para ver como funciona antes de ligar ao Firebase.

## O que já funciona

**Portão de acesso.** Login com conta Google. Quem entra pela primeira vez cai numa fila e não vê
nada até ser aprovado — e ninguém se aprova a si próprio, nem por erro de programação: a regra que
proíbe está em `firestore.rules`, conferida no servidor do Google, não nesta página.

**Convite por e-mail.** Ao cadastrar a empresa, escrevem-se os e-mails que podem entrar por ela.
Quem entrar com convite válido pode ser ligado à empresa após confirmação do perfil no servidor. Conta ativa ou bloqueada não é readmitida automaticamente por convite. A titularidade global de convites legados não pode ser garantida só pelas regras atuais: confira e-mails e vínculos antes de aprovar.
Sem isto, um e-mail novo a aparecer no painel não teria como ser ligado à empresa certa — e aprovar
às cegas é como alguém acaba a ver a chopeira do vizinho.

**Cadastro de empresas.** CNPJ com máscara e conferência dos dois dígitos verificadores (avisa na
hora se não bater, e recusa CNPJ repetido noutra empresa), razão social, nome fantasia, endereço,
contato e WhatsApp, usado apenas mediante prévia e ação explícita.

**Cadastro de chopeiras.** Número da etiqueta (é por ele que se busca), empresa dona, local de
instalação, marca, modelo, tipo, torneiras, e os dados do compressor: marca, modelo, potência, gás
e aplicação. Fotos novas reduzidas no aparelho; galeria e referências antigas preservadas.

**Painel de acessos.** Quem está na fila, quem já entrou, a que empresa cada um pertence, e os
botões de aprovar e bloquear. Aprovar alguém sem empresa ligada dá aviso antes — essa pessoa
entraria e não veria nada.

**Chamado aberto pelo cliente.** Ele digita o número da etiqueta e o app busca no cadastro dele:
se achar, mostra a ficha para confirmar; se não achar, deixa enviar assim mesmo e a chopeira entra
como **provisória**, para o Giba completar depois — um chamado não pode esperar o cadastro ficar
perfeito. Desde que a etiqueta seja identificada e conferida, inclusive para provisórias. Até três fotos, e o problema escrito ou **ditado**. A abertura exige confirmação no servidor, e não confunde série de peça com etiqueta.

**Pessoa física, além de empresa.** O cadastro aceita CNPJ ou CPF, com máscara e conferência dos
dígitos em ambos, e recusa documento repetido. Quem trabalha em nome próprio não tem de inventar
uma empresa para ser atendido.

**Ficha técnica da chopeira.** Os componentes da máquina, um a um — compressor, pressostato KP1,
capacitores, solenoide, relé, bomba — com marca, modelo, **número de série** e especificação. São
três coisas separadas, de propósito: o que ela tem **hoje**, a **ficha original** congelada na
primeira vez, e o **histórico de trocas**. Cada peça aparece marcada como original, trocada,
acrescentada ou retirada, com o que era antes ao lado. É o que responde "o que esta máquina tinha
e o que já foi substituído" sem depender da memória de ninguém.

**Serviços executados.** Nem todo serviço é troca de peça: limpeza, ajuste do pressostato, carga
de gás e regulagem são a maior parte do trabalho. Cada chamado regista o que foi feito, e o
cliente vê. A troca é um dos tipos, e o único que mexe na ficha da chopeira — uma lista só, para
não haver duas a divergir sobre a mesma máquina. Concluir sem nada registado dá aviso antes.

**Relatório de manutenção.** Na ficha da chopeira, para o Giba e para o cliente: o histórico da
máquina numa folha, cada passagem com data, número do laudo, o problema em uma linha e o que foi
feito, distinguindo serviços registrados das trocas físicas confirmadas. É a resposta a "o que já fizeram nesta chopeira?" sem
abrir laudo por laudo.

**Prazos que aparecem.** Os recados ao cliente trazem a data: *"Passamos para buscar dia 26/08"*,
*"Levamos de volta dia 02/09"*. O orçamento diz o valor, em quantos dias fica pronto e até quando
responder. E vence de facto: passada a validade, os botões de aprovar desaparecem e ambos os lados
leem o que fazer — aprovar preço de três meses atrás é fechar por um valor que já não existe.

**Semana que cobra.** Além das datas de recolha e entrega, assinala o que empacou dentro da
oficina: orçamento sem resposta há N dias (vermelho acima de sete), orçamento vencido, e há quanto
tempo está à espera de peça. Antes, um chamado podia ficar três semanas parado sem nada a
assinalá-lo, porque o grupo "na oficina" não tinha data nenhuma.

**Convidar o cliente.** Botão na aba Clientes, com prévia do destinatário e da mensagem. Confirme o contato, escolha WhatsApp, copiar ou compartilhar; o aplicativo não envia a mensagem. Para novo cadastro, peça nome e e-mail, e receba documento somente por canal combinado quando necessário.

**Catálogo do app de compressores.** Botão que traz 398 itens: os componentes do circuito da
chopeira, 166 compressores (Embraco da tabela de equivalência, Elgin e Tecumseh), 33 ventiladores
e 189 itens de material elétrico. Traz só o que ainda não existe, em etapas confirmadas, com **preço não definido**: o valor é do Giba, não do catálogo. Zero digitado e preço ausente são distintos.

O material elétrico é o que faltava e é o que mais se troca: relé de partida, protetor térmico,
capacitor de partida e de marcha, relé amperométrico DICOM, kit de relé e de protetor Tecumseh
(com o código antigo ao lado do novo) e PTC — **cada um com o número de peça**, não só o nome.

Busca-se pelo modelo do compressor, que é o que está escrito na máquina. Cada item de material
elétrico guarda nas observações a que compressores serve e em que tensão; cada compressor guarda
os modelos que substitui. Digita-se `FG70AK` e aparecem o relé `513506090` e o protetor
`13554056`, com a tensão de cada um. Sem isso o catálogo seria uma lista de nomes que só serve
para quem já sabe o nome.

Capacitor não tem número de peça: o que o identifica é a faixa em µF e a tensão, e é assim que
está na descrição — procurar por um código que não existe em catálogo nenhum só faria perder
tempo na frente do cliente.

O arquivo é **dado gerado**: corrigir uma tabela aqui seria perder a correção na próxima vez. As
tabelas moram no app de compressores, e é lá que se mexe. Depois:

```
node ferramentas/gerar-catalogo.mjs            # procura em ../giba-compressores/index.html
node ferramentas/gerar-catalogo.mjs /outro/caminho/index.html
node testes/unidade.js                         # apanha catálogo truncado, repetido ou com preço
```

O arquivo gerado de referência não é tabela de venda; sua marcação de preço zero não vira preço real na importação. Valores existentes são preservados; o Giba informa explicitamente os preços de venda.

**A busca não perde o teclado.** Com a lista grande, procurar é a única forma de usar o cadastro —
e a tela inteira era redesenhada a cada tecla, o que apagava a caixa de busca e escrevia outra
igual. No telemóvel o teclado fechava e entrava só a primeira letra. Agora troca-se apenas a
lista: a caixa fica de pé, com o cursor onde estava. Vale para peças, chopeiras e clientes —
as três tinham o mesmo defeito.

**Busca de histórico e equipamentos (v24).** Chamados distingue abertos, encerrados e todos,
com contagens e busca por etiqueta, status e problema; o administrador também busca cliente e OS.
Em Chopeiras é possível combinar marca/modelo/local/componente e série atual sem converter
série em patrimônio: a etiqueta cadastrada e a série do componente aparecem separadas.
A busca não cria nem muda vínculo, e no lado do cliente fica restrita à empresa ligada à conta.
Os filtros são reiniciados quando muda a identidade/conta.

**Importar uma lista de equipamentos.** Em Chopeiras, botão **Importar lista** (só o
administrador). Serve para quando chega um cliente com vinte máquinas de uma vez: em vez de vinte
telas de cadastro, entra a lista pronta, em JSON, colada ou escolhida como arquivo do aparelho.

Nada é gravado antes de você conferir. O **Conferir** mostra quantos entram, quais já estão
cadastrados (pelo número da etiqueta, sem ligar a maiúscula) e quais vêm marcados como
provisórios. Se a lista tiver qualquer problema — número de etiqueta repetido, equipamento sem
número, um campo escrito errado — ele recusa a lista inteira e nomeia o problema, em vez de gravar
metade.

Campo escrito errado é recusado de propósito: `compressorModelo2` gravaria calado e o aplicativo
nunca mais leria aquele valor. É melhor parar na conferência.

**Proteções da conferência (v20).** Informe etiquetas e o campo chopeiraCodigo entre aspas, mantendo
zeros à esquerda. Nunca se usa série de componente como etiqueta. A conferência recusa códigos
duplicados no cadastro, incompatibilidade da empresa escolhida e código novo que coincida
com série de componente já registrada; apresenta o proprietário real dos registros existentes.
Se a lista, o destino ou o cadastro carregado mudar, confira novamente. Em interrupção, confira
o que já entrou antes de preparar a lista restante; não repita automaticamente.
A importação tem conferência e confirmação por etapas, com recibo da tentativa incerta. Não é uma única transação global do arquivo inteiro; confira o que foi confirmado antes de seguir em outro aparelho.

**Fotos.** A lista pode trazer fotos, embutidas como `data:image/jpeg;base64,...` — e um
equipamento passa a poder ter **várias**: a máquina, o compressor, a plaqueta, a etiqueta de
série. É isso que se quer olhar quando ela volta e ninguém lembra como estava. A ficha mostra
todas numa galeria.

**Conferência das imagens (v25).** Antes de liberar a importação verifica formato base64,
assinatura JPEG/PNG/WebP, limite de 800.000 caracteres por foto (mesmo das regras existentes),
miniatura pequena de até 20.000 caracteres e abertura de cada imagem pelo navegador,
uma por vez. Arquivos inválidos são nomeados na prévia e nada é escrito. A foto válida é
preservada sem recompressão. Se a carga do cadastro falhou, é preciso atualizar e conferir
novamente; o aviso distingue dados locais de uma falha de leitura.

Uma linha que traz **só o número e as fotos** é entendida como "junta estas fotos ao que já está
cadastrado": acrescenta à galeria, sem tocar em nada do que você já preencheu, e sem apagar foto
que já lá estivesse. É o caso de quem cadastrou à mão e tem as fotos noutro lugar.

**Ficha nova para quem já existe.** Uma linha com o número de um equipamento já cadastrado e com
campos preenchidos é entendida como ficha nova: é o caso de um segundo levantamento da mesma
máquina. Aí vale a mesma regra de sempre — **acrescentar, nunca substituir**:

- campo em branco no cadastro: é preenchido;
- campo que já tem valor: **fica como está**, e a conferência diz qual e porquê. O documento não
  sabe mais do que quem esteve com a máquina na frente;
- observações: emendadas ao que já estava escrito, nunca trocadas, e sem repetir se a mesma ficha
  for importada duas vezes;
- componentes: conserva multiplicidade, marca, modelo, série, especificação e observações; correspondência parcial não prova troca física nem substitui registro antigo.

Se não houver nada a mudar, a tela diz isso em vez de prometer uma gravação que não muda nada.

Se o número dessa linha não bater com equipamento nenhum, as fotos **não entram** e a tela nomeia
os números que não achou. Cadastrar na mesma faria nascer uma chopeira em branco, com fotos
penduradas e mais nada — que é pior do que não fazer.

**Edição manual de fotos (v26).** Acrescentar uma foto pela ficha conserva todas as referências
anteriores, inclusive o fotoId legado, e preserva a capa já cadastrada. O vínculo da nova foto
é acrescentado ao array; nenhuma foto antiga é apagada automaticamente, nem se a gravação da
ficha falhar. A tentativa novamente na mesma ficha só reutiliza a foto nova após conferência
do arquivo recém-enviado. Referência que não abre é indicada como indisponível, sem exclusão.
Respostas atrasadas de imagem não podem preencher outra ficha após navegação. A interface desativa/reativa equipamento e arquiva/desarquiva cliente, preservando referências e histórico; arquivar cadastro não revoga acesso.

**Chamado com o serviço já feito.** A lista pode trazer `chamados`, e isso tapa um buraco: o
trabalho feito em campo, sem chamado aberto antes, não tinha como entrar. Ficava escrito nas
observações da chopeira — onde não vira laudo e não conta como histórico.

```json
{"chamados": [{
  "ref": "pressostato-04dez",          // obrigatório: impede abrir a mesma OS duas vezes
  "chopeiraCodigo": "230811-00015698",
  "status": "concluido",
  "quando": "2026-12-04",
  "problemaRelatado": "Pressostato travado.",
  "servicos": [{"tipo": "Outro", "detalhe": "Pressostato destravado."}]
}]}
```

O chamado nasce **no estado em que o serviço realmente está**, e a escadinha de status pela qual
ele não passou **não é inventada**: o histórico leva a abertura e o estado atual, ambos na data do
atendimento, e diz que veio de registo de campo. Um laudo que afirma uma recolha que não houve é
pior do que um histórico curto.

A data obrigatória é a do atendimento, não a da importação, para o chamado cair na semana certa. Informe AAAA-MM-DD (dia de Santa Catarina, sem inventar hora) ou um instante ISO com fuso explícito. Como é
registro do que já passou, não acende aviso de não lido para ninguém. Componentes da OS histórica ficam no histórico; não provam que ainda estão na máquina. A ficha atual só muda mediante indicação explícita e conferência.

Recusa, nomeando o problema: status que não existe, data ausente, inválida ou no futuro, serviço sem dizer o que foi
feito nem qual peça entrou, chamado apontando para máquina não cadastrada, e `ref` repetida.

**Tabela de preços.** A lista pode trazer `pecas`, que entram no cadastro de peças e serviços —
e é de lá que o orçamento é montado, escolhendo da lista em vez de digitar. Enquanto a tabela
vive só numa planilha, cada orçamento é digitado à mão, e é aí que o preço sai diferente do
combinado.

Reimportar uma tabela revista **muda o preço** do que já existe, que é o objetivo; mas a tela diz
item a item de quanto para quanto, antes de gravar. O resto do item — o que você tiver escrito à
mão nele — fica. Preço tem de vir como número: um `"R$ 150,00"` entre aspas é recusado, porque
viraria texto e o orçamento somaria zero sem avisar.

A lista **não mora neste repositório**, e não deve morar. A página é pública: a relação de
equipamentos de um cliente, com patrimônio e número de série, não pode ficar numa URL que qualquer
pessoa abre. Por isso a tela recebe o arquivo do seu aparelho, e não um arquivo publicado ao lado
do aplicativo.

**Agenda do Google.** Após confirmar o status, clique em **Sincronizar agenda Google** e confirme a ação; **remarcar muda a
data no mesmo compromisso** em vez de duplicar — o id do evento fica guardado na ordem. Ao sincronizar, apagar a
data remove o compromisso vinculado. Precisa de um Client ID, explicado em
[`MANUAL-AGENDA-GOOGLE.md`](MANUAL-AGENDA-GOOGLE.md); sem ele, cada chamado mostra um link que abre
a agenda já preenchida.

**Reenvio da Agenda (v22).** Uma remarcação com erro temporário/autenticação não cria outro
compromisso. Só ausência confirmada pela API permite recriação. IDs de novas recolhas e entregas
são estáveis por OS/etapa e o app recupera uma criação sem resposta quando a marca privada coincide.
Exclusão sem confirmação mantém o ID anterior. Pedidos simultâneos na mesma aba são serializados;
se a Agenda não confirmar, há aviso para conferir antes de remarcar. Casos com conflito não confirmado
não são resolvidos automaticamente. Teste 7 usa API simulada, sem enviar nada ao Google.

**Trabalha sem internet.** Consultas em cache e formulários permitem preparar o trabalho, e as alterações comuns que admitem fila aguardam a conexão. Operações críticas (abertura e status de OS, orçamento, ficha, serviços e importação) exigem conferência/confirmação do servidor; conserve o formulário aberto até voltar o sinal. O catálogo de peças também fica no aparelho.
Desde a versão 18 a faixa distingue alteração aguardando confirmação, falha e recarga com escrita
não confirmada. Advertências ficam na sessão da aba por conta, sem guardar conteúdo de clientes ou
erros, e só somem após conferência manual. Se a persistência não estiver disponível, não se presume
que a escrita esteja guardada no aparelho; mantenha o app aberto. Não reenvie uma operação sem
conferir o registro, especialmente pedidos e orçamentos.

**Estado da consulta (v23).** O botão de atualizar só confirma atualização do servidor quando
as consultas retornam confirmação. Dados locais são identificados; se a consulta falhar, o aviso
continua visível e os registros anteriores da mesma conta não são apresentados como recém-atualizados.
Sem carga inicial, a tela mostra tentativa de carregar em vez de uma lista vazia enganadora.
Ao trocar de conta/papel, os dados anteriores são limpos da tela e respostas antigas são descartadas.
O portão diferencia falha na verificação de acesso de acesso realmente pendente.

**Status e linha do tempo.** Catorze estados, de *chamado aberto* a *entregue*. Cada mudança guarda
quem mudou, quando, e o recado escrito para o cliente — e os dois lados veem a mesma linha do
tempo. Os encerrados saem da lista de abertos sem sumir: ficam atrás de um botão.

**Aviso de duas vias.** Atualizações relevantes acendem um **sino** no cabeçalho do outro lado. O aviso de leitura só baixa após confirmar a versão da OS efetivamente aberta; se mudou, volte aos chamados, atualize e abra novamente. Depois de confirmar o status, o botão **Avisar no WhatsApp** prepara uma prévia do contato e da mensagem; escolha abrir a conversa e envie manualmente. A mensagem inclui o que foi combinado, **a data**, o valor quando é orçamento e o que o cliente precisa decidir. Confira destinatário e conteúdo antes de enviar.

**Cadastro de peças.** Código, descrição, unidade, preço de venda e onde serve. A descrição sugere
as peças de chopeira do app de compressores — pressostato KP1, relé voltimétrico, capacitor de
partida, protetor térmico — mas aceita qualquer outra. O preço entra sozinho no orçamento e pode
ser mudado ali sem mexer no cadastro.

**Orçamento com peças e serviço separados.** Peça vem do cadastro com um toque, ou escrita na mão;
serviço é sempre escrito. Cada grupo tem o seu subtotal, e o total soma os dois — é assim que o
cliente decide, porque ele aceita pagar a peça e discute a mão de obra, ou o contrário. O valor
total é recalculado enquanto se digita.

**Semana.** A fila de chamados diz em que pé está cada um; esta tela responde a outra pergunta,
que é a que faz sair de casa: o que **buscar**, o que está **na oficina** e o que **entregar**.
Data vencida vira selo de *atrasado* com a contagem de dias, e o resumo do topo diz quantos
esperam peça e quantos esperam resposta do cliente.

**Busca da Semana (v19).** Localize as ordens abertas por cliente, etiqueta/patrimônio cadastrado,
número da OS, marca/modelo/local ou número de série dos componentes vinculados pelo id da máquina
e da empresa. A série aparece separada da etiqueta; a busca não altera nem associa equipamentos.
Combine com situações de atraso, agenda de hoje, recolha/entrega sem data, orçamento vencido
ou status. Os totais gerais continuam visíveis e o resultado filtrado é indicado separadamente.

**Lista de trabalho CSV (v72–73).** O botão da Semana baixa no aparelho todos os chamados abertos ou a conferir dos filtros atuais, inclusive outras páginas. O modo operacional padrão não inclui nome de cliente nem referências internas; o modo Conferência é uma escolha explícita para aquela exportação. Não inclui telefone, documento, endereço, fotos ou preços; não envia nem compartilha nada. Etiquetas e OS são identificadores, não anonimização. Guarde o arquivo com cuidado. O CSV é UTF-8, separado por ponto e vírgula;
ao importar em planilha, use texto para a coluna Etiqueta para manter zeros à esquerda.
Valores de texto que poderiam ser interpretados como fórmulas são neutralizados. Compromissos podem terminar no dia seguinte, inclusive na virada do ano; horário e duração são escolhidos/confirmados antes da integração.

**Inventário e listas (v73–74).** Semana, Chamados e Chopeiras exibem 40 cartões por página sem limitar a pesquisa, os totais ou a exportação. Em Chopeiras, filtre fichas com informações pendentes, desconhecidas ou vínculo/etiqueta a conferir. O checklist CSV inclui todos os resultados filtrados, distingue o patrimônio das séries de componentes e deixa a conferência em campo em branco. Nomes/referências de cliente e séries efetivas só entram com opções independentes marcadas naquele download. Não inclui contatos, endereço, fotos, observações privadas ou valores.

**Laudo com os ensaios que você faz.** Ao concluir, o app monta o laudo a partir da sua própria
tabela de testes do app de compressores — protetor térmico, relé magnético e voltimétrico,
capacitores, solenoide, micromotor, pressostatos e o checklist do compressor. **Nenhum ensaio
entra sozinho**: você escolhe o que mediu, e o texto fica editável. Relé e protetor vêm com o
aviso de que os testes são opostos, porque trocar um pelo outro condena peça boa e aprova peça
ruim.

**PDF com as fotos, sem biblioteca nenhuma.** Capa com cliente e equipamento, reclamação,
problema constatado, ensaios com a conclusão de cada um, o serviço executado item a item com data,
peças substituídas com valores, a **ficha técnica** com cada componente marcado como original ou
trocado, recomendações, as fotos do chamado e as duas linhas de assinatura. Cada laudo tem número
próprio (`LAU-AAMMDD-XXXX`). Uma revisão nova preserva a versão anterior com seu contexto; orçamento aprovado não prova serviço executado ou peça substituída. **Baixar PDF** salva localmente, **Compartilhar PDF** abre a partilha quando escolhida. Cancelar não dispara download ou envio.

**Aprovação do cliente, por escrito.** Quando o orçamento é enviado, aparecem no aplicativo dele os
botões de **aprovar** e **não aprovar** — este último pedindo o motivo. A resposta fica gravada com
o nome de quem respondeu e a data, e entra na linha do tempo. Depois de respondido, os botões dão
lugar ao registro: responde-se uma vez.

## Como se usa

Do lado do Giba: cadastra a empresa, escreve os e-mails de quem vai poder entrar, e lança as
chopeiras daquela empresa uma a uma. Do lado do cliente: abre, entra com o Google, e vê a lista dos
equipamentos dele com a ficha completa de cada um.

## Quem vê o quê

| | Cliente aprovado | Giba |
|---|---|---|
| A própria empresa | lê | lê e escreve todas |
| Chopeiras | lê só as da empresa dele; cria provisória ao abrir chamado | tudo |
| Chamados | lê só os da empresa dele; abre novos | tudo |
| Status do chamado | não move | é quem move |
| Cadastro de peças e preços | não vê | tudo |
| Valores do orçamento | vê os da ordem dele; não altera | é quem lança |
| Aprovar ou não aprovar | responde uma vez, só com orçamento na mesa | pode registrar por ele |
| Laudo | lê e baixa o PDF | emite e refaz |
| Ficha técnica da chopeira | lê | regista e edita |
| Serviços executados | lê o que foi feito | regista |
| Relatório de manutenção | gera e baixa o dele | gera de qualquer uma |
| Semana | não vê | é a tela de abertura |
| Fotos | lê só as da empresa dele; pode criar | tudo |
| O próprio acesso | não se aprova | aprova e bloqueia |
| Empresa a que pertence | não escolhe | define |

Isto não é conferido dentro da página. Está em `firestore.rules` e é conferido antes de gravar —
mesmo que alguém abra o console do navegador e tente escrever direto no banco, a regra recusa.

### O que as regras também limitam

| | limite | porquê |
|---|---|---|
| Foto | 800 mil caracteres | uma foto a 1280 px sai com 130 a 330 mil; o pior caso medido, ruído puro, deu 662 mil |
| Chamado | campos fechados, texto até 4 mil, 5 fotos | sem isso o chamado podia nascer com orçamento ou laudo já inventados |
| Chopeira provisória | código e observações curtos | é criada pelo cliente, e só ela |
| Bloqueio | segura mesmo com convite antigo | o convite é a chave que liberta quem entrou cedo demais; ao bloquear, tira-se a chave |

**O que as regras não conseguem:** contar documentos. Travar quem cria mil chamados pede
[App Check](https://firebase.google.com/docs/app-check), que é definição de consola e não regra.

**A defesa que não está no código:** quem entrar na conta `gibasolucoes@gmail.com` *é* o
administrador, para todos os efeitos — nenhuma regra ajuda, porque para o servidor é ele mesmo.
A verificação em duas etapas nessa conta vale mais do que tudo o que está neste arquivo. De
preferência com app autenticador, não SMS, e com os códigos de recuperação em papel.

## Ligar ao Firebase (uma vez só)

O aplicativo abre já com as instruções na tela enquanto não estiver ligado. Em resumo:

1. Em [console.firebase.google.com](https://console.firebase.google.com), criar o projeto
   **giba-chopeiras**.
2. **Authentication → Sign-in method → Google**: ativar.
3. **Firestore Database → Criar banco**: modo produção, região `southamerica-east1` (São Paulo).
4. **Configurações do projeto → Seus apps → Web**: registar um app e copiar o bloco
   `firebaseConfig`.
5. Colar esses valores na constante `CFG`, no topo do `index.html`.
6. Publicar as regras: `firebase deploy --only firestore`.

**Atalho para experimentar antes de editar o arquivo.** A tela de configuração tem uma caixa onde
se cola o bloco `firebaseConfig` inteiro, tal como o console o mostra. Ele fica guardado só naquele
navegador e o aplicativo liga na hora — serve para conferir que o projeto está de pé sem publicar
nada. Para os clientes verem, os valores têm de acabar mesmo no `index.html`; enquanto isso, o
rodapé avisa que a configuração é local e oferece esquecê-la.
7. **Authentication → Settings → Domínios autorizados**: acrescentar o domínio onde a página está
   publicada. Sem este passo o login abre e fecha sem dizer porquê.

Os valores do `CFG` não são segredo: numa página web são públicos por definição. Quem protege os
dados são as regras do passo 6.

Publicar, no Firebase Hosting: `firebase deploy --only hosting`.

## Publicar no GitHub Pages

Alternativa ao Firebase Hosting, e o caminho mais curto para ver no celular: em
**Settings → Pages** do repositório, escolher *Deploy from a branch* → `master` → `/ (root)`.
Um a dois minutos depois a página está em `https://jiomavj-tech.github.io/chopeiras/`.

Publicando assim, as regras do Firestore continuam a ter de ser enviadas à parte —
`firebase deploy --only firestore` — porque elas vivem no Google, não na página.

## Estrutura

| Arquivo | Para que serve |
|---|---|
| `index.html` | Só a estrutura e a ordem de carregamento — 141 linhas |
| `style.css` | A folha de estilo. Cores todas em variáveis no `:root` |
| `nucleo.js` | As regras puras — sem tela, sem banco, sem rede. Testáveis em 90 ms |
| `arranque.js` | Firebase, portão de acesso, gravação sem esperar a rede |
| `base.js` | Atalhos, estado em memória, navegação |
| `clientes.js` | Empresas e pessoas: cadastro, e-mails liberados, convite |
| `chopeiras.js` | Equipamentos e a ficha técnica dos componentes |
| `acessos.js` | Quem entra, e o que o cliente vê da empresa dele |
| `chamados.js` | Ordens de serviço: abrir, mover, prazos e recados |
| `integracoes.js` | O que sai para fora: WhatsApp e agenda do Google |
| `servicos.js` | Serviços executados na máquina, e o ditado por voz |
| `orcamento.js` | Catálogo de peças, montar e responder orçamento |
| `documentos.js` | Motor de PDF, laudo, relatório e avulsos |
| `importar.js` | Cadastrar uma lista inteira de equipamentos de uma vez |
| `demo.js` | Firestore de mentira, para experimentar sem configurar |
| `firestore.rules` | Quem vê o quê — conferido no servidor |
| `firebase.json`, `.firebaserc` | Hospedagem e projeto |
| `manifest.webmanifest` | Nome, cores e ícones para instalar no celular |
| `sw.js` | Faz o app abrir sem rede depois de instalado |
| `testes/` | Os testes de unidade, as suítes de navegador e o Firestore de mentira |
| `pecas-compressores.json` | Catálogo trazido do app de compressores — **dado gerado, não se edita à mão** |
| `ferramentas/gerar-catalogo.mjs` | Gera o arquivo acima a partir do app de compressores |
| `MANUAL-CLIENTE.md` | Guia de uma página para mandar ao cliente |
| `MANUAL-AGENDA-GOOGLE.md` | Como ligar a agenda do Google, uma vez só |
| `robots.txt` | Pede aos buscadores que não indexem: é app de uso restrito |

São **scripts clássicos, não módulos**, de propósito: o aplicativo tem 147 handlers escritos no
próprio HTML (`onclick="salvarCliente()"`), e módulo tem escopo próprio — todos parariam de
funcionar de uma vez. A ordem de carregamento está comentada no `index.html`.

Ao publicar uma alteração, incremente `VERSAO` no `sw.js` e execute
`node ferramentas/gerar-release.mjs`. O gerador atualiza os URLs de versão do HTML,
rodapé e manifesto SHA-256 dos arquivos públicos. O CI usa `--check` e recusa
manifestos desatualizados. Novos arquivos necessários ao funcionamento entram na
lista do gerador. A cache de cada versão é imutável: a nova instalação verifica
todos os bytes antes de poder ativar, sem misturar recursos durante publicação parcial.
A navegação audita a integridade do conjunto ativo. Se outro aplicativo ou o navegador remover
arquivos do cache, a reparação recompõe o conjunto em cache temporário, reutilizando bytes íntegros
e aceitando da rede somente a MESMA release. Se isso falhar, mostra aviso/retry sem servir uma
página incompleta; não apaga dados nem caches irmãos. O rodapé identifica o HTML efetivamente aberto.
**Procurar atualização** verifica
uma instalação completa e exige autorização para descartar rascunho; feche outras abas
do app antes de ativar. Nenhum dado Firebase/Auth/API é guardado pelo service worker.
Os três bundles públicos **Firebase compat 10.14.1** estão locais e intactos,
iguais à distribuição npm oficial e à CDN; veja vendor/firebase-10.14.1/ORIGEM.md
e LICENSE.txt. O cache contém somente esses arquivos estáticos, nunca respostas
Auth/Firestore/API, credenciais ou sessões. O Firebase continua responsável pela
persistência já existente e pelas regras. Uma sessão previamente confirmada pode
abrir offline se os dados estiverem disponíveis; perfil limpo não entra sem autenticação.
Se um asset do SDK estiver indisponível, aparece aviso/retry, sem demonstração falsa.

## Testes

Dois níveis, de propósito. Um só nível sempre vira nenhum: se o único teste é lento, deixa de ser
rodado — e foi assim que um `else` sem fechar derrubou o aplicativo inteiro sem ninguém notar.

**Enquanto se mexe** (menos de um segundo, sem navegador):

```
node testes/unidade.js
```

Confere as regras do `nucleo.js`, a lista do service worker, o catálogo de peças e o que as
regras do Firestore dizem — documento válido, prazo que vira o mês, orçamento que vence, soma de
orçamento, o texto que o cliente lê, fluxo de status. **273 verificações do núcleo na versão 75**, incluindo datas em três fusos no CI.

**Antes de publicar** (uns dois minutos):

```
node testes/rodar.js
```

Confere a sintaxe de tudo, corre os testes de unidade, e só depois abre o aplicativo num Chromium
de verdade, com um Firestore de mentira no lugar do Google, percorrendo os fluxos inteiros —
**54 suítes de navegador na versão 75**, incluindo importar equipamentos, juntar fotos, atualizar ficha, testes de falha e concorrência, cache íntegro, acessibilidade automatizada e telas de 320/390 px, abrir chamado com o serviço já feito, trazer o catálogo do
Compressores inteiro e achar um relé pelo
modelo do compressor, e gerar o PDF e conferir que o arquivo é mesmo um PDF, com a foto embutida. Detalhe do que cobre e do que **não** cobre
em [`testes/LEIAME.md`](testes/LEIAME.md).

## O que ficou de fora, e porquê

**Notificação push automática.** Não está implantada; exigiria um componente para disparar — uma página estática não pode
guardar a chave de envio. Não foi contratado serviço novo. Enquanto isso o aviso sai pelo
sino dentro do app e pelo WhatsApp, com a mensagem pronta. No iPhone, push exigiria ainda que o
cliente tivesse o app na tela inicial.

**Desconto e imposto no orçamento.** É soma de linhas: quantidade × valor, em dois grupos.
Valores e quantidades negativos ou inválidos são recusados; não há campo de desconto automático.

## Limitações conhecidas

- **Notificação push ainda não existe.** O aviso aparece pelo sino dentro do app. Depois da
  confirmação do status, o Giba pode clicar em **Avisar no WhatsApp**, revisar a mensagem e enviar.
  Nenhuma mensagem é aberta automaticamente. Push automático exige
  servidor e, no iPhone, exige ainda que o cliente tenha o app na tela inicial.
- **O ditado precisa de internet no momento da fala.** O reconhecimento é do navegador, não do
  app: no meio do salão sem sinal, não vai. O campo continua editável no teclado, e no iPhone o
  microfone do próprio teclado faz o mesmo serviço.
- **A foto vive dentro do banco**, num documento próprio, comprimida a 1280 px. Três a cinco fotos
  por equipamento é confortável; álbum, não.
- **O cadastro é mantido pelo Giba.** O cliente lê e não corrige — de propósito, para não haver
  duas versões da mesma empresa.
- **O orçamento não calcula imposto nem desconto.** É soma de linhas: quantidade × valor, em dois
  grupos. Valores e quantidades negativos ou inválidos são recusados.

## Licença

**Todos os direitos reservados** — veja [LICENSE](LICENSE).
