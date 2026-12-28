/* ═══════════════════════════════════════════════════════════════════
   IMPORTAR EQUIPAMENTOS

   Cadastrar vinte chopeiras à mão, uma tela de cada vez, é uma tarde
   inteira — e é onde se erra o número da etiqueta. Esta tela recebe a
   lista pronta, de uma vez só.

   O texto colado NÃO vem para dentro do repositório. Este arquivo é
   público (a página está no GitHub Pages); a lista de equipamentos de
   um cliente, com patrimônio e número de série, não pode ficar numa
   URL que qualquer pessoa abre. Por isso a lista chega colada ou por
   arquivo escolhido no aparelho, e nunca gravada aqui ao lado.

   Script clássico, não módulo — a ordem de carregamento está no
   index.html.
   ═══════════════════════════════════════════════════════════════════ */

/* Os campos que um equipamento importado pode trazer. O que vier fora
   desta lista é recusado com o nome do campo: melhor parar na conferência
   do que gravar um campo com erro de escrita que ninguém mais encontra. */
const CAMPOS_IMPORTAVEIS = [
  "codigo", "local", "marca", "modelo", "tipo", "torneiras",
  "compressorMarca", "compressorModelo", "compressorHp", "compressorGas",
  "compressorAplicacao", "observacoes", "provisorio", "componentes",
  "fotos", "thumb"
];

/* Foto entra como data:image/... — o mesmo que a câmara do aparelho
   produz. Qualquer outra coisa é recusada: um http:// aqui gravaria um
   endereço que um dia deixa de responder, e a ficha ficaria com um
   quadrado vazio sem ninguém saber porquê. */
const FOTO_VALIDA = /^data:image\/(jpeg|png|webp);base64,/;
const MAX_FOTO_IMPORTACAO=800000; // firestore.rules /fotos
const MAX_THUMB_IMPORTACAO=20000; // miniaturas pequenas, compatíveis com o limite do cliente

/* Checagem barata e limitada antes de tocar no cadastro. O cabeçalho
   deve corresponder ao MIME; a decodificação completa é feita no
   navegador durante a prévia. Nenhuma foto antiga é alterada. */
function problemaFotoImportada(v,limite){
  if(typeof v!=="string" || !FOTO_VALIDA.test(v)) return "não é uma imagem embutida JPEG, PNG ou WebP";
  if(v.length>limite) return "excede "+limite.toLocaleString("pt-BR")+" caracteres";
  const m=v.match(FOTO_VALIDA), dados=v.slice(m[0].length);
  if(!dados.length || dados.length%4!==0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(dados)) return "tem base64 inválido";
  try{
    const b=atob(dados.slice(0,24));
    const tipo=m[1], n=i=>b.charCodeAt(i);
    const assinatura=tipo==="jpeg" ? n(0)===255 && n(1)===216 && n(2)===255
      : tipo==="png" ? b.slice(0,8)==="\x89PNG\r\n\x1a\n"
      : b.slice(0,4)==="RIFF" && b.slice(8,12)==="WEBP";
    if(!assinatura) return "tem conteúdo incompatível com o tipo declarado";
  }catch(_){return "tem base64 inválido";}
  return "";
}

/* A apresentação não confia em referências antigas: apenas imagens locais
   com MIME, limite e assinatura coerentes. Nunca transforma URL externa
   em requisição, nem altera o valor guardado no cadastro. */
function miniaturaLocal(v){
  return typeof v==="string" && /^data:image\/(jpeg|png);base64,/.test(v) &&
    !problemaFotoImportada(v,MAX_THUMB_IMPORTACAO)?v:null;
}
function fotoLocal(v){
  return !problemaFotoImportada(v,MAX_FOTO_IMPORTACAO)?v:null;
}

async function validarDecodificacaoImportada(lido,vigente){
  const validas=new Map(), problemas=[];
  // Decodifica uma por vez para não multiplicar memória em listas grandes.
  for(const [i,e] of lido.equipamentos.entries()){
    const imagens=e.fotos.map((v,n)=>[v,"foto "+(n+1)]);
    if(e.thumb) imagens.push([e.thumb,"miniatura"]);
    for(const [v,nome] of imagens){
      if(!vigente()) return problemas;
      let ok=validas.get(v);
      if(ok===undefined){
        ok=await new Promise(resolve=>{
          const img=new Image();
          const timer=setTimeout(()=>finalizar(false),10000);
          function finalizar(v){clearTimeout(timer);img.onload=null;img.onerror=null;img.src="";resolve(v);}
          img.onload=()=>finalizar(img.naturalWidth>0 && img.naturalHeight>0);
          img.onerror=()=>finalizar(false);
          img.src=v;
        });
        validas.set(v,ok);
      }
      if(!ok) problemas.push("equipamento "+(i+1)+": "+nome+" não pôde ser aberta no navegador. Reexporte essa imagem.");
    }
  }
  return problemas;
}

const CAMPOS_COMPONENTE_IMP = ["tipo", "marca", "modelo", "serie", "spec", "obs"];

/* ── Chamados ─────────────────────────────────────────────────────
   Serviço executado mora no chamado, não na ficha da máquina — é de lá
   que ele sai no laudo. Mas havia um buraco: o trabalho feito em campo,
   sem chamado aberto antes, não tinha como entrar. Ficava escrito nas
   observações da chopeira, onde não vira laudo nem conta como histórico.

   Aqui o chamado entra já no estado em que o serviço realmente está:
   avaliado, concluído, entregue. Não se inventa a escadinha de status
   pela qual ele não passou — o histórico leva a abertura e o estado
   atual, ambos na data do atendimento, e diz que veio de registo de
   campo. Um laudo que afirma uma recolha que não houve é pior do que
   um histórico curto.                                              */
const CAMPOS_CHAMADO = [
  "ref", "chopeiraCodigo", "status", "quando", "problemaRelatado", "servicos"
];
const CAMPOS_SERVICO_IMP = ["tipo", "detalhe", "componente"];

/* ── Tabela de preços ─────────────────────────────────────────────
   O orçamento é montado escolhendo do cadastro de peças. Enquanto a
   tabela de preços viver só numa planilha, cada orçamento é digitado à
   mão — e é aí que o preço sai diferente do combinado. Trazida para
   dentro, montar orçamento passa a ser escolher da lista.

   Reimportar uma tabela revista muda o preço do que já existe, e é esse
   o objetivo; mas a tela diz item a item o que muda, de quanto para
   quanto, antes de gravar. Preço que muda sozinho é como se perde a
   conta do que foi combinado com o cliente.                        */
const CAMPOS_PECA_IMP = ["codigo", "descricao", "unidade", "precoVenda",
                         "aplicacao", "observacoes"];


/* ── Ler e conferir, sem gravar nada ──────────────────────────────── */
/* Devolve {equipamentos, problemas}. Enquanto houver problema, o botão
   de importar não aparece. */
function lerListaEquipamentos(texto, codigosExistentes, refsUsadas){
  const problemas = [];
  let dados;
  try{
    dados = JSON.parse(texto);
  }catch(e){
    return {equipamentos: [], chamados: [], pecas: [], problemas: ["O texto não é um JSON válido: " + e.message]};
  }

  const brutosChamados = (dados && Array.isArray(dados.chamados)) ? dados.chamados : [];
  const brutasPecas = (dados && Array.isArray(dados.pecas)) ? dados.pecas : [];
  const lista = Array.isArray(dados) ? dados
              : (dados && Array.isArray(dados.equipamentos)) ? dados.equipamentos
              : (brutosChamados.length || brutasPecas.length) ? []
              : null;
  if(!lista) return {equipamentos: [], chamados: [], pecas: [], problemas: [
    'Não achei a lista. Esperava equipamentos, chamados, peças, ou uma mistura.']};
  if(!lista.length && !brutosChamados.length && !brutasPecas.length)
    return {equipamentos: [], chamados: [], pecas: [], problemas: ["A lista está vazia."]};

  const jaNoTexto = {};
  const equipamentos = lista.map((bruto, i) => {
    const onde = "equipamento " + (i + 1);
    if(!bruto || typeof bruto !== "object"){
      problemas.push(onde + ": não é um registro.");
      return null;
    }
    Object.keys(bruto).forEach(k => {
      if(CAMPOS_IMPORTAVEIS.indexOf(k) < 0)
        problemas.push(onde + ': campo desconhecido "' + k + '".');
    });

    if(typeof bruto.codigo !== "string"){
      problemas.push(onde + ': escreva o código de etiqueta entre aspas para preservar zeros à esquerda.');
      return null;
    }
    const codigo = bruto.codigo.trim();
    if(!codigo){ problemas.push(onde + ": sem número de etiqueta."); return null; }

    const chave = codigo.toLowerCase();
    if(jaNoTexto[chave]) problemas.push('O número "' + codigo + '" aparece duas vezes na lista.');
    jaNoTexto[chave] = true;

    if(bruto.fotos!=null && !Array.isArray(bruto.fotos)) problemas.push(onde+": fotos deve ser uma lista.");
    const fotos = Array.isArray(bruto.fotos) ? bruto.fotos : [];
    if(fotos.length>10) problemas.push(onde+": até 10 fotos por etapa atômica. Separe a conferência em listas menores.");
    fotos.forEach((f,n)=>{
      const problema=problemaFotoImportada(f,MAX_FOTO_IMPORTACAO);
      if(problema) problemas.push(onde+": foto "+(n+1)+" "+problema+".");
    });
    if(bruto.thumb!=null){
      const problema=problemaFotoImportada(bruto.thumb,MAX_THUMB_IMPORTACAO);
      if(problema) problemas.push(onde+": a miniatura "+problema+".");
    }

    if(bruto.componentes!=null&&!Array.isArray(bruto.componentes))problemas.push(onde+": componentes deve ser uma lista.");
    const comps = Array.isArray(bruto.componentes) ? bruto.componentes : [];
    comps.forEach((c,i)=>validarComponenteImportado(c,onde+", componente "+(i+1),problemas));

    const limpo = {};
    CAMPOS_IMPORTAVEIS.forEach(k => {
      if(k === "componentes" || k === "provisorio" || k === "fotos") return;
      limpo[k] = String(bruto[k] == null ? "" : bruto[k]).trim();
    });
    limpo.provisorio = bruto.provisorio === true;
    limpo.fotos = fotos;
    limpo.componentes = comps.map(c => {
      const x = componenteVazio();
      CAMPOS_COMPONENTE_IMP.forEach(k => { x[k] = String((c && c[k]) ?? "").trim(); });
      return x;
    }).filter(componentePreenchido);
    problemas.push(...planejarComponentesImportados([],limpo.componentes).problemas.map(p=>onde+": "+p));

    limpo.jaExiste = codigosExistentes.indexOf(chave) >= 0;

    /* Três coisas diferentes podem estar na lista, e a tela tem de dizer
       qual é qual antes de gravar:
         novo       — equipamento que ainda não existe, entra inteiro
         sofotos    — já cadastrado, e a linha só traz fotos: acrescenta
         jatem      — já cadastrado e nada a fazer; não se mexe
       Sem esta distinção, quem já cadastrou tudo à mão e só quer pôr as
       fotos via a lista inteira ser ignorada, sem explicação. */
    const soTrazFotos = limpo.fotos.length > 0 &&
      !CAMPOS_IMPORTAVEIS.some(k =>
        k !== "codigo" && k !== "fotos" && k !== "thumb" && k !== "provisorio" &&
        (k === "componentes" ? limpo.componentes.length : limpo[k]));

    /* Uma linha que só traz fotos é para juntar a um equipamento que já
       existe. Se o número não casar com nenhum, é engano de número — e
       criar a máquina na mesma faria nascer uma chopeira em branco, sem
       marca nem compressor, só com as fotos penduradas. Avisa e não
       grava. */
    limpo.acao = soTrazFotos
      ? (limpo.jaExiste ? "sofotos" : "naoachei")
      : (limpo.jaExiste ? "atualizar" : "novo");
    return limpo;
  }).filter(Boolean);

  const chamados = lerChamados(brutosChamados, equipamentos, codigosExistentes,
                               refsUsadas || [], problemas);
  const pecas = lerPecas((dados && Array.isArray(dados.pecas)) ? dados.pecas : [], problemas);
  return {equipamentos: equipamentos, chamados: chamados, pecas: pecas, problemas: problemas};
}


/* ── Ler e conferir os chamados ───────────────────────────────────
   O chamado liga-se à máquina pelo número da etiqueta, e a máquina tem
   de existir — ou estar a ser criada nesta mesma importação.

   O "ref" é o que impede o estrago maior desta tela: sem ele, importar
   o mesmo arquivo duas vezes criaria duas ordens de serviço do mesmo
   atendimento, e nenhuma das duas estaria errada o bastante para alguém
   reparar. Com ele, a segunda importação não faz nada.             */
/* NFC e caixa apenas para identidade. Acentos/pontuação são preservados;
   uma semelhança adicional serve somente para bloquear ambiguidades. */
const chaveRefImportacao=v=>String(v??"").normalize("NFC").trim().toLowerCase();
const refParecida=v=>chaveRefImportacao(v).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ");
function resolverRefImportada(c,ordens,maquina,empresa){
  const chave=chaveRefImportacao(c.ref);
  const candidatos=ordens.filter(o=>o.refImportacao&&refParecida(o.refImportacao)===refParecida(c.ref));
  if(candidatos.length>1)return {tipo:"conflito",motivo:"Referência de OS coincide com mais de um registro. Confira manualmente."};
  if(!candidatos.length)return {tipo:c.acaoBase||"novo"};
  const o=candidatos[0];
  if(chaveRefImportacao(o.refImportacao)!==chave)return {tipo:"conflito",motivo:"Referência de OS semelhante (acentos ou espaços divergentes). Confira sem mesclar."};
  if(!maquina||!empresa||o.clienteId!==empresa||o.chopeiraId!==maquina.id||chaveEtiqueta(o.chopeiraCodigo)!==chaveEtiqueta(c.chopeiraCodigo))
    return {tipo:"conflito",motivo:"Referência de OS já pertence a outro vínculo de empresa/equipamento. Confira sem mesclar."};
  if(typeof o.refImportacaoProva!=="string"||!o.refImportacaoProva)return {tipo:"conflito",motivo:"Referência de OS legada sem comprovante de identidade do conteúdo. Confira sem recriar."};
  if(o.refImportacaoProva!==c.provaRef)return {tipo:"conflito",motivo:"Referência de OS já usada com conteúdo divergente. Confira o registro anterior sem sobrescrever."};
  return {tipo:"jatem",id:o.id};
}
async function prepararRefsImportacao(lido,clienteId,ordens,maquinas){
  for(const c of lido.chamados){
    const m=maquinas.filter(x=>chaveEtiqueta(x.codigo)===chaveEtiqueta(c.chopeiraCodigo));
    const maquina=m.length===1?m[0]:null,empresa=clienteId||maquina?.clienteId||"";
    c.provaRef=await hashImportacao(JSON.stringify([chaveRefImportacao(c.ref),empresa,chaveEtiqueta(c.chopeiraCodigo),c.quandoFonte,c.status,c.problemaRelatado,
      c.servicos.map(s=>[s.tipo,s.detalhe,s.componente?CAMPOS_COMPONENTE_IMP.map(k=>s.componente[k]||""):null])]));
    const res=resolverRefImportada(c,ordens,maquina,empresa);
    c.acao=res.tipo;c.refAlvo=res.id||null;
    if(res.tipo==="conflito")lido.problemas.push("Referência "+c.ref+": "+res.motivo);
  }
}
function lerChamados(brutos, equipamentos, codigosExistentes, refsUsadas, problemas){
  if(!brutos.length) return [];

  const hoje = hojeISO();
  const porCriar = equipamentos.map(e => String(e.codigo || "").toLowerCase());
  const refsNoTexto = new Set();

  return brutos.map((bruto, i) => {
    const onde = "chamado " + (i + 1);
    if(!bruto || typeof bruto !== "object"){
      problemas.push(onde + ": não é um registro.");
      return null;
    }
    Object.keys(bruto).forEach(k => {
      if(CAMPOS_CHAMADO.indexOf(k) < 0)
        problemas.push(onde + ': campo desconhecido "' + k + '".');
    });

    const ref = typeof bruto.ref==="string"?bruto.ref.trim():"";
    if(!ref||ref.length>160){
      problemas.push(onde+': sem "ref" textual válida (até 160 caracteres). É o que impede duplicidade.');
      return null;
    }
    const refSemelhante=refParecida(ref);
    if(refsNoTexto.has(refSemelhante))problemas.push('A ref "'+ref+'" aparece duas vezes na lista ou tem referência semelhante.');
    refsNoTexto.add(refSemelhante);

    if(typeof bruto.chopeiraCodigo !== "string"){
      problemas.push(onde + ': escreva chopeiraCodigo entre aspas para preservar a etiqueta.');
      return null;
    }
    const codigo = bruto.chopeiraCodigo.trim();
    if(!codigo){ problemas.push(onde + ": sem o número da chopeira."); return null; }

    const status = String(bruto.status || "").trim();
    if(!STATUS.some(x => x.id === status)){
      problemas.push(onde + ': status "' + status + '" não existe. Os que valem: ' +
                     STATUS.map(x => x.id).join(", ") + ".");
      return null;
    }

    /* Registro histórico precisa de dia declarado; não confunde dia de
       importação com atendimento. Dia futuro ou ambíguo exige conferência. */
    let quando = String(bruto.quando || "").trim();
    const quandoFonte=quando, dataAtendimento=diaCivilValido(quando);
    if(quando){
      const dia=diaCivilValido(quando), d=dia?instanteOrdenacaoDiaSC(dia):instanteRegistrado(quando);
      if(!d){
        problemas.push(onde + ': data "' + quando + '" não é uma data válida com dia civil ou fuso explícito.');
        return null;
      }
      if(dataCivil(d)>hoje){
        problemas.push(onde + ": a data " + quando + " está no futuro.");
        return null;
      }
      quando = d.toISOString();
    } else {
      problemas.push(onde + ": informe a data do atendimento (AAAA-MM-DD ou instante com fuso). Não será usada a data da importação.");
      return null;
    }

    const servicos = (Array.isArray(bruto.servicos) ? bruto.servicos : []).map((sv, n) => {
      const ondeS = onde + ", serviço " + (n + 1);
      Object.keys(sv || {}).forEach(k => {
        if(CAMPOS_SERVICO_IMP.indexOf(k) < 0)
          problemas.push(ondeS + ': campo desconhecido "' + k + '".');
      });
      const tipo = String((sv && sv.tipo) || "").trim();
      const detalhe = String((sv && sv.detalhe) || "").trim();
      if(!tipo){ problemas.push(ondeS + ": falta dizer o que foi feito."); return null; }

      let comp = null;
      if(sv && sv.componente){
        validarComponenteImportado(sv.componente,ondeS+", componente",problemas);
        comp = componenteVazio();
        CAMPOS_COMPONENTE_IMP.forEach(k => { comp[k] = String(sv.componente[k] ?? "").trim(); });
        if(!componentePreenchido(comp)) comp = null;
      }
      /* Mesma exigência da tela: ou diz o que foi feito, ou diz qual peça
         entrou. Um serviço sem nenhum dos dois não serve de laudo. */
      if(!detalhe && !comp){
        problemas.push(ondeS + ": escreva o que foi feito, ou qual peça entrou.");
        return null;
      }
      return {quando: dataAtendimento||quando, tipo: tipo, detalhe: detalhe, componente: comp};
    }).filter(Boolean);

    const chave = codigo.toLowerCase();
    const achouMaquina = codigosExistentes.indexOf(chave) >= 0 || porCriar.indexOf(chave) >= 0;

    return {
      ref: ref,
      chopeiraCodigo: codigo,
      status: status,
      quando: quando,quandoFonte,dataAtendimento,
      problemaRelatado: String(bruto.problemaRelatado || "").trim(),
      servicos: servicos,
      acaoBase:achouMaquina?"novo":"naoachei",
      acao: refsUsadas.some(x=>refParecida(x)===refParecida(ref))?"conferirRef":!achouMaquina?"naoachei":"novo"
    };
  }).filter(Boolean);
}


/* Só correspondência inequívoca por descrição e, quando disponível,
   código. Semelhanças são bloqueadas para conferência, não mescladas. */
const chaveDescricaoPeca=v=>String(v==null?"":v).normalize("NFC").trim().toLowerCase();
const chaveParecidaPeca=v=>chaveDescricaoPeca(v).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ");
const chaveCodigoPeca=v=>String(v==null?"":v).trim().toLowerCase();
function precoValidoImportacao(v){
  return typeof v==="number" && Number.isFinite(v) && v>=0 &&
    Number.isSafeInteger(Math.round(v*100)) && Number(v.toFixed(2))===v;
}
function candidatosPeca(p,cadastro){
  const nome=chaveParecidaPeca(p.descricao),codigo=chaveCodigoPeca(p.codigo);
  return cadastro.filter(x=>chaveParecidaPeca(x.descricao)===nome || (codigo && chaveCodigoPeca(x.codigo)===codigo));
}
function assinaturaPrecos(pecas,cadastro){
  const itens=cadastro.filter(x=>pecas.some(p=>candidatosPeca(p,[x]).length));
  return JSON.stringify(itens.sort((a,b)=>String(a.id).localeCompare(String(b.id)))
    .map(p=>[p.id,p.codigo,p.descricao,p.unidade,p.precoVenda,p.precoDefinido,p.observacoes]));
}
function lerPecas(brutas, problemas, cadastro=undefined){
  if(!brutas.length) return [];
  if(cadastro===undefined) cadastro=PECAS;
  const nomes=new Set(),codigos=new Set();
  return brutas.map((bruto,i)=>{
    const onde="peça "+(i+1);
    if(!bruto || typeof bruto!=="object" || Array.isArray(bruto)){
      problemas.push(onde+": não é um registro.");return null;
    }
    Object.keys(bruto).forEach(k=>{
      if(!CAMPOS_PECA_IMP.includes(k)) problemas.push(onde+': campo desconhecido "'+k+'".');
    });
    if(typeof bruto.descricao!=="string" || !bruto.descricao.trim()){
      problemas.push(onde+": sem descrição válida.");return null;
    }
    if(bruto.codigo!=null && typeof bruto.codigo!=="string"){
      problemas.push(onde+": código deve ser texto para preservar zeros.");return null;
    }
    const descricao=bruto.descricao.trim(),codigo=String(bruto.codigo||"").trim();
    const chave=chaveParecidaPeca(descricao),chaveCodigo=chaveCodigoPeca(codigo);
    if(nomes.has(chave)) problemas.push('"'+descricao+'" aparece duas vezes na lista ou tem descrição muito parecida.');
    nomes.add(chave);
    if(chaveCodigo && codigos.has(chaveCodigo)) problemas.push(onde+': código repetido na lista.');
    if(chaveCodigo) codigos.add(chaveCodigo);
    const preco=bruto.precoVenda;
    if(!precoValidoImportacao(preco)){
      problemas.push(onde+' ("'+descricao+'"): preço tem de ser número não negativo, com no máximo duas casas decimais.');
      return null;
    }
    const candidatos=candidatosPeca({descricao,codigo},cadastro);
    if(candidatos.length>1){
      problemas.push(onde+' ("'+descricao+'"): cadastro ambíguo; mais de um item coincide por descrição ou código.');
      return null;
    }
    const atual=candidatos[0];
    if(atual){
      if(chaveDescricaoPeca(atual.descricao)!==chaveDescricaoPeca(descricao)){
        problemas.push(onde+' ("'+descricao+'"): código ou descrição semelhante no cadastro. Confira a descrição exata existente.');
        return null;
      }
      if(chaveCodigo && chaveCodigoPeca(atual.codigo)!==chaveCodigo){
        problemas.push(onde+' ("'+descricao+'"): código divergente ou não registrado. Confira o item existente.');
        return null;
      }
      if(bruto.unidade && atual.unidade && chaveDescricaoPeca(bruto.unidade)!==chaveDescricaoPeca(atual.unidade)){
        problemas.push(onde+' ("'+descricao+'"): unidade divergente. Confira antes de alterar o preço.');
        return null;
      }
      if(!precoValidoImportacao(atual.precoVenda)&&!(atual.precoVenda===null&&atual.precoDefinido===false)){
        problemas.push(onde+' ("'+descricao+'"): preço anterior inválido ou não informado. Confira o cadastro manualmente; ele não será tratado como zero.');
        return null;
      }
    }
    const limpo={codigo,descricao,unidade:String(bruto.unidade||"un").trim(),precoVenda:preco,
      aplicacao:String(bruto.aplicacao||"").trim(),observacoes:String(bruto.observacoes||"").trim()};
    limpo.id=atual?atual.id:null;
    limpo.precoAntigo=atual?atual.precoVenda:null;
    limpo.acao=!atual?"nova":limpo.precoAntigo!==preco||preco===0&&atual.precoDefinido!==true?"preco":"jatem";
    return limpo;
  }).filter(Boolean);
}


/* ── O que uma linha mudaria num equipamento que já existe ─────────
   Acrescentar, nunca substituir. Um campo que já tem valor no cadastro
   fica como está: quem digitou "Banco de gelo" à mão não o perde porque
   um documento trouxe o campo vazio — nem o contrário, porque o
   documento não sabe mais do que quem esteve com a máquina na frente.
   Só entra o que está em branco.

   As observações são a exceção, e por isso vão emendadas: a ficha nova é
   informação que se acrescenta ao histórico, não correção do que estava
   lá. Os componentes, idem — o que não estiver na ficha é juntado.

   Devolve {campos, observacoes, componentes, mantidos} para a tela poder
   dizer, campo a campo, o que muda e o que fica. */
/* Igualdade de todos os campos, como multiconjunto. Não inferir que
   registros semelhantes representam a mesma peça física. */
function validarComponenteImportado(c,onde,problemas){
  if(!c||typeof c!=="object"||Array.isArray(c)){problemas.push(onde+": registro inválido.");return;}
  Object.keys(c).forEach(k=>{if(!CAMPOS_COMPONENTE_IMP.includes(k))problemas.push(onde+': campo desconhecido "'+k+'".');});
  if(c.serie!=null&&typeof c.serie!=="string")problemas.push(onde+": série deve ser texto para preservar zeros.");
  if(CAMPOS_COMPONENTE_IMP.some(k=>c[k]!=null&&typeof c[k]!=="string"))problemas.push(onde+": campos de componente devem ser texto.");
  if(CAMPOS_COMPONENTE_IMP.some(k=>String(c[k]??"").trim())&&!String(c.tipo??"").trim())problemas.push(onde+": tipo de componente não informado.");
}
const chaveExataComp=x=>JSON.stringify(CAMPOS_COMPONENTE_IMP.map(k=>String(x?.[k]??"").trim()));
const normalComp=v=>String(v??"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ");
function serieCompImport(x){
 const v=normalComp(x?.serie);
 return !v||/^(?:s\/?n|sem numero|sem serie|nao sei|nao informad[oa]|desconhecid[oa]|a conferir|a confirmar|sem dados|sem informacao|-|—|\?)$/.test(v)?"":v;
}
function planejarComponentesImportados(atuais,novos){
  const problemas=[],acrescentar=[],usados=new Set();
  if(!Array.isArray(novos)||!novos.length)return {componentes:[],problemas};
  if(atuais!=null&&!Array.isArray(atuais)||Array.isArray(atuais)&&atuais.some(x=>!x||typeof x!=="object"||Array.isArray(x)))
    return {componentes:[],problemas:["Ficha de componentes legada inválida; confira manualmente."]};
  const antes=atuais||[];
  for(const [i,n] of novos.entries()){
    const seria=serieCompImport(n),exata=chaveExataComp(n);
    if(seria&&novos.filter(x=>serieCompImport(x)===seria).length>1){
      problemas.push("Série de componente repetida na lista (linha "+(i+1)+"). Confira a identidade.");continue;
    }
    const seriais=seria?antes.filter(x=>serieCompImport(x)===seria):[];
    if(seriais.length>1){problemas.push("Série coincide com mais de um registro da ficha (linha "+(i+1)+"). Confira manualmente.");continue;}
    const j=antes.findIndex((x,j)=>!usados.has(j)&&chaveExataComp(x)===exata);
    if(j>=0){usados.add(j);continue;}
    if(seriais.length){problemas.push("Série já registrada com dados diferentes (linha "+(i+1)+"). Confira marca, modelo, especificação e observação sem substituir.");continue;}
    // Sem série distinta de ambos os lados, identificação parcial compatível
    // exige revisão, não descarte nem acréscimo automático. Quantidade
    // explicitamente repetida de registro exato é respeitada.
    const semelhante=antes.some(x=>{
      if(chaveExataComp(x)===exata)return false;
      if(seria&&serieCompImport(x))return false;
      if(normalComp(n.tipo)!==normalComp(x.tipo))return false;
      const compativel=k=>!normalComp(n[k])||!normalComp(x[k])||normalComp(n[k])===normalComp(x[k]);
      return compativel("marca")&&compativel("modelo") || !!normalComp(n.modelo)&&normalComp(n.modelo)===normalComp(x.modelo);
    });
    if(semelhante){problemas.push("Componente semelhante sem série inequívoca (linha "+(i+1)+"). Confira os registros manualmente.");continue;}
    acrescentar.push(n);
  }
  return {componentes:acrescentar,problemas};
}
function oQueMuda(linha, atual){
  const campos = {}, mantidos = [];
  CAMPOS_IMPORTAVEIS.forEach(k => {
    if(["codigo","fotos","thumb","componentes","provisorio","observacoes"].indexOf(k) >= 0) return;
    const novo = linha[k], velho = String(atual[k] == null ? "" : atual[k]).trim();
    if(!novo) return;
    if(velho){ if(velho !== novo) mantidos.push(k); return; }
    campos[k] = novo;
  });

  const jaEscrito = String(atual.observacoes || "");
  const observacoes = (linha.observacoes && jaEscrito.indexOf(linha.observacoes) < 0)
    ? (jaEscrito ? jaEscrito + "\n\n" + linha.observacoes : linha.observacoes)
    : null;

  const plano=planejarComponentesImportados(atual.componentes,linha.componentes);
  if(plano.componentes.length&&atual.trocas!=null&&!Array.isArray(atual.trocas))plano.problemas.push("Histórico de componentes legado inválido; confira manualmente.");
  return {campos:campos,observacoes:observacoes,componentes:plano.componentes,mantidos:mantidos,problemasComponentes:plano.problemas};
}

/* Nunca escolher o primeiro registro com etiqueta repetida.
   Comparação preserva zeros e aceita apenas a própria etiqueta, não série. */
const chaveEtiqueta = v => String(v == null ? "" : v).trim().toLowerCase();
/* Novo cadastro apenas. ID antigo não muda, zeros e acentos não são
   removidos; a série de componente nunca participa da identidade. */
async function idEquipamentoNovo(clienteId,codigo){
  if(!clienteId||!chaveEtiqueta(codigo))throw new Error("Empresa e etiqueta são necessárias.");
  return "equip-"+await hashImportacao(JSON.stringify([String(clienteId),chaveEtiqueta(codigo)]));
}
function equipamentosPeloCodigo(codigo){
  const chave = chaveEtiqueta(codigo);
  return CHOPEIRAS.filter(c => chaveEtiqueta(c.codigo) === chave);
}

function equipamentoPeloCodigo(codigo){
  const encontrados = equipamentosPeloCodigo(codigo);
  return encontrados.length === 1 ? encontrados[0] : null;
}

/* A conferência e a gravação usam os mesmos bloqueios. Uma máquina
   homônima ou de outra empresa exige correção no arquivo/cadastro;
   um código de máquina que só coincide com série de componente também
   exige conferência manual. Não fazemos vínculo nem transferência. */
function conferirIdentidades(lido, clienteId){
  const codigos = [...new Set([...lido.equipamentos.map(e=>e.codigo),
    ...lido.chamados.map(c=>c.chopeiraCodigo)])];
  const problemas = [], alvos=[];
  codigos.forEach(codigo=>{
    const encontrados = equipamentosPeloCodigo(codigo);
    if(encontrados.length > 1){
      problemas.push('Etiqueta "'+codigo+'" aparece em mais de um cadastro. Confira os registros antes de importar.');
      return;
    }
    if(encontrados.length===1){
      const alvo=encontrados[0];
      if(!alvo.clienteId || !CLIENTES.some(c=>c.id===alvo.clienteId)){
        problemas.push('Etiqueta "'+codigo+'" sem empresa válida no cadastro. Corrija o vínculo antes de importar.');
        return;
      }
      if(clienteId && alvo.clienteId!==clienteId){
        problemas.push('Etiqueta "'+codigo+'" pertence a outra empresa ('+nomeCliente(alvo.clienteId)+'). Escolha a empresa correta ou separe a lista.');
        return;
      }
      const linha=lido.equipamentos.find(e=>chaveEtiqueta(e.codigo)===chaveEtiqueta(codigo));
      if(linha&&linha.componentes.length)problemas.push(...oQueMuda(linha,alvo).problemasComponentes.map(p=>"Etiqueta "+codigo+": "+p));
      alvos.push(alvo);
    } else {
      const coincidencias=CHOPEIRAS.filter(c=>Array.isArray(c.componentes) &&
        c.componentes.some(x=>x && x.serie && chaveEtiqueta(x.serie)===chaveEtiqueta(codigo)));
      if(coincidencias.length){
        problemas.push('Código "'+codigo+'" coincide com série de componente de equipamento cadastrado ('+
          coincidencias.map(c=>c.codigo).join(", ")+'). Informe a etiqueta/patrimônio correto; série não é etiqueta.');
      }
    }
  });
  return {problemas,alvos};
}

/* Impressão somente em memória: detecta alterações do cadastro já
   carregado entre a conferência e a gravação. Nenhuma gravação do
   arquivo ou dos dados em armazenamento do navegador. */
function assinaturaConferencia(lido,identidades){
  const codigosChamado = new Set(lido.chamados.map(c=>refParecida(c.ref)));
  return JSON.stringify({
    alvos: identidades.alvos,
    refs: ORDENS.filter(o=>o.refImportacao&&codigosChamado.has(refParecida(o.refImportacao)))
      .map(o=>[o.id,o.refImportacao,o.chopeiraId,o.clienteId,o.chopeiraCodigo,o.refImportacaoProva]),
    precos: assinaturaPrecos(lido.pecas,PECAS),
    problemas:identidades.problemas
  });
}

function empresaDoCodigo(codigo){
  const alvo= equipamentoPeloCodigo(codigo);
  return alvo ? '<div class="dt">Empresa do cadastro: '+esc(nomeCliente(alvo.clienteId))+'</div>' : "";
}

/* ── A tela ───────────────────────────────────────────────────────── */
function importarEquipamentos(){
  editando = {tipo:"importarChopeiras", id:null, dados:{
    clienteId: CLIENTES.length === 1 ? CLIENTES[0].id : "",
    texto: "", lido: null
  }};
  telaChopeiras();
}

function formImportarEquipamentos(){
  const d = editando.dados;
  const lido = d.lido;
  const novos = lido ? lido.equipamentos.filter(e => e.acao === "novo") : [];
  const naoAchei = lido ? lido.equipamentos.filter(e => e.acao === "naoachei") : [];
  const chamados = (lido && lido.chamados) || [];
  const chamadosNovos = chamados.filter(c => c.acao === "novo");
  const chamadosSemMaquina = chamados.filter(c => c.acao === "naoachei");
  const chamadosJaFeitos = chamados.filter(c => c.acao === "jatem");
  const pecas = (lido && lido.pecas) || [];
  const pecasNovas = pecas.filter(p => p.acao === "nova");
  const pecasPreco = pecas.filter(p => p.acao === "preco");
  const comFotos = lido ? lido.equipamentos.filter(e => e.acao === "sofotos") : [];

  /* Uma linha de atualização só conta como tal se houver mesmo alguma
     coisa a mudar. Se o cadastro já tem tudo o que ela traz, não há
     trabalho nenhum — e a tela diz isso em vez de prometer uma gravação
     que não muda nada. */
  const paraAtualizar = [], repetidos = [];
  (lido ? lido.equipamentos.filter(e => e.acao === "atualizar") : []).forEach(e => {
    const atual = equipamentoPeloCodigo(e.codigo);
    e.muda = atual ? oQueMuda(e, atual) : null;
    const temTrabalho = e.muda && (Object.keys(e.muda.campos).length ||
      e.muda.observacoes || e.muda.componentes.length || e.fotos.length);
    (temTrabalho ? paraAtualizar : repetidos).push(e);
  });
  const empresa = CLIENTES.find(c => c.id === d.clienteId);

  $("tela").innerHTML =
    '<div class="card">' +
      '<h2>Importar equipamentos</h2>' +
      avisoDiarioImportacao() +
      '<div class="esc">Para cadastrar uma lista inteira de uma vez, em vez de uma ' +
        'tela de cada vez. Nada é gravado antes de você conferir.</div>' +

      '<label for="imp_cliente">De qual empresa são</label>' +
      '<select id="imp_cliente" onchange="escolherEmpresaDaLista(this.value)">' +
        '<option value="">— escolha —</option>' +
        CLIENTES.map(c => '<option value="' + esc(c.id) + '"' +
          (c.id === d.clienteId ? " selected" : "") + '>' +
          esc(c.nomeFantasia || c.razaoSocial) + '</option>').join("") +
      '</select>' +

      '<label for="imp_arquivo">A lista</label>' +
      '<input id="imp_arquivo" type="file" accept=".json,application/json" onchange="arquivoDaLista(this)">' +
      '<div class="esc" style="margin:6px 0">Escolha o arquivo, ou cole o conteúdo aqui embaixo.</div>' +
      '<textarea aria-label="Conteúdo JSON da lista" id="imp_texto" style="min-height:120px;font-family:ui-monospace,monospace;font-size:12px" ' +
        'placeholder=\'{"equipamentos": [ ... ]}\' ' +
        'oninput="alterarTextoImportacao(this.value)">' + esc(d.texto) + '</textarea>' +

      '<div class="btns" style="margin-top:12px">' +
        '<button class="btn" onclick="conferirLista()">Conferir</button>' +
        '<button class="btn" onclick="editando=null;telaChopeiras()">Cancelar</button>' +
      '</div>' +
    '</div>' +

    (lido && lido.confirmados ? '<div class="alert blu">'+lido.confirmados+' etapa(s) deste arquivo já confirmada(s) nesta aba; não serão reaplicadas.</div>':'') +
    '<div id="imp_resultado">' +
    (lido ? resultadoDaConferencia(lido, novos, comFotos, paraAtualizar, repetidos, naoAchei,
                                   chamadosNovos, chamadosSemMaquina, chamadosJaFeitos,
                                   pecasNovas, pecasPreco, empresa) : "") + '</div>';
}

function resultadoDaConferencia(lido, novos, comFotos, paraAtualizar, repetidos, naoAchei,
                                chamadosNovos, chamadosSemMaquina, chamadosJaFeitos,
                                pecasNovas, pecasPreco, empresa){
  if(lido.problemas.length){
    return '<div class="card"><h3>A lista tem problemas</h3>' +
      '<div class="alert red" style="text-align:left"><ul style="margin:0;padding-left:18px">' +
        lido.problemas.slice(0, 20).map(p => '<li>' + esc(p) + '</li>').join("") +
        (lido.problemas.length > 20
          ? '<li>… e mais ' + (lido.problemas.length - 20) + '.</li>' : '') +
      '</ul></div>' +
      '<div class="esc">Nada foi gravado. Corrija a lista e confira de novo.</div></div>';
  }

  const semEmpresa = !empresa;
  const nFotos = [].concat(comFotos, novos, paraAtualizar)
                    .reduce((t, e) => t + e.fotos.length, 0);
  const plural = (n, um, muitos) => n === 1 ? um : muitos;

  return '<div class="card">' +
    '<h3>O que vai acontecer</h3>' +
    '<div class="alert yel" style="text-align:left">' +
      (novos.length
        ? '<b>' + novos.length + ' equipamento' + plural(novos.length, '', 's') + '</b> ' +
          plural(novos.length, 'entra', 'entram') +
          (empresa ? ' em <b>' + esc(empresa.nomeFantasia || empresa.razaoSocial) + '</b>' : '') + '.<br>'
        : '') +
      (comFotos.length
        ? '<b>' + comFotos.length + ' já cadastrado' + plural(comFotos.length, '', 's') + '</b> ' +
          plural(comFotos.length, 'recebe', 'recebem') + ' foto. Só as fotos entram — ' +
          'nada do que você já preencheu é mexido.<br>'
        : '') +
      (paraAtualizar.length
        ? '<b>' + paraAtualizar.length + ' já cadastrado' + plural(paraAtualizar.length, '', 's') +
          '</b> ' + plural(paraAtualizar.length, 'recebe', 'recebem') + ' ficha nova. Só entra o ' +
          'que está em branco; o que você já preencheu fica como está.<br>'
        : '') +
      (nFotos ? '<b>' + nFotos + ' foto' + plural(nFotos, '', 's') + '</b> no total.<br>' : '') +
      (repetidos.length
        ? repetidos.length + ' já ' + plural(repetidos.length, 'está', 'estão') +
          ' cadastrado' + plural(repetidos.length, '', 's') + ' e ' +
          plural(repetidos.length, 'fica', 'ficam') + ' como ' +
          plural(repetidos.length, 'está', 'estão') + '.'
        : '') +
      (chamadosNovos.length
        ? '<b>' + chamadosNovos.length + ' chamado' + plural(chamadosNovos.length, '', 's') +
          '</b> ' + plural(chamadosNovos.length, 'é aberto', 'são abertos') +
          ', já no estado em que o serviço está.<br>'
        : '') +
      (chamadosJaFeitos.length
        ? chamadosJaFeitos.length + ' chamado' + plural(chamadosJaFeitos.length, '', 's') +
          ' desta lista já ' + plural(chamadosJaFeitos.length, 'foi lançado', 'foram lançados') +
          ' antes e ' + plural(chamadosJaFeitos.length, 'fica', 'ficam') + ' como ' +
          plural(chamadosJaFeitos.length, 'está', 'estão') + '.<br>'
        : '') +
      (pecasNovas.length
        ? '<b>' + pecasNovas.length + plural(pecasNovas.length, ' item', ' itens') +
          '</b> ' + plural(pecasNovas.length, 'entra', 'entram') +
          ' no cadastro de peças e serviços.<br>'
        : '') +
      (pecasPreco.length
        ? '<b>' + pecasPreco.length + ' preço' + plural(pecasPreco.length, '', 's') +
          '</b> ' + plural(pecasPreco.length, 'muda', 'mudam') + '.<br>'
        : '') +
      (!novos.length && !comFotos.length && !paraAtualizar.length && !chamadosNovos.length
        && !pecasNovas.length && !pecasPreco.length
        ? '<b>Não há nada a fazer com esta lista.</b>' : '') +
    '</div>' +

    (novos.length ? '<h3>Entram novos</h3><div class="tabelinha">' +
      novos.map(linhaConferencia).join("") + '</div>' : '') +
    (comFotos.length ? '<h3>Recebem fotos</h3><div class="tabelinha">' +
      comFotos.map(linhaConferencia).join("") + '</div>' : '') +
    (paraAtualizar.length ? '<h3>Recebem ficha nova</h3><div class="tabelinha">' +
      paraAtualizar.map(linhaAtualizacao).join("") + '</div>' : '') +
    (repetidos.length
      ? '<h3>Já cadastrados, não mexo</h3><div class="esc">' +
        repetidos.map(e => esc(e.codigo) + empresaDoCodigo(e.codigo)).join(" · ") + '</div>'
      : '') +
    (pecasPreco.length
      ? '<h3>Preços que mudam</h3><div class="tabelinha">' +
        pecasPreco.map(p => '<div class="reg"><div class="top"><div style="min-width:0">' +
          '<div class="nm">' + esc(p.descricao) + '</div></div>' +
          '<div class="dt" style="text-align:right;flex:0 0 auto">' +
            'Anterior: ' + esc(p.precoAntigo===null?'Não definido':reais(p.precoAntigo)) + '<br>Novo: <b>' + esc(reais(p.precoVenda)) + '</b></div>' +
        '</div></div>').join("") + '</div>'
      : '') +
    (pecasNovas.length
      ? '<h3>Entram no cadastro de peças</h3><div class="tabelinha">' +
        pecasNovas.map(p => '<div class="reg"><div class="top"><div style="min-width:0">' +
          '<div class="nm">' + esc(p.descricao) + '</div>' +
          (p.aplicacao ? '<div class="dt">' + esc(p.aplicacao) + '</div>' : '') + '</div>' +
          '<div class="dt" style="text-align:right;flex:0 0 auto">' +
            esc(reais(p.precoVenda)) + '</div>' +
        '</div></div>').join("") + '</div>'
      : '') +
    (chamadosNovos.length ? '<h3>Chamados que vão ser abertos</h3><div class="tabelinha">' +
      chamadosNovos.map(linhaChamado).join("") + '</div>' : '') +
    (chamadosSemMaquina.length
      ? '<h3>Chamados sem máquina</h3>' +
        '<div class="alert red" style="text-align:left">' +
          'Estes chamados apontam para um número de chopeira que não está cadastrado: <b>' +
          chamadosSemMaquina.map(c => esc(c.chopeiraCodigo)).join(" · ") + '</b>.<br>' +
          'Não são abertos. Cadastre a máquina primeiro, ou corrija o número.' +
        '</div>'
      : '') +
    (naoAchei.length
      ? '<h3>Não achei estes números</h3>' +
        '<div class="alert red" style="text-align:left">' +
          'Estas linhas só trazem fotos, e o número delas não bate com nenhum equipamento ' +
          'cadastrado: <b>' + naoAchei.map(e => esc(e.codigo)).join(" · ") + '</b>.<br>' +
          'As fotos destas não entram. Confira o número da etiqueta no cadastro e corrija a ' +
          'lista — se eu cadastrasse na mesma, nasceria uma chopeira em branco só com fotos.' +
        '</div>'
      : '') +

    '<div class="btns" style="margin-top:14px">' +
      ((novos.length || comFotos.length || paraAtualizar.length || chamadosNovos.length
        || pecasNovas.length || pecasPreco.length) && !(semEmpresa && novos.length)
        ? '<button class="btn pri" id="btImportarEq" onclick="gravarLista()">' +
          (() => {
            const partes = [];
            if(novos.length) partes.push('cadastrar ' + novos.length);
            if(paraAtualizar.length) partes.push('atualizar ' + paraAtualizar.length);
            if(comFotos.length) partes.push('juntar fotos a ' + comFotos.length);
            if(chamadosNovos.length) partes.push('abrir ' + chamadosNovos.length + ' chamado' +
              (chamadosNovos.length === 1 ? '' : 's'));
            if(pecasNovas.length) partes.push('cadastrar ' + pecasNovas.length +
              (pecasNovas.length === 1 ? ' item' : ' itens'));
            if(pecasPreco.length) partes.push('mudar ' + pecasPreco.length + ' preço' +
              (pecasPreco.length === 1 ? '' : 's'));
            const t = partes.join(' e ');
            return t.charAt(0).toUpperCase() + t.slice(1);
          })() +
          '</button>'
        : '') +
      '<button class="btn" onclick="editando=null;telaChopeiras()">Sair sem gravar</button>' +
    '</div>' +
    (semEmpresa && novos.length
      ? '<div class="alert red" style="margin-top:10px">Escolha a empresa antes de cadastrar ' +
        'equipamento novo. Para só acrescentar fotos, a empresa não é precisa.</div>' : '') +
  '</div>';
}

/* O nome de cada campo como ele aparece no formulário, para a
   conferência falar a mesma língua da tela de cadastro. */
const NOME_CAMPO = {
  local:"local", marca:"marca", modelo:"modelo", tipo:"tipo", torneiras:"torneiras",
  compressorMarca:"marca do compressor", compressorModelo:"modelo do compressor",
  compressorHp:"potência do compressor", compressorGas:"gás",
  compressorAplicacao:"aplicação do compressor"
};

function linhaChamado(c){
  const rot = (STATUS.find(x => x.id === c.status) || {}).rot || c.status;
  const quando = c.quando ? dataCurta(c.dataAtendimento||dataCivil(c.quando)) : "";
  return '<div class="reg"><div class="top"><div style="min-width:0">' +
    '<div class="nm">' + esc(c.chopeiraCodigo) + '</div>' + empresaDoCodigo(c.chopeiraCodigo) +
    '<div class="dt">' + esc(rot) + (quando ? ' · ' + esc(quando) : '') + '</div>' +
    (c.problemaRelatado
      ? '<div class="dt">' + esc(c.problemaRelatado.slice(0, 90)) + '</div>' : '') +
    (c.servicos.length
      ? '<div class="dt">' + c.servicos.map(sv =>
          esc(sv.tipo + (sv.detalhe ? ': ' + sv.detalhe.slice(0, 60) : '')+(sv.componente?' · '+resumoRegistroComponente(sv.componente):''))).join('<br>') + '</div><div class="esc">Registros da OS histórica; não alteram a ficha atual.</div>'
      : '<div class="dt">sem serviço registado</div>') +
    '</div></div></div>';
}

function linhaAtualizacao(e){
  const m = e.muda, preenche = Object.keys(m.campos);
  const diz = [];
  if(preenche.length)
    diz.push('preenche ' + preenche.map(k => (NOME_CAMPO[k] || k) + ' = ' +
      esc(m.campos[k])).join(', '));
  if(m.componentes.length) diz.push('acrescenta ' + m.componentes.length +
    ' à ficha técnica');
  if(m.observacoes) diz.push('acrescenta às observações');
  if(e.fotos.length) diz.push(e.fotos.length + ' foto' + (e.fotos.length === 1 ? '' : 's'));

  return '<div class="reg"><div class="top"><div style="min-width:0">' +
    '<div class="nm">' + esc(e.codigo) + '</div>' + empresaDoCodigo(e.codigo) +
    '<div class="dt">' + diz.join(' · ') + '</div>' +
    (m.componentes.length?'<div class="esc" style="overflow-wrap:anywhere">Registros a acrescentar (não prova troca física):<br>'+m.componentes.map(x=>esc(resumoRegistroComponente(x))).join('<br>')+'</div>':'') +
    (m.mantidos.length
      ? '<div class="dt">não mexo em: ' +
        m.mantidos.map(k => esc(NOME_CAMPO[k] || k)).join(', ') +
        ' — já tem valor no cadastro</div>'
      : '') +
    '</div></div></div>';
}

function linhaConferencia(e){
  const ficha = (e.componentes || []).length;
  const nf = (e.fotos || []).length;
  const umaFoto = nf === 1 ? "1 foto" : nf + " fotos";

  /* Uma linha que só traz fotos não descreve a máquina — descreve o que
     vai ser acrescentado a ela. Mostrar aqui "compressor não
     identificado" faria parecer que o cadastro ia ficar pior do que
     está, quando nada do cadastro é tocado. */
  if(e.acao === "sofotos" || e.acao === "naoachei"){
    return '<div class="reg"><div class="top"><div style="min-width:0">' +
      '<div class="nm">' + esc(e.codigo) + '</div>' + empresaDoCodigo(e.codigo) +
      '<div class="dt">' + (e.acao === "naoachei"
        ? 'não há equipamento com este número' : 'só fotos — o cadastro não é tocado') + '</div>' +
      '</div>' +
      '<div class="dt" style="text-align:right;flex:0 0 auto">' + umaFoto + '</div>' +
    '</div></div>';
  }

  return '<div class="reg"><div class="top"><div style="min-width:0">' +
    '<div class="nm">' + esc(e.codigo) +
      (e.provisorio ? ' <span class="dt">(provisório)</span>' : '') + '</div>' +
    '<div class="dt">' + esc([e.marca, e.modelo].filter(Boolean).join(" · ") || "—") + '</div>' +
    (e.compressorModelo
      ? '<div class="dt mono">' + esc([e.compressorMarca, e.compressorModelo].filter(Boolean).join(" ")) +
        (e.compressorGas ? ' · ' + esc(e.compressorGas) : '') + '</div>'
      : '<div class="dt">compressor não identificado no documento</div>') +
    (ficha?'<div class="esc" style="overflow-wrap:anywhere">Registros da ficha:<br>'+e.componentes.map(x=>esc(resumoRegistroComponente(x))).join('<br>')+'</div>':'')+
    '</div>' +
    '<div class="dt" style="text-align:right;flex:0 0 auto">' +
      (nf ? umaFoto + '<br>' : '') +
      (ficha ? ficha + ' na ficha' : '') + '</div>' +
  '</div></div>';
}

/* ── Os botões ────────────────────────────────────────────────────── */
function alterarTextoImportacao(valor){
  const d=editando.dados;
  d.texto=valor;
  d.validacaoId=(d.validacaoId||0)+1;d.validando=false;
  d.lido=null;
  d.conferencia=null;
  trocarLista("imp_resultado", '<div class="esc">Texto alterado. Confira novamente antes de gravar.</div>');
}

function arquivoDaLista(input){
  const f = input.files && input.files[0];
  if(!f) return;
  const tela=editando;
  const leitor = new FileReader();
  leitor.onload = () => {
    if(editando!==tela) return;
    alterarTextoImportacao(String(leitor.result || ""));
    telaChopeiras();
    conferirLista();
  };
  leitor.onerror = () => toast("Não deu para ler o arquivo.", "err");
  leitor.readAsText(f);
}

/* Mudar de empresa refaz a conferência com o destino novo, nunca
   reaproveita a decisão feita para a empresa anterior. */
function escolherEmpresaDaLista(id){
  const d=editando.dados;
  d.clienteId=id;
  if(d.lido || d.validando) conferirLista();
  else telaChopeiras();
}

/* Histórico mínimo por arquivo idêntico nesta aba/conta. Guardamos
   hashes e ids operacionais, nunca JSON, preços, fotos ou observações. */
function chaveDiarioImportacao(){return "chopeiras.importacao."+encodeURIComponent(chaveCarga());}
function lerDiarioImportacao(chave=chaveDiarioImportacao()){
  try{
    const raw=sessionStorage.getItem(chave),d=raw?JSON.parse(raw):{arquivos:{},pendenteHash:null};
    if(!d || typeof d.arquivos!=="object" || !d.arquivos) throw new Error("diário inválido");
    return d;
  }catch(_){return null;}
}
function guardarDiarioImportacao(chave,d){
  try{sessionStorage.setItem(chave,JSON.stringify(d));return true;}catch(_){return false;}
}
async function hashImportacao(v){
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));
  return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,"0")).join("");
}
function canonImportacao(v){
  return v && typeof v==="object"?Array.isArray(v)?v.map(canonImportacao):
    Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonImportacao(v[k])])):v;
}
async function provaImportacao(dados,campos){
  if(dados===null) return null;
  return hashImportacao(JSON.stringify(campos.map(k=>[k,Object.prototype.hasOwnProperty.call(dados,k),canonImportacao(dados[k])])));
}
function avisoDiarioImportacao(){
  const d=lerDiarioImportacao();
  if(!d) return '<div class="alert red">Diário de importação indisponível. Nenhuma lista pode ser gravada sem recibo.</div>';
  if(!d.pendenteHash) return "";
  return '<div class="alert yel">Uma gravação de importação precisa de conferência. Não repita a lista antes de resolver.</div>'+
    '<button class="btn" onclick="conferirReciboImportacao()">Conferir operação anterior</button>';
}
async function conferirReciboImportacao(){
  const tela=editando,conta=chaveCarga(),chave=chaveDiarioImportacao();
  if(!tela || tela.tipo!=="importarChopeiras" || tela.dados.gravando) return;
  const diario=lerDiarioImportacao(chave),h=diario?.pendenteHash;
  const pend=diario?.arquivos[h]?.pendente;
  if(!pend || !EU.admin) return;
  tela.dados.gravando=true;
  const vigente=()=>editando===tela && chaveCarga()===conta;
  try{
    await db.aguardarGravacoes();
    if(!vigente())return;
    const snap=await db.collection(pend.colecao).doc(pend.id).get({source:"server"});
    if(!vigente())return;
    if(snap.metadata && (snap.metadata.fromCache || snap.metadata.hasPendingWrites))
      throw new Error("Não foi possível confirmar o recibo no servidor.");
    const prova=await provaImportacao(snap.exists?snap.data():null,pend.campos);
    if(!vigente())return;
    if(prova===pend.depois){
      if(!diario.arquivos[h].done.includes(pend.passo))diario.arquivos[h].done.push(pend.passo);
    }else if(prova===pend.antes){
      if(!confirm("A fila foi conferida e a operação não consta como aplicada. Liberar nova conferência da lista?"))return;
    }else throw new Error("O registro mudou depois da tentativa. Confira manualmente; não será reaplicado automaticamente.");
    diario.arquivos[h].pendente=null;diario.pendenteHash=null;
    if(!guardarDiarioImportacao(chave,diario))throw new Error("Não foi possível atualizar o diário.");
    tela.dados.lido=null;tela.dados.conferencia=null;
    await recarregar();
    if(vigente()){telaChopeiras();toast("Recibo conferido. Confira novamente o arquivo; etapas confirmadas serão ignoradas.","ok");}
  }catch(err){if(vigente())toast("Não foi possível resolver: "+(err.message||err),"err");}
  finally{tela.dados.gravando=false;}
}
function marcarPassosImportacao(lido){
  lido.equipamentos.forEach((e,i)=>e.passo="equipamento:"+i);
  lido.chamados.forEach((c,i)=>c.passo="chamado:"+i);
  lido.pecas.forEach((p,i)=>p.passo="preco:"+i);
}
function cadastroAptoImportacao(){
  return EU.admin && CARGA.temDados && CARGA.estado!=="falha" && CARGA.estado!=="carregando";
}
function avisoCargaImportacao(){
  const d=editando && editando.dados;
  if(d){d.validacaoId=(d.validacaoId||0)+1;d.validando=false;d.lido=null;d.conferencia=null;}
  trocarLista("imp_resultado",'<div class="alert red">O cadastro não carregou por completo. Atualize e confira de novo antes de importar.</div><button class="btn" onclick="atualizar()">Atualizar cadastro</button>');
}

async function conferirLista(){
  const tela=editando,d=tela.dados;
  const campo=$("imp_texto");
  if(campo) d.texto=campo.value;
  const texto=(d.texto || "").trim();
  const clienteId=d.clienteId;
  const rev=d.validacaoId=(d.validacaoId||0)+1;
  const vigente=()=>editando===tela && d.validacaoId===rev &&
    d.clienteId===clienteId && String(d.texto||"").trim()===texto;
  d.lido=null;d.conferencia=null;d.validando=false;
  if(!cadastroAptoImportacao()) return avisoCargaImportacao();
  const diario=lerDiarioImportacao();
  if(!diario || diario.pendenteHash){trocarLista("imp_resultado",'<div class="esc">Resolva o aviso de recibo acima antes de conferir o arquivo.</div>');return;}
  if(!texto){
    trocarLista("imp_resultado","");
    return toast("Cole a lista, ou escolha o arquivo.", "err");
  }
  let hash;d.validando=true;
  trocarLista("imp_resultado",'<div class="esc" role="status">Identificando arquivo para não repetir etapas confirmadas…</div>');
  try{hash=await hashImportacao(JSON.stringify([clienteId,texto]));}catch(_){if(vigente()){d.validando=false;toast("Não foi possível identificar o arquivo com segurança.","err");}return;}
  if(!vigente())return;d.validando=false;
  const existentes=CHOPEIRAS.map(c=>chaveEtiqueta(c.codigo));
  const refs=ORDENS.map(o=>o.refImportacao).filter(Boolean);
  const lido=lerListaEquipamentos(texto,existentes,refs);
  marcarPassosImportacao(lido);
  const done=new Set(diario.arquivos[hash]?.done||[]);
  lido.confirmados=0;
  for(const campo of ["equipamentos","chamados","pecas"]){
    const antes=lido[campo].length;
    lido[campo]=lido[campo].filter(x=>!done.has(x.passo));
    lido.confirmados+=antes-lido[campo].length;
  }
  d.validando=true;
  try{await prepararRefsImportacao(lido,clienteId,ORDENS,CHOPEIRAS);}
  catch(_){if(vigente()){d.validando=false;toast("Não foi possível conferir a referência da OS.","err");}return;}
  if(!vigente())return;d.validando=false;
  const identidades=conferirIdentidades(lido,clienteId);
  lido.problemas.push(...identidades.problemas);
  const assinatura=assinaturaConferencia(lido,identidades);
  if(!lido.problemas.length && lido.equipamentos.some(e=>e.fotos.length || e.thumb)){
    d.validando=true;
    trocarLista("imp_resultado",'<div class="esc" role="status">Verificando imagens no aparelho. Nada será gravado.</div>');
    lido.problemas.push(...await validarDecodificacaoImportada(lido,vigente));
    if(!vigente()) return;
    d.validando=false;
  }
  if(!vigente()) return;
  if(!cadastroAptoImportacao()) return avisoCargaImportacao();
  d.lido=lido;
  d.conferencia={texto,clienteId,assinatura,hash,precos:assinaturaPrecos(lido.pecas,PECAS)};
  telaChopeiras();
}

/* Guarda as fotos de um equipamento e devolve os ids. Cada foto é um
   documento à parte, como já era a foto única: assim a lista de
   chopeiras abre sem carregar imagem nenhuma. */
/* O chamado é de quando o serviço foi feito, não de quando se importou.
   Com a data certa ele cai na semana certa e o laudo não mente. */
function carimbo(iso){
  const T = firebase.firestore.Timestamp;
  if(T && T.fromDate) return T.fromDate(new Date(iso));
  return firebase.firestore.FieldValue.serverTimestamp();
}

function prepararFotosImportacao(fotos,clienteId){
  return fotos.map(dataUrl=>{
    const ref=db.collection("fotos").doc();
    return [ref,{dataUrl,clienteId:clienteId||null,de:"chopeira",criadoEm:firebase.firestore.FieldValue.serverTimestamp()}];
  });
}
async function gravarLista(){
  const d = editando.dados;
  if(lerEnvioFicha()?.colecao==="pecas" || lerEnvioFicha()?.inacessivel || lerCatalogo()?.pendente || catalogoImportando) return toast("Confira a edição anterior do catálogo antes de importar.","err");
  if(d.gravando || d.validando) return;
  if(!navigator.onLine && !window.__demoLoja) return toast("Sem internet. Confira a lista quando a conexão voltar.","err");
  if(!cadastroAptoImportacao()) return avisoCargaImportacao();
  if(!d.lido || d.lido.problemas.length || !d.conferencia) return toast("Confira a lista primeiro.", "err");
  const texto=String($("imp_texto") ? $("imp_texto").value : d.texto || "").trim();
  const identidades=conferirIdentidades(d.lido,d.clienteId);
  if(texto!==d.conferencia.texto || d.clienteId!==d.conferencia.clienteId ||
     identidades.problemas.length || assinaturaConferencia(d.lido,identidades)!==d.conferencia.assinatura){
    d.lido=null;d.conferencia=null;
    trocarLista("imp_resultado",'<div class="alert red">A lista, empresa ou cadastro mudou. Confira novamente. Nada foi gravado.</div>');
    return;
  }

  const novos = d.lido.equipamentos.filter(e => e.acao === "novo");
  const comFotos = d.lido.equipamentos.filter(e => e.acao === "sofotos");
  const chamadosNovos = ((d.lido.chamados) || []).filter(c => c.acao === "novo");
  const pecasNovas = ((d.lido.pecas) || []).filter(p => p.acao === "nova");
  const pecasPreco = ((d.lido.pecas) || []).filter(p => p.acao === "preco");
  /* "muda" é calculado na conferência; sem ele não há o que atualizar. */
  const paraAtualizar = d.lido.equipamentos.filter(e => e.acao === "atualizar" && e.muda);
  if(novos.length && !d.clienteId) return toast("Escolha a empresa.", "err");
  if(!novos.length && !comFotos.length && !paraAtualizar.length && !chamadosNovos.length
     && !pecasNovas.length && !pecasPreco.length)
    return toast("Não há nada a fazer.", "ok");

  d.gravando=true;
  const controles=[...$("tela").querySelectorAll("input,textarea,select,button")];
  controles.forEach(x=>x.disabled=true);
  const bt = $("btImportarEq");
  if(bt){ bt.disabled = true; bt.textContent = "Gravando…"; }

  let feitos=0,fotosFeitas=0,chamadosFeitos=0,pecasFeitas=0,iniciouEscrita=false;
  const criadasAgora=[];
  const tela=editando,conta=chaveCarga(),listaConfirmada=d.lido,previa=d.conferencia;
  const chave=chaveDiarioImportacao(),diario=lerDiarioImportacao(chave);
  const catalogoConfirmado=PECAS.map(p=>({...p}));
  const vigente=()=>editando===tela && chaveCarga()===conta && EU.admin && d.lido===listaConfirmada && d.conferencia===previa;
  const conferirVigencia=()=>{if(!vigente())throw Object.assign(new Error("Conta ou tela mudou. Confira a lista novamente."),{code:"invalid-argument"});};
  const erroConferencia=msg=>Object.assign(new Error(msg),{code:"invalid-argument"});
  async function lerServidor(colecao){
    const snap=await db.collection(colecao).get({source:"server"});
    conferirVigencia();
    if(snap.metadata && (snap.metadata.fromCache || snap.metadata.hasPendingWrites))throw new Error("Não foi possível confirmar o cadastro no servidor.");
    return snap.docs.map(x=>({...x.data(),id:x.id}));
  }
  async function conferirPrecosNoServidor(pecas=listaConfirmada.pecas,esperado=previa.precos){
    if(!pecas.length)return;
    if(assinaturaPrecos(pecas,await lerServidor("pecas"))!==esperado)
      throw new Error("A tabela de preços mudou no servidor. Atualize e confira novamente.");
  }
  const registro=diario?.arquivos[previa.hash]||{done:[],pendente:null};
  async function gravarPasso(passo,colecao,ref,campos,antes,depois,acao){
    conferirVigencia();
    if(registro.done.includes(passo))throw erroConferencia("Etapa já confirmada; confira o arquivo de novo.");
    const pend={passo,colecao,id:ref.id,campos,antes:await provaImportacao(antes,campos),depois:await provaImportacao(depois,campos)};
    conferirVigencia();
    registro.pendente=pend;diario.arquivos[previa.hash]=registro;diario.pendenteHash=previa.hash;
    if(!guardarDiarioImportacao(chave,diario))throw erroConferencia("Não foi possível salvar o recibo. Nenhuma gravação desta etapa iniciada.");
    iniciouEscrita=true;
    try{await acao();}
    catch(err){
      if(["permission-denied","invalid-argument","firestore/permission-denied","firestore/invalid-argument"].includes(err.code)){
        registro.pendente=null;diario.pendenteHash=null;guardarDiarioImportacao(chave,diario);
      }
      throw err;
    }
    registro.done.push(passo);registro.pendente=null;diario.pendenteHash=null;
    if(!guardarDiarioImportacao(chave,diario))throw new Error("Gravação confirmada, mas recibo não atualizado. Confira antes de repetir.");
  }
  const loteCriacao=async writes=>{
    conferirVigencia();
    const lote=db.loteConfirmado();
    writes.forEach(([ref,dados])=>lote.set(ref,dados));
    await lote.commit();
  };
  async function atualizarMaquina(e,alvo){
    conferirVigencia();
    const ref=db.collection("chopeiras").doc(alvo.id);
    const fotos=prepararFotosImportacao(e.fotos,alvo.clienteId);
    const ids=fotos.map(([r])=>r.id);
    const mudanca=Object.assign({},e.muda?.campos||{});
    if(e.muda?.observacoes)mudanca.observacoes=e.muda.observacoes;
    if(e.muda?.problemasComponentes?.length)throw erroConferencia("Componentes precisam de conferência antes de gravar.");
    if(e.muda?.componentes.length){
      const anteriores=alvo.componentes||[],quando=new Date().toISOString(),quem=EU.nome||EU.email||"Giba";
      mudanca.componentes=anteriores.concat(e.muda.componentes);
      if(!alvo.fichaOriginal)mudanca.fichaOriginal={quando,quem,itens:anteriores.length?anteriores:mudanca.componentes};
      if(anteriores.length||alvo.fichaOriginal)mudanca.trocas=(alvo.trocas||[]).concat(e.muda.componentes.map(x=>({tipo:x.tipo,natureza:"Registro acrescentado por importação",antes:"(não constava)",depois:resumoRegistroComponente(x),quando,quem,ordemId:""})));
    }
    if(ids.length){
      const antigas=fotosDa(alvo),todas=antigas.concat(ids);
      mudanca.fotos=todas;mudanca.fotoId=alvo.fotoId||todas[0]||null;
      if(!alvo.thumb && e.thumb)mudanca.thumb=e.thumb;
    }
    const campos=Object.keys(mudanca).sort();
    if(!campos.length)return;
    const camposVinculo=[...new Set([...campos,"codigo","clienteId","fotoId","fotos","thumb",...(e.componentes.length?["componentes","fichaOriginal","trocas"]:[])])];
    const antes=await provaImportacao(alvo,camposVinculo);
    await gravarPasso(e.passo,"chopeiras",ref,campos,alvo,{...alvo,...mudanca},()=>db.runTransaction(async tx=>{
      const snap=await tx.get(ref);conferirVigencia();
      if(!snap.exists || await provaImportacao(snap.data(),camposVinculo)!==antes)
        throw erroConferencia("A ficha da máquina mudou no servidor. Confira novamente.");
      conferirVigencia();fotos.forEach(([r,v])=>tx.set(r,v));tx.update(ref,mudanca);
    },true));
    feitos++;fotosFeitas+=ids.length;
  }
  try{
    if(!diario || diario.pendenteHash || !previa.hash)throw new Error("Confira o recibo anterior antes de gravar.");
    await conferirPrecosNoServidor();
    if(listaConfirmada.chamados.length){
      const [ords,maqs]=await Promise.all([lerServidor("ordens"),lerServidor("chopeiras")]);
      for(const c of listaConfirmada.chamados){
        const ms=maqs.filter(x=>chaveEtiqueta(x.codigo)===chaveEtiqueta(c.chopeiraCodigo));
        const m=ms.length===1?ms[0]:null;
        const res=resolverRefImportada(c,ords,m,d.clienteId||m?.clienteId||"");
        if(res.tipo!==c.acao||(res.id||null)!==c.refAlvo)
          throw erroConferencia("Referência de OS mudou no servidor. Confira novamente antes de importar.");
      }
    }
    const comComponentes=listaConfirmada.equipamentos.filter(e=>e.componentes.length&&e.acao!=="novo");
    if(comComponentes.length){
      const lista=await lerServidor("chopeiras"),campos=["codigo","clienteId","componentes","fichaOriginal","trocas"];
      for(const e of comComponentes){
        const local=equipamentoPeloCodigo(e.codigo),servidor=local&&lista.find(x=>x.id===local.id);
        if(!local||!servidor||await provaImportacao(local,campos)!==await provaImportacao(servidor,campos))
          throw erroConferencia("Ficha de componentes mudou no servidor. Confira novamente antes de importar.");
      }
    }
    for(const e of novos){
      const lista=await lerServidor("chopeiras");
      if(lista.some(x=>chaveEtiqueta(x.codigo)===chaveEtiqueta(e.codigo)) ||
        lista.some(x=>Array.isArray(x.componentes) && x.componentes.some(c=>c?.serie && chaveEtiqueta(c.serie)===chaveEtiqueta(e.codigo))))
        throw erroConferencia("A etiqueta já consta no servidor ou coincide com série. Confira novamente.");
      const fotos=prepararFotosImportacao(e.fotos,d.clienteId),ids=fotos.map(([r])=>r.id);
      const ref=db.collection("chopeiras").doc(await idEquipamentoNovo(d.clienteId,e.codigo));
      const dados={codigo:e.codigo,clienteId:d.clienteId,local:e.local,marca:e.marca,modelo:e.modelo,
        tipo:e.tipo,torneiras:e.torneiras,compressorMarca:e.compressorMarca,compressorModelo:e.compressorModelo,
        compressorHp:e.compressorHp,compressorGas:e.compressorGas,compressorAplicacao:e.compressorAplicacao,
        observacoes:e.observacoes,componentes:e.componentes,provisorio:e.provisorio,
        thumb:e.thumb||null,fotoId:ids[0]||null,fotos:ids,criadoEm:firebase.firestore.FieldValue.serverTimestamp()};
      if(e.componentes.length)dados.fichaOriginal={quando:new Date().toISOString(),quem:EU.nome||EU.email||"Giba",itens:e.componentes};
      await gravarPasso(e.passo,"chopeiras",ref,["codigo","clienteId","fotos","componentes","fichaOriginal"],null,dados,()=>db.runTransaction(async tx=>{
        const s=await tx.get(ref);conferirVigencia();
        if(s.exists)throw erroConferencia("Identificador de novo equipamento já ocupado. Confira a etiqueta; nenhum cadastro será substituído.");
        fotos.forEach(([f,v])=>tx.set(f,v));tx.set(ref,dados);
      },true));
      criadasAgora.push({id:ref.id,...dados});feitos++;fotosFeitas+=ids.length;
    }
    for(const e of [...comFotos,...paraAtualizar]){
      const alvo=equipamentoPeloCodigo(e.codigo);
      if(!alvo)throw erroConferencia("Equipamento não encontrado. Confira novamente.");
      await atualizarMaquina(e,alvo);
    }
    for(const c of chamadosNovos){
      const maq=equipamentoPeloCodigo(c.chopeiraCodigo)||criadasAgora.find(x=>chaveEtiqueta(x.codigo)===chaveEtiqueta(c.chopeiraCodigo));
      if(!maq)throw erroConferencia("Não achei a máquina do chamado. Confira novamente.");
      const existentes=await lerServidor("ordens");
      if(resolverRefImportada(c,existentes,maq,maq.clienteId).tipo!=="novo")
        throw erroConferencia("A referência do chamado já consta ou está ambígua no servidor. Confira novamente.");
      const historico=[{status:"aberto",quando:c.dataAtendimento||c.quando,quem:EU.nome||EU.email||"Giba",
        nota:"Registo lançado a partir do atendimento, não houve chamado aberto antes."}];
      if(c.status!=="aberto")historico.push({status:c.status,quando:c.dataAtendimento||c.quando,quem:EU.nome||EU.email||"Giba",nota:""});
      const servicos=c.servicos.map(sv=>({quando:sv.quando,quem:EU.nome||EU.email||"Giba",tipo:sv.tipo,detalhe:sv.detalhe,componente:sv.componente}));
      const ref=db.collection("ordens").doc("importacao-os-"+await hashImportacao(chaveRefImportacao(c.ref))),refMaq=db.collection("chopeiras").doc(maq.id);
      const dados={numero:numeroOS(),clienteId:maq.clienteId,chopeiraId:maq.id,chopeiraCodigo:maq.codigo,status:c.status,
        problemaRelatado:c.problemaRelatado,fotos:[],thumb:maq.thumb||null,historico,agenda:{recolhaPrevista:"",entregaPrevista:""},
        abertoPor:{uid:EU.uid,nome:EU.nome||"",email:EU.email},naoLidoAdmin:false,naoLidoCliente:false,servicos,
        refImportacao:c.ref,refImportacaoProva:c.provaRef,...(c.dataAtendimento?{dataAtendimento:c.dataAtendimento}:{}),abertoEm:carimbo(c.quando),atualizadoEm:carimbo(c.quando)};
      // Componentes documentados em uma OS histórica permanecem na própria
      // OS; não comprovam quais peças estão instaladas hoje.
      await gravarPasso(c.passo,"ordens",ref,["numero","refImportacao","refImportacaoProva","clienteId","chopeiraId","servicos"],null,dados,()=>db.runTransaction(async tx=>{
        const [snap,concorrente]=await Promise.all([tx.get(refMaq),tx.get(ref)]);conferirVigencia();
        if(concorrente.exists)throw erroConferencia("Referência de OS já ocupada durante o envio. Confira novamente.");
        if(!snap.exists || snap.data().clienteId!==maq.clienteId || chaveEtiqueta(snap.data().codigo)!==chaveEtiqueta(maq.codigo))
          throw erroConferencia("O vínculo da máquina mudou no servidor.");
        tx.set(ref,dados);
      },true));
      chamadosFeitos++;
    }
    await conferirPrecosNoServidor();
    for(const p of pecasNovas){
      await conferirPrecosNoServidor([p],assinaturaPrecos([p],catalogoConfirmado));
      const ref=db.collection("pecas").doc();
      const dados={codigo:p.codigo,descricao:p.descricao,unidade:p.unidade,precoVenda:p.precoVenda,precoDefinido:true,
        aplicacao:p.aplicacao,observacoes:p.observacoes,criadoEm:firebase.firestore.FieldValue.serverTimestamp()};
      await gravarPasso(p.passo,"pecas",ref,["codigo","descricao","unidade","precoVenda","precoDefinido"],null,dados,()=>loteCriacao([[ref,dados]]));
      pecasFeitas++;
    }
    for(const p of pecasPreco){
      await conferirPrecosNoServidor([p],assinaturaPrecos([p],catalogoConfirmado));
      const ref=db.collection("pecas").doc(p.id),atual=catalogoConfirmado.find(x=>x.id===p.id);
      const campos=["codigo","descricao","unidade","precoVenda","precoDefinido","observacoes"];
      const antes=await provaImportacao(atual,campos);
      await gravarPasso(p.passo,"pecas",ref,campos,atual,{...atual,precoVenda:p.precoVenda,precoDefinido:true},()=>db.runTransaction(async tx=>{
        const snap=await tx.get(ref);conferirVigencia();
        if(!snap.exists || await provaImportacao(snap.data(),campos)!==antes)
          throw erroConferencia("O preço ou identificação mudou. Confira novamente.");
        conferirVigencia();tx.update(ref,{precoVenda:p.precoVenda,precoDefinido:true});
      },true));
      pecasFeitas++;
    }
    conferirVigencia();
    editando=null;await recarregar();if(chaveCarga()!==conta)return;irPara("chopeiras");
    toast(feitos+" equipamento(s), "+fotosFeitas+" foto(s), "+chamadosFeitos+" chamado(s) e "+pecasFeitas+" item(ns) de preço confirmados.","ok");
  }catch(err){
    if(!vigente())return;
    const resumo=feitos+" equipamento(s), "+fotosFeitas+" foto(s), "+chamadosFeitos+" chamado(s), "+pecasFeitas+" preço(s) confirmados.";
    toast("Importação interrompida. "+(err.message||err)+" "+resumo,"err");
    d.gravando=false;d.lido=null;d.conferencia=null;
    await recarregar();
    if(editando===tela && chaveCarga()===conta){
      telaChopeiras();
      trocarLista("imp_resultado",'<div class="alert red">'+esc(iniciouEscrita?"Importação interrompida. "+resumo+" Confira o recibo e o mesmo arquivo antes de continuar.":"Importação bloqueada antes de qualquer gravação. "+(err.message||err))+'</div>');
    }
  }finally{d.gravando=false;}
}

if(typeof module !== "undefined" && module.exports){
  module.exports = {lerListaEquipamentos: lerListaEquipamentos,
                    oQueMuda: oQueMuda,planejarComponentesImportados,chaveRefImportacao,refParecida,
                    CAMPOS_IMPORTAVEIS: CAMPOS_IMPORTAVEIS,
                    lerPecas,precoValidoImportacao,assinaturaPrecos};
}
