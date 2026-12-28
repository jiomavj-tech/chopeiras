/* ═══════════════════════════════════════════════════════════════════
   ORCAMENTO

   Catálogo de peças, montar e responder orçamento

   Script clássico, não módulo: o aplicativo tem 147 handlers escritos
   no próprio HTML (onclick="salvarCliente()"), e módulo tem escopo
   próprio — todos parariam de funcionar de uma vez. A ordem de
   carregamento está no index.html.
   ═══════════════════════════════════════════════════════════════════ */

/* ═══════════════════════════════════════════════════════════════════
   PEÇAS E ORÇAMENTO

   O orçamento é do Giba; a resposta é do cliente. Peças e serviço vão
   em linhas separadas porque é assim que o cliente decide: ele aceita
   pagar a peça, discute a mão de obra, ou o contrário.
   ═══════════════════════════════════════════════════════════════════ */

/* Nomes tirados da tabela de peças de chopeira do app de compressores.
   Servem de sugestão ao cadastrar — ninguém é obrigado a usá-los. */
const PECAS_SUGERIDAS = [
  "Pressostato de baixa (KP1 Danfoss)",
  "Pressostato de alta (cartucho)",
  "Pressostato RCP Robert Shaw",
  "Relé de partida magnético",
  "Relé de partida voltimétrico",
  "Capacitor de partida (eletrolítico)",
  "Capacitor permanente (de marcha)",
  "Protetor térmico",
  "Válvula solenoide (linha de líquido)",
  "Micromotor do ventilador do condensador",
  "Resistência de degelo",
  "Compressor",
  "Filtro secador",
  "Torneira",
  "Guarnição de torneira",
  "Bomba de água",
  "Serpentina",
  "Gás refrigerante (carga)"
];

const SERVICOS_SUGERIDOS = [
  "Mão de obra — manutenção corretiva",
  "Mão de obra — troca de componente",
  "Limpeza e higienização",
  "Carga de gás e teste de estanqueidade",
  "Recolha e entrega"
];


/* O cliente digita "45,90"; o teclado numérico do celular às vezes dá
   "45.90". Os dois têm de virar o mesmo número. */


/* ═══════════════ CADASTRO DE PEÇAS (admin) ═══════════════ */
/* Catálogo de referência: preço da fonte é marcador, não valor de venda.
   Diário por conta/aba, ID estável, lotes confirmados de até 100 peças. */
const CAMPOS_CATALOGO=["codigo","descricao","unidade","precoVenda","precoDefinido","aplicacao","observacoes"];
const ETAPA_CATALOGO=100;
function chaveCatalogo(){return "chopeiras.catalogo."+encodeURIComponent(chaveCarga());}
function lerCatalogo(chave=chaveCatalogo()){
  try{const raw=sessionStorage.getItem(chave);const d=raw?JSON.parse(raw):{fonte:null,feitos:[],pendente:null};
    if(!d||!Array.isArray(d.feitos)||(d.pendente&&!Array.isArray(d.pendente.itens)))return null;return d;
  }catch(_){return null;}
}
function guardarCatalogo(chave,d){try{sessionStorage.setItem(chave,JSON.stringify(d));return true;}catch(_){return false;}}
function avisoCatalogo(){
  const d=lerCatalogo();
  if(!d)return '<div class="alert red">Diário do catálogo indisponível. Importação bloqueada.</div>';
  if(d.pendente)return '<div class="alert yel">Há etapa do catálogo por confirmar. '+d.feitos.length+' itens de etapas anteriores confirmados.</div><button class="btn" onclick="conferirCatalogo()">Conferir etapa do catálogo</button>';
  return d.feitos.length?'<div class="esc">'+d.feitos.length+' itens confirmados da importação interrompida. Confira o mesmo catálogo para continuar.</div>':"";
}
let catalogoImportando=false;
const chaveDescCatalogo=v=>String(v||"").trim().toLowerCase();
async function prepararCatalogo(brutos){
  if(!Array.isArray(brutos)||!brutos.length||brutos.length>2000)throw new Error("Catálogo vazio, inválido ou acima do limite.");
  const codigos=new Set(),descricoes=new Set(),itens=[];
  for(const p of brutos){
    if(!p||typeof p!=="object"||["codigo","descricao","unidade","aplicacao","observacoes"].some(k=>typeof p[k]!=="string") ||
       !p.descricao.trim()||!p.unidade.trim()||p.precoVenda!==0||p.codigo.length>150||p.descricao.length>300||p.unidade.length>40||p.aplicacao.length>2500||p.observacoes.length>10000)throw new Error("Registro de referência inválido ou com preço inesperado. Nenhuma peça será criada.");
    const dados={codigo:p.codigo.trim(),descricao:p.descricao.trim(),unidade:p.unidade.trim(),precoVenda:null,precoDefinido:false,aplicacao:p.aplicacao.trim(),observacoes:p.observacoes.trim()};
    const c=codigoPeca(dados.codigo),n=chaveDescCatalogo(dados.descricao);
    if((c&&codigos.has(c))||descricoes.has(n))throw new Error("Identidade repetida no catálogo de referência. Confira o arquivo.");
    if(c)codigos.add(c);descricoes.add(n);
    const id=(c?"manual-":"catalogo-")+await hashImportacao(c||JSON.stringify([n,chaveDescCatalogo(dados.unidade),chaveDescCatalogo(dados.aplicacao)]));
    itens.push({id,dados,prova:await provaImportacao(dados,CAMPOS_CATALOGO)});
  }
  return itens;
}
function planoCatalogo(itens,cadastro,feitos){
  const novas=[],preservadas=[];
  for(const p of itens){
    const c=codigoPeca(p.dados.codigo),n=chaveDescCatalogo(p.dados.descricao);
    if(feitos.includes(p.id)){
      if(!cadastro.some(x=>x.id===p.id))throw new Error("Peça de etapa já confirmada não consta no servidor. Confira manualmente; não será recriada.");
      preservadas.push(p);continue;
    }
    const candidatos=cadastro.filter(x=>x.id===p.id||(c&&codigoPeca(x.codigo)===c)||chaveDescCatalogo(x.descricao)===n);
    if(candidatos.length>1)throw new Error("Mais de um cadastro coincide com "+p.dados.descricao+". Confira manualmente.");
    if(candidatos.length){
      const x=candidatos[0];
      if(chaveDescCatalogo(x.descricao)!==n || c&&codigoPeca(x.codigo)!==c ||
        !c&&(codigoPeca(x.codigo)||chaveDescCatalogo(x.unidade)!==chaveDescCatalogo(p.dados.unidade)||chaveDescCatalogo(x.aplicacao)!==chaveDescCatalogo(p.dados.aplicacao)))
        throw new Error("Identidade divergente em "+p.dados.descricao+". Nenhum cadastro existente será substituído.");
      preservadas.push(p);
    }else novas.push(p);
  }
  return {novas,preservadas};
}
async function catalogoServidor(){
  const s=await db.collection("pecas").get({source:"server"});
  if(s.metadata&&(s.metadata.fromCache||s.metadata.hasPendingWrites))throw new Error("Catálogo não confirmado no servidor.");
  return s.docs.map(d=>({...d.data(),id:d.id}));
}
async function conferirCatalogo(){
  if(!EU.admin||catalogoImportando||VISTA!=="pecas")return;
  const conta=chaveCarga(),chave=chaveCatalogo(),d=lerCatalogo(chave),banco=db;
  if(!d?.pendente)return;
  const vigente=()=>EU.admin&&chaveCarga()===conta&&VISTA==="pecas";
  catalogoImportando=true;
  try{
    await banco.aguardarGravacoes();if(!vigente())return;
    const lista=await catalogoServidor();if(!vigente())return;
    const provas=await Promise.all(d.pendente.itens.map(p=>provaImportacao(lista.find(x=>x.id===p.id)||null,CAMPOS_CATALOGO)));
    if(!vigente())return;
    if(provas.every((v,i)=>v===d.pendente.itens[i].prova)){
      d.feitos.push(...d.pendente.itens.map(p=>p.id));d.pendente=null;
      if(!guardarCatalogo(chave,d))throw new Error("Diário indisponível; nenhuma etapa será repetida.");
      await recarregar();if(vigente()){telaPecas();toast("Etapa confirmada. Confira o mesmo catálogo para continuar.","ok");}
    }else if(provas.every(v=>v===null)){
      if(confirm("A etapa não consta no servidor. Liberar nova tentativa apenas dos itens faltantes?")){
        d.pendente=null;if(!guardarCatalogo(chave,d))throw new Error("Diário indisponível.");if(vigente()){telaPecas();toast("Nova tentativa liberada.","ok");}
      }
    }else throw new Error("A etapa não coincide integralmente com o recibo. Confira manualmente; não será repetida.");
  }catch(e){if(vigente())toast("Não foi possível conferir: "+(e.message||e),"err");}
  finally{catalogoImportando=false;}
}
async function importarPecasCompressores(){
  if(!EU.admin||VISTA!=="pecas"||editando||catalogoImportando)return;
  if(lerEnvioFicha()||lerDiarioImportacao()?.pendenteHash)return toast("Confira a edição ou importação anterior antes de continuar.","err");
  if(!navigator.onLine&&!window.__demoLoja)return toast("Conecte-se para conferir o catálogo.","err");
  const conta=chaveCarga(),chave=chaveCatalogo(),banco=db,d=lerCatalogo(chave);
  if(!d||d.pendente)return toast("Confira a etapa anterior do catálogo antes de tentar novamente.","err");
  const vigente=()=>EU.admin&&chaveCarga()===conta&&VISTA==="pecas"&&!editando;
  const bt=$("btImportar");if(bt)bt.disabled=true;
  catalogoImportando=true;
  let confirmados=0;
  try{
    const v=document.querySelector('meta[name="giba-release"]')?.content;
    const r=await fetch("./pecas-compressores.json"+(v?"?v="+encodeURIComponent(v):""));if(!r.ok)throw new Error("Catálogo não encontrado.");
    const itens=await prepararCatalogo((await r.json()).pecas);
    const fonte=await hashImportacao(JSON.stringify(itens.map(p=>[p.id,p.prova])));
    if(!vigente())return;
    if(d.fonte&&d.fonte!==fonte&&d.feitos.length)throw new Error("A fonte mudou após etapas confirmadas. Confira manualmente, sem reaplicar dados.");
    d.fonte=fonte;
    let plano=planoCatalogo(itens,await catalogoServidor(),d.feitos);
    if(!vigente())return;
    if(!plano.novas.length){
      if(!guardarCatalogo(chave,{fonte:null,feitos:[],pendente:null}))throw new Error("Diário indisponível.");
      telaPecas();return toast("Todos os itens já cadastrados. Nada foi sobrescrito.","ok");
    }
    if(!confirm("Trazer "+plano.novas.length+" peça(s) de referência? "+plano.preservadas.length+" cadastro(s) serão preservados. Preço não definido: nenhum valor será aplicado. A importação confirma etapas de até "+ETAPA_CATALOGO+" itens."))return;
    const previstos=new Set(plano.novas.map(x=>x.id));
    while(plano.novas.length){
      if(!vigente())return;
      if(plano.novas.some(p=>!previstos.has(p.id)))throw new Error("Catálogo mudou. Confira novamente os itens faltantes.");
      const etapa=plano.novas.slice(0,ETAPA_CATALOGO),refs=etapa.map(p=>banco.collection("pecas").doc(p.id));
      d.pendente={itens:etapa.map(p=>({id:p.id,prova:p.prova}))};
      if(!guardarCatalogo(chave,d))throw new Error("Diário indisponível. Nenhuma etapa iniciada.");
      try{
        await banco.runTransaction(async tx=>{
          const snaps=await Promise.all(refs.map(ref=>tx.get(ref)));
          if(!vigente()||snaps.some(s=>s.exists))throw Object.assign(new Error("Cadastro mudou durante a etapa. Confira novamente."),{code:"invalid-argument"});
          etapa.forEach((p,i)=>tx.set(refs[i],{...p.dados,criadoEm:firebase.firestore.FieldValue.serverTimestamp()}));
        },true);
      }catch(e){
        if(["permission-denied","invalid-argument","firestore/permission-denied","firestore/invalid-argument"].includes(e.code)){
          d.pendente=null;guardarCatalogo(chave,d);
        }
        throw e;
      }
      d.feitos.push(...etapa.map(p=>p.id));d.pendente=null;confirmados+=etapa.length;
      if(!guardarCatalogo(chave,d))throw new Error("Etapa confirmada, mas diário pendente de conferência.");
      if(!vigente())return;
      plano=planoCatalogo(itens,await catalogoServidor(),d.feitos);
    }
    if(!guardarCatalogo(chave,{fonte:null,feitos:[],pendente:null}))throw new Error("Diário indisponível.");
    await recarregar();if(vigente()){telaPecas();toast(confirmados+" peças confirmadas. Preços não definidos.","ok");}
  }catch(e){if(vigente()){await recarregar();if(vigente()){telaPecas();toast("Importação interrompida. "+confirmados+" itens confirmados nesta tentativa. "+(e.message||e),"err");}}}
  finally{catalogoImportando=false;if(bt?.isConnected)bt.disabled=false;}
}

/* As observações entram na busca de propósito: é lá que fica o
   "substitui: EM20HHR, EM20HHP…" de cada compressor, e o "serve:
   FG70AK" de cada relé e protetor. Chega uma máquina, digita-se o que
   está escrito nela e aparece o que se compra hoje. */
function listaPecas(){
  const busca = (window.__buscaPec || "").toLowerCase();
  const lista = PECAS.filter(p => !busca ||
    [p.codigo, p.descricao, p.aplicacao, p.observacoes]
      .map(x => x || "").join(" ").toLowerCase().includes(busca));

  return lista.length ? lista.map(cartaoPeca).join("") :
    '<div class="vazio">' + (PECAS.length ? "Nada encontrado." :
      "Nenhuma peça cadastrada. Lance as que você mais troca — elas entram no orçamento com um toque.") +
    '</div>';
}

function filtrarPecas(v){
  window.__buscaPec = v;
  trocarLista("listaPecas", listaPecas());
}

function telaPecas(){
  if(editando && editando.tipo === "peca") return formPeca();

  $("tela").innerHTML =
    '<div id="reciboFicha">'+avisoEnvioFicha()+'</div>' +
    '<div id="reciboCatalogo">'+avisoCatalogo()+'</div>'+
    '<div class="btns" style="margin:0 0 12px">' +
      '<button class="btn pri" onclick="novaPeca()">+ Nova peça</button>' +
      '<button class="btn" id="btImportar" onclick="importarPecasCompressores()">Trazer do Compressores</button>' +
      '<button class="btn" onclick="atualizar()">Atualizar</button>' +
    '</div>' +
    '<div class="busca"><input placeholder="Código, descrição, ou o modelo da máquina" value="' +
      esc(window.__buscaPec||"") + '" oninput="filtrarPecas(this.value)"></div>' +
    '<div id="listaPecas">' + listaPecas() + '</div>';
}

function precoCatalogoTexto(v,definido){
  if(v===null&&definido===false)return "Preço não definido";
  if(typeof v!=="number" || decimalCadastro(v,2)===null) return "Preço não confirmado";
  return v===0&&definido!==true?"R$ 0,00 · conferir":reais(v);
}
function cartaoPeca(p){
  return '<div class="reg"><div class="top"><div style="min-width:0">' +
    '<div class="nm">' + esc(p.descricao) + '</div>' +
    (p.codigo ? '<div class="dt mono">' + esc(p.codigo) + '</div>' : '') +
    (p.aplicacao ? '<div class="dt">' + esc(p.aplicacao) + '</div>' : '') +
    '</div>' +
    '<div style="text-align:right"><div class="nm" style="color:var(--copperhi);white-space:nowrap">' +
      esc(precoCatalogoTexto(p.precoVenda,p.precoDefinido)) + '</div>' +
      '<div class="dt">' + esc(p.unidade || "un") + '</div>' +
      '<button class="btn sm" style="margin-top:6px" data-id="'+esc(p.id)+'" onclick="editarPeca(this.dataset.id)">Abrir</button>' +
    '</div></div></div>';
}

function novaPeca(){
  editando = {tipo:"peca", id:null, dados:{codigo:"", descricao:"", unidade:"un",
    precoVenda:"", aplicacao:"", observacoes:""}};
  telaPecas();
}
function editarPeca(id){
  const p = PECAS.find(x => x.id === id);
  if(!p || !EU.admin) return;
  editando = {tipo:"peca", id:id, dados:JSON.parse(JSON.stringify(p))};
  telaPecas();
}

function formPeca(){
  const d = editando.dados;
  $("tela").innerHTML =
    '<div class="card">' +
      '<h2>' + (editando.id ? "Editar peça" : "Nova peça") + '</h2>' +
      '<div id="reciboFicha">'+avisoEnvioFicha()+'</div>' +
      '<div class="muted">O preço aqui é o de venda: é ele que entra no orçamento, e dá para ' +
        'mudar em cada orçamento sem mexer no cadastro.</div>' +

      '<label for="p_desc">Descrição</label>' +
      '<input id="p_desc" list="sugestoesPeca" value="' + esc(d.descricao) + '">' +
      '<datalist id="sugestoesPeca">' +
        PECAS_SUGERIDAS.map(s => '<option value="' + esc(s) + '"></option>').join("") +
      '</datalist>' +
      '<div class="esc">A lista sugere as peças de chopeira do seu app de compressores. ' +
        'Pode escrever qualquer outra.</div>' +

      '<div class="lin">' +
        '<div><label for="p_cod">Código</label><input id="p_cod" value="' + esc(d.codigo) + '"></div>' +
        '<div style="flex:0 0 100px"><label for="p_un">Unidade</label><input id="p_un" list="unidadesPeca" value="' +
          esc(d.unidade || "un") + '"><datalist id="unidadesPeca"><option value="un"><option value="m"><option value="kg"><option value="l"><option value="par"><option value="kit"></datalist></div>' +
      '</div>' +
      '<label for="p_preco">Preço de venda</label>' +
      '<input id="p_preco" inputmode="decimal" value="' +
        esc(d.precoVenda==null?"":String(d.precoVenda).replace(".", ",")) + '" placeholder="0,00">' +
      '<label for="p_aplic">Serve em</label>' +
      '<input id="p_aplic" placeholder="Embraco 1/5 HP, chopeira Beertec" value="' + esc(d.aplicacao) + '">' +
      '<label for="p_obs">Observações</label><textarea id="p_obs">' + esc(d.observacoes || "") + '</textarea>' +

      '<div class="btns">' +
        '<button class="btn pri" id="btPeca" onclick="salvarPeca()">Salvar</button>' +
        '<button class="btn" onclick="irPara(\'pecas\')">Cancelar</button>' +
        (editando.id ? '<button class="btn dg" onclick="apagarPeca()">Apagar</button>' : '') +
      '</div>' +
    '</div>';
}

function codigoPeca(v){return String(v||"").trim().toLowerCase();}
function validarPeca(d){
  if(!d.descricao)return "Falta a descrição da peça.";
  if(!d.unidade)return "Informe a unidade (un, m, kg, l, par, kit ou outra).";
  if(d.precoVenda===null)return "Informe o preço válido com até duas casas decimais. Para zero, digite 0.";
  if(d.codigo.length>150||d.descricao.length>300||d.unidade.length>40||d.aplicacao.length>2500||d.observacoes.length>10000)
    return "Texto acima do limite do cadastro. Reduza o campo antes de salvar.";
  return "";
}
async function salvarPeca(){
  if(!EU.admin||editando?.tipo!=="peca")return;
  const d={
    codigo:$("p_cod").value.trim(),descricao:$("p_desc").value.trim(),
    unidade:$("p_un").value.trim(),precoVenda:decimalCadastro($("p_preco").value,2),precoDefinido:true,
    aplicacao:$("p_aplic").value.trim(),observacoes:$("p_obs").value.trim()
  };
  const erro=validarPeca(d);if(erro)return toast(erro,"err");
  return gravarPecaConferida(d);
}
async function apagarPeca(){
  if(!EU.admin||editando?.tipo!=="peca"||!editando.id)return;
  if(!confirm("Apagar esta peça do catálogo? Orçamentos e históricos já registrados não mudam. Confira o código e a descrição antes de continuar."))return;
  return gravarPecaConferida(null);
}
async function gravarPecaConferida(d){
  const ficha=editando,conta=chaveCarga(),chave=chaveEnvioFicha(),banco=db;
  const vigente=()=>EU.admin&&editando===ficha&&chaveCarga()===conta;
  if(!vigente()||ficha.tipo!=="peca"||ficha.gravando||conferindoEnvioFicha)return;
  if(lerEnvioFicha(chave))return toast("Confira a edição anterior antes de repetir.","err");
  if(lerDiarioImportacao()?.pendenteHash||lerCatalogo()?.pendente||catalogoImportando)return toast("Confira a importação pendente antes de editar o catálogo.","err");
  if(!navigator.onLine&&!window.__demoLoja)return toast("Sem internet. Preserve o formulário até a conexão voltar.","err");
  ficha.gravando=true;
  const controles=[...$("tela").querySelectorAll("input,textarea,button")].map(el=>({el,disabled:el.disabled}));
  controles.forEach(x=>x.el.disabled=true);
  const erro=msg=>Object.assign(new Error(msg),{code:"invalid-argument"});
  let recibo=null;
  try{
    const snap=await banco.collection("pecas").get({source:"server"});
    if(!vigente())return;
    if(snap.metadata&&(snap.metadata.fromCache||snap.metadata.hasPendingWrites))throw erro("Catálogo não confirmado no servidor.");
    const lista=snap.docs.map(x=>({...x.data(),id:x.id}));
    if(d&&codigoPeca(d.codigo)&&lista.some(x=>x.id!==ficha.id&&codigoPeca(x.codigo)===codigoPeca(d.codigo)))
      throw erro("Já existe outra peça com este código no servidor.");
    const atual=ficha.id?lista.find(x=>x.id===ficha.id):null;
    // Comparar campos relevantes, inclusive campos adicionais na exclusão.
    const campos=d?Object.keys(d).sort():[...new Set([...Object.keys(atual||{}),...Object.keys(ficha.dados||{})])].filter(x=>x!=="id"&&x!=="criadoEm").sort();
    if(ficha.id&&(!atual||await provaImportacao(atual,campos)!==await provaImportacao(ficha.dados,campos)))
      throw erro("O cadastro mudou desde que foi aberto. Atualize e confira.");
    const id=ficha.id||((d&&codigoPeca(d.codigo))?"manual-"+await hashImportacao(codigoPeca(d.codigo)):undefined);
    const ref=banco.collection("pecas").doc(id);
    const antes=await provaImportacao(atual,campos),depois=await provaImportacao(d?{...atual,...d}:null,campos);
    if(!vigente())return;
    recibo={colecao:"pecas",id:ref.id,campos,antes,depois};
    if(!guardarEnvioFicha(chave,recibo)){recibo=null;throw erro("Não foi possível guardar o recibo. Nenhuma gravação iniciada.");}
    await banco.runTransaction(async tx=>{
      const s=await tx.get(ref);
      if(!vigente()||await provaImportacao(s.exists?s.data():null,campos)!==antes)
        throw erro("O cadastro mudou durante o envio. Confira antes de repetir.");
      if(!vigente())throw erro("A conta ou cadastro mudou durante o envio.");
      if(d){if(s.exists)tx.update(ref,d);else tx.set(ref,{...d,criadoEm:firebase.firestore.FieldValue.serverTimestamp()});}
      else tx.delete(ref);
    },true);
    retirarEnvioFicha(chave,recibo.id);
    if(!vigente())return;
    await recarregar();
    if(vigente()){irPara("pecas");toast(d?"Peça salva e confirmada.":"Exclusão confirmada. Orçamentos preservados.","ok");}
  }catch(err){
    if(recibo&&["permission-denied","invalid-argument","firestore/permission-denied","firestore/invalid-argument"].includes(err.code))retirarEnvioFicha(chave,recibo.id);
    if(vigente()){toast((lerEnvioFicha(chave)?"Gravação sem confirmação. Confira o recibo antes de repetir. ":"Não deu: ")+(err.message||err),"err");
      if($("reciboFicha"))$("reciboFicha").innerHTML=avisoEnvioFicha();}
  }finally{ficha.gravando=false;if(vigente())controles.forEach(x=>x.el.disabled=x.disabled);}
}
/* ═══════════════ ORÇAMENTO ═══════════════ */

function valorOrcTexto(v){
  return typeof v==="number" && Number.isFinite(v) && v>=0?reais(v):"Não informado";
}
const CAMPOS_RECIBO_ORC=["clienteId","chopeiraId","status","orcamento","decisaoCliente","historico"];
function assinaturaOrc(o){return JSON.stringify(CAMPOS_RECIBO_ORC.map(k=>[k,Object.prototype.hasOwnProperty.call(o,k),canonImportacao(o[k])]));}
function erroOrc(msg){return Object.assign(new Error(msg),{code:"invalid-argument"});}
async function gravarOrcamentoComRecibo(o,vigente,validar,preparar,origem){
  const chave=chaveEnvioFicha(),ref=db.collection("ordens").doc(o.id);
  if(lerEnvioFicha(chave))throw erroOrc("Confira a edição anterior antes de repetir.");
  if(!navigator.onLine&&!window.__demoLoja)throw erroOrc("Sem internet. Nenhuma gravação iniciada.");
  if(typeof db.runTransaction!=="function")throw erroOrc("Transação de orçamento indisponível.");
  const base=await provaImportacao(o,CAMPOS_RECIBO_ORC);
  let recibo=null;
  const confirmar=async snap=>{
    if(!vigente()||!snap.exists||snap.metadata&&(snap.metadata.fromCache||snap.metadata.hasPendingWrites))
      throw erroOrc("Não foi possível confirmar o orçamento no servidor.");
    const atual=snap.data();
    if(!ordemVisivel(atual)||await provaImportacao(atual,CAMPOS_RECIBO_ORC)!==base)
      throw erroOrc("O orçamento ou situação mudou. Atualize e confira.");
    validar(atual);return atual;
  };
  try{
    const atual=await confirmar(await ref.get({source:"server"}));
    const mudanca=preparar(atual);
    const depois=await provaImportacao({...atual,...mudanca},CAMPOS_RECIBO_ORC);
    if(!vigente()||lerEnvioFicha(chave))throw erroOrc("Conta ou outra operação mudou. Confira.");
    recibo={colecao:"ordens",id:ref.id,clienteId:o.clienteId,origem,campos:CAMPOS_RECIBO_ORC.slice(),antes:base,depois};
    if(!guardarEnvioFicha(chave,recibo)){recibo=null;throw erroOrc("Não foi possível guardar o recibo. Nenhuma gravação iniciada.");}
    await db.runTransaction(async tx=>{
      await confirmar(await tx.get(ref));
      if(!vigente())throw erroOrc("Conta ou tela mudou.");
      tx.update(ref,mudanca);
    },true);
    retirarEnvioFicha(chave,recibo.id);
    return mudanca;
  }catch(e){
    if(recibo&&["permission-denied","invalid-argument","firestore/permission-denied","firestore/invalid-argument"].includes(e.code))retirarEnvioFicha(chave,recibo.id);
    throw e;
  }
}
function historicoOrc(atual,registro){
  if(atual.historico!=null&&!Array.isArray(atual.historico))throw erroOrc("Histórico legado precisa de conferência; não será substituído.");
  return (atual.historico||[]).concat([registro]);
}
function aplicarMudancaOrc(o,mudanca){
  const {atualizadoEm,...dados}=mudanca;Object.assign(o,dados);
}
/* O que os dois lados veem, depois de o orçamento estar na mesa. */
function blocoOrcamento(o){
  const orc = o.orcamento;
  const ativo=o.status==="orcamento_enviado";
  if(!orc||!Array.isArray(orc.itens)||!orc.itens.length)
    return ativo||orc?'<h3>Orçamento</h3><div class="alert yel">Registro ausente ou incompleto. Orçamento a conferir; nenhuma resposta ou cobrança presumida.</div>':"";
  const operacional=situacaoOrcamentoOperacional(o);

  const linhas = tipo => orc.itens.filter(i => i&&typeof i==="object"&&i.tipo === tipo).map(i =>
    '<tr><td style="padding:7px 8px 7px 0">' + esc(i.descricao) +
      '<div class="dt">' + esc(i.qtd) + ' × ' + esc(valorOrcTexto(i.valorUnit)) + '</div></td>' +
    '<td style="padding:7px 0;text-align:right;white-space:nowrap;font-weight:700">' +
      esc((centavosLinha(i)===null?"Não informado":reais(centavosLinha(i)/100))) + '</td></tr>').join("");

  const pecas = linhas("peca"), servicos = linhas("servico");
  const d=o.decisaoCliente,estado=estadoRespostaOrcamento(o),ate=validoAte(o),prazo=inteiroPrazo(orc.prazoDias);
  const conferido=orcamentoConferido(orc);

  return '<h3>Orçamento</h3>' +
    '<table style="width:100%">' +
      (pecas ? '<tr><td colspan="2" class="muted" style="padding-top:6px;font-size:11px;' +
        'text-transform:uppercase;letter-spacing:1.2px">Peças</td></tr>' + pecas +
        '<tr><td class="muted" style="padding:6px 0">Subtotal peças</td>' +
        '<td style="text-align:right;padding:6px 0">' + esc(valorOrcTexto(orc.totalPecas)) + '</td></tr>' : '') +
      (servicos ? '<tr><td colspan="2" class="muted" style="padding-top:12px;font-size:11px;' +
        'text-transform:uppercase;letter-spacing:1.2px">Serviço</td></tr>' + servicos +
        '<tr><td class="muted" style="padding:6px 0">Subtotal serviço</td>' +
        '<td style="text-align:right;padding:6px 0">' + esc(valorOrcTexto(orc.totalServico)) + '</td></tr>' : '') +
      '<tr><td style="padding:11px 0 0;font-weight:800;border-top:1px solid var(--line)">'+(conferido?"Total":"Total registrado (a conferir)")+'</td>' +
      '<td style="padding:11px 0 0;text-align:right;font-weight:800;font-size:17px;' +
        'color:var(--copperhi);border-top:1px solid var(--line)">' + esc(valorOrcTexto(orc.total)) + '</td></tr>' +
    '</table>' +
    (prazo!==null&&prazo>0&&somaDias(hojeISO(),prazo)?'<div class="alert blu" style="margin-top:10px"><b>Prazo informado: '+esc(prazo)+' dia'+(prazo===1?"":"s")+'</b> após aprovação.</div>':'') +
    (operacional==="vencido"?'<div class="alert red" style="margin-top:10px"><b>Este orçamento venceu</b> em '+esc(formatoDataRelatorio(ate))+'. Confira uma proposta atualizada.</div>':
      operacional==="aguardando"?'<div class="esc">Responda até <b>'+esc(formatoDataRelatorio(ate))+'</b>.'+(diasAte(ate)<=3?' Falta pouco.':'')+'</div>':
      estado==="validade_a_conferir"?'<div class="alert yel">Validade do orçamento não confirmada. Resposta indisponível até conferência.</div>':
      estado==="historico"&&ate?'<div class="esc">Validade registrada na proposta: '+esc(formatoDataRelatorio(ate))+'. Não é um pedido de resposta atual.</div>':'') +
    (estado==="respondido"?'<div class="alert '+(d.valor==="aprovado"?"grn":"red")+'" style="margin-top:12px"><b>'+(d.valor==="aprovado"?"Aprovado":"Não aprovado")+'</b> por '+esc(d.por)+' em '+esc(quando(d.quando))+(d.motivo?'<br>'+esc(d.motivo):'')+'</div>':
      estado==="decisao_a_conferir"?'<div class="alert yel">Registro de decisão não reconhecido. Não foi inferida aprovação ou recusa.</div>':
      o.status==="orcamento_aprovado"||orcamentoProtegido(o)?'<div class="alert yel">Aprovação consta na situação/histórico; decisão do cliente não registrada. Orçamento preservado.</div>':'') +

    (operacional==="conferir"&&conferido?'<div class="alert yel">Orçamento a conferir: a situação e a validade/decisão não confirmam um pedido atual de resposta.</div>':'') +
    (!conferido ? '<div class="alert yel">Valores precisam de conferência. Registro original preservado; não é confirmação de pagamento ou serviço.</div>' : '') +
    (conferido && !EU.admin && estado==="aguardando"&&!lerEnvioFicha()
      ? botoesDecisao() : '') +
    (EU.admin && operacional==="aguardando"
      ? '<div class="esc">Esperando a resposta do cliente. Se ele responder por telefone, ' +
        'registre por ele em <b>Mover o chamado</b>.</div>' : '');
}

function botoesDecisao(){
  return '<div class="btns">' +
      '<button class="btn pri" onclick="responderOrcamento(\'aprovado\')">Aprovar o serviço</button>' +
      '<button class="btn dg" onclick="responderOrcamento(\'reprovado\')">Não aprovar</button>' +
    '</div>' +
    '<div class="esc">A sua resposta fica registrada com o seu nome e a data.</div>';
}

async function responderOrcamento(valor){
  const tela=editando,o=tela?.dados,conta=chaveCarga(),chave=chaveEnvioFicha();
  if(EU.admin||tela?.respondendoOrcamento||conferindoEnvioFicha||lerEnvioFicha(chave)||!ordemVisivel(o)||!["aprovado","reprovado"].includes(valor)||!orcamentoConferido(o.orcamento)||estadoRespostaOrcamento(o)!=="aguardando")return toast("Confira o orçamento, a validade e a edição anterior antes de responder.","err");
  let motivo="";
  if(valor==="reprovado"){
    const resposta=prompt("Se quiser, diga por que não aprovou (ajuda o Giba a rever):");
    if(resposta===null)return;motivo=resposta;
  }else if(!confirm("Aprovar o serviço no valor de "+reais(o.orcamento.total)+"?"))return;
  const agora=new Date().toISOString(),novo=valor==="aprovado"?"orcamento_aprovado":"orcamento_reprovado";
  const decisao={valor,motivo:motivo.trim(),quando:agora,por:EU.nome||EU.email,porUid:EU.uid};
  const registro={status:novo,quando:agora,quem:EU.nome||EU.email,nota:motivo.trim()};
  const vigente=()=>editando===tela&&chaveCarga()===conta;
  tela.respondendoOrcamento=true;
  const controles=[...$("tela").querySelectorAll("button")].map(el=>({el,disabled:el.disabled}));controles.forEach(x=>x.el.disabled=true);
  try{
    const mudanca=await gravarOrcamentoComRecibo(o,vigente,atual=>{
      if(EU.admin||!orcamentoConferido(atual.orcamento)||estadoRespostaOrcamento(atual)!=="aguardando")
        throw erroOrc("O orçamento mudou. Atualize e confira antes de responder.");
    },atual=>({status:novo,decisaoCliente:decisao,historico:historicoOrc(atual,registro),
      naoLidoAdmin:true,naoLidoCliente:false,atualizadoEm:firebase.firestore.FieldValue.serverTimestamp()}),"orcamento-cliente");
    if(!vigente())return;
    aplicarMudancaOrc(o,mudanca);verOrdem();
    toast(valor==="aprovado"?"Aprovado e confirmado no servidor.":"Resposta confirmada no servidor.","ok");
  }catch(e){
    if(vigente()){
      toast((lerEnvioFicha(chave)?"Resposta sem confirmação. Confira o recibo antes de tentar novamente. ":"Não deu para registrar: ")+(e.message||e),"err");
      controles.forEach(x=>x.el.disabled=x.disabled);
      if($("reciboFicha"))$("reciboFicha").innerHTML=avisoEnvioFicha();
    }
  }finally{tela.respondendoOrcamento=false;}
}

/* ── o editor, só do lado do Giba ─────────────────────────────────── */
function montarOrcamento(){
  const o = editando.dados;
  const orc = o.orcamento;
  if(!EU.admin||lerEnvioFicha()||conferindoEnvioFicha||!ordemVisivel(o)||!orcamentoPodeEditar(o))return toast(orcamentoProtegido(o)?"Orçamento aprovado fica preservado. Abra outra OS para nova proposta.":"Confira a situação da OS antes de montar uma proposta.","err");
  if(orc&&(typeof orc!=="object"||(orc.itens!=null&&!Array.isArray(orc.itens))||(Array.isArray(orc.itens)&&orc.itens.some(i=>!i||typeof i!=="object"||!["peca","servico"].includes(i.tipo)))))
    return toast("Orçamento antigo não estruturado. Confira o registro original; nenhuma linha será substituída.","err");
  editando.orc = {
    itens: orc ? JSON.parse(JSON.stringify(orc.itens || [])) : [],
    validadeDias: orc ? (orc.validadeDias??"") : 15,
    prazoDias: orc ? (orc.prazoDias || "") : ""
  };
  editando.modo = "orcamento";
  verOrdem();
}

function editorOrcamento(){
  const e = editando.orc;
  const soma = calcularOrcamento(e.itens);

  const linha = (i, idx) =>
    '<div class="itemOrc">' +
      '<div class="lin" style="gap:8px">' +
        '<div style="flex:1 1 100%"><input aria-label="Descrição do item '+(idx+1)+'" value="' + esc(i.descricao) + '" placeholder="descrição" ' +
          'oninput="mudarItem(' + idx + ',\'descricao\',this.value)"></div>' +
      '</div>' +
      '<div class="lin" style="gap:8px;margin-top:8px;align-items:flex-end">' +
        '<div style="flex:0 0 66px"><label style="margin:0 0 4px">Qtd</label>' +
          '<input aria-label="Quantidade do item '+(idx+1)+'" inputmode="decimal" value="' + esc(i.qtd) + '" ' +
          'oninput="mudarItem(' + idx + ',\'qtd\',this.value)"></div>' +
        '<div><label style="margin:0 0 4px">Valor unitário</label>' +
          '<input aria-label="Valor unitário do item '+(idx+1)+'" inputmode="decimal" value="' + esc(i.valorUnit==null?"":typeof i.valorUnit==="number"?String(i.valorUnit).replace(".", ","):i.valorUnit) + '" ' +
          'oninput="mudarItem(' + idx + ',\'valorUnit\',this.value)"></div>' +
        '<div style="flex:0 0 auto"><button class="btn dg sm" aria-label="Tirar item '+(idx+1)+'" onclick="tirarItem(' + idx + ')">×</button></div>' +
      '</div>' +
      '<div id="subtotalOrc'+idx+'" class="esc" style="text-align:right">' +
        esc(centavosLinha(i)===null?"Conferir quantidade/valor":reais(centavosLinha(i)/100)) + '</div>' +
    '</div>';

  const grupo = (tipo, titulo) => {
    const itens = e.itens.map((i, idx) => ({i:i, idx:idx})).filter(x => x.i.tipo === tipo);
    return '<h3>' + titulo + '</h3>' +
      (itens.length ? itens.map(x => linha(x.i, x.idx)).join("") :
        '<div class="esc">Nada ainda.</div>') +
      '<div class="btns" style="margin-top:8px">' +
        '<button class="btn sm" onclick="novoItem(\'' + tipo + '\')">+ Acrescentar</button>' +
        (tipo === "peca" && PECAS.length
          ? '<select aria-label="Acrescentar peça do catálogo" style="width:auto;flex:1 1 160px;min-width:0;max-width:100%" onchange="itemDoCatalogo(this)">' +
              '<option value="">— do cadastro de peças —</option>' +
              PECAS.map(p => '<option value="' + esc(p.id) + '">' + esc(p.descricao) +
                ' · ' + esc(precoCatalogoTexto(p.precoVenda,p.precoDefinido)) + '</option>').join("") +
            '</select>' : '') +
      '</div>';
  };

  return '<div style="border-top:1px solid var(--line);margin-top:16px;padding-top:4px">' +
    grupo("peca", "Peças") +
    grupo("servico", "Serviço") +
    '<h3>Totais</h3>' +
    '<table style="width:100%">' +
      '<tr><td class="muted">Peças</td><td id="somaPecasViva" style="text-align:right">' + esc(soma.valido?reais(soma.totalPecas):"—") + '</td></tr>' +
      '<tr><td class="muted">Serviço</td><td id="somaServicoViva" style="text-align:right">' + esc(soma.valido?reais(soma.totalServico):"—") + '</td></tr>' +
      '<tr><td style="font-weight:800;padding-top:8px;border-top:1px solid var(--line)">Total</td>' +
      '<td id="somaViva" style="text-align:right;font-weight:800;font-size:17px;' +
        'color:var(--copperhi);padding-top:8px;border-top:1px solid var(--line)">' +
        esc(soma.valido?reais(soma.total):"Conferir itens") + '</td></tr>' +
    '</table>' +
    '<div class="esc" id="avisoOrc" role="status">'+esc(soma.erros[0]||"")+'</div>' +
    '<div class="lin">' +
      '<div><label for="orc_validade">Validade (dias)</label>' +
        '<input id="orc_validade" inputmode="numeric" value="' + esc(e.validadeDias) + '" ' +
          'oninput="editando.orc.validadeDias=this.value"></div>' +
      '<div><label for="orc_prazo">Fica pronto em (dias)</label>' +
        '<input id="orc_prazo" inputmode="numeric" placeholder="5" value="' + esc(e.prazoDias) + '" ' +
          'oninput="editando.orc.prazoDias=this.value"></div>' +
    '</div>' +
    '<div class="esc">O prazo é o que o cliente mais pergunta depois do preço. ' +
      'Conta a partir da aprovação. Confirme valor zero digitando 0; preço de cadastro não confirmado fica em branco.</div>' +
    '<div class="btns">' +
      '<button class="btn pri" id="btEnviarOrc" onclick="salvarOrcamento(true)">Salvar e enviar ao cliente</button>' +
      '<button class="btn" onclick="salvarOrcamento(false)">Só salvar</button>' +
      '<button class="btn" onclick="editando.modo=null;verOrdem()">Cancelar</button>' +
    '</div>' +
    '<div class="esc">Enviar coloca o chamado em <b>orçamento enviado</b> e abre os botões de ' +
      'aprovar do lado do cliente. Só salvar deixa guardado para acertar depois.</div>' +
  '</div>';
}

function novoItem(tipo){
  editando.orc.itens.push({tipo:tipo, pecaId:null, descricao:"", qtd:1, valorUnit:""});
  verOrdem();
}
function itemDoCatalogo(sel){
  const p = PECAS.find(x => x.id === sel.value);
  sel.value = "";
  if(!p) return;
  editando.orc.itens.push({tipo:"peca", pecaId:p.id, descricao:p.descricao,
                           qtd:1, valorUnit:(typeof p.precoVenda==="number" && (p.precoVenda>0||p.precoDefinido===true) && decimalCadastro(p.precoVenda,2)!==null)?p.precoVenda:""});
  verOrdem();
}
function mudarItem(idx, campo, valor){
  const i = editando.orc.itens[idx];
  if(!i) return;
  i[campo] = valor;
  /* Só o total é redesenhado: refazer a tela inteira tiraria o cursor do
     campo no meio da digitação. */
  const alvo = $("somaViva");
  const soma=calcularOrcamento(editando.orc.itens),cent=centavosLinha(i);
  if(alvo) alvo.textContent=soma.valido?reais(soma.total):"Conferir itens";
  if($("somaPecasViva")) $("somaPecasViva").textContent=soma.valido?reais(soma.totalPecas):"—";
  if($("somaServicoViva")) $("somaServicoViva").textContent=soma.valido?reais(soma.totalServico):"—";
  if($("avisoOrc")) $("avisoOrc").textContent=soma.erros[0]||"";
  if($("subtotalOrc"+idx)) $("subtotalOrc"+idx).textContent=cent===null?"Conferir quantidade/valor":reais(cent/100);
}
function tirarItem(idx){
  editando.orc.itens.splice(idx, 1);
  verOrdem();
}

async function salvarOrcamento(enviar){
  const tela=editando,e=tela?.orc,o=tela?.dados,conta=chaveCarga(),chave=chaveEnvioFicha();
  if(!EU.admin||!e||e.gravando||conferindoEnvioFicha||lerEnvioFicha(chave)||!ordemVisivel(o)||!orcamentoPodeEditar(o))return toast("Confira a situação da OS e a edição anterior antes de gravar o orçamento.","err");
  if(!enviar&&o.orcamento?.enviadoEm)return toast("Este orçamento já foi enviado. Para revisar, envie a proposta atualizada; não altere em silêncio.","err");
  const soma=calcularOrcamento(e.itens);
  if(!soma.valido)return toast(soma.erros[0],"err");
  const validade=inteiroPrazo(e.validadeDias),prazo=inteiroPrazo(e.prazoDias,0);
  if(validade===null||validade<=0||prazo===null||!somaDias(hojeISO(),validade)||!somaDias(hojeISO(),prazo))return toast("Informe validade positiva e prazo em dias inteiros, com datas representáveis.","err");
  const orc={itens:soma.itens,totalPecas:soma.totalPecas,totalServico:soma.totalServico,total:soma.total,
    validadeDias:validade,prazoDias:prazo,enviadoEm:enviar?new Date().toISOString():null};
  const registro={status:"orcamento_enviado",quando:orc.enviadoEm,quem:EU.nome||"Giba",nota:"Orçamento de "+reais(orc.total)+"."};
  e.gravando=true;
  const controles=[...$("tela").querySelectorAll("input,textarea,select,button")].map(el=>({el,disabled:el.disabled}));controles.forEach(x=>x.el.disabled=true);
  const vigente=()=>editando===tela&&chaveCarga()===conta;
  try{
    const mudanca=await gravarOrcamentoComRecibo(o,vigente,atual=>{
      if(!EU.admin||!orcamentoPodeEditar(atual)||!enviar&&atual.orcamento?.enviadoEm)throw erroOrc("O orçamento ou situação mudou. Atualize e confira antes de gravar.");
    },atual=>({orcamento:orc,atualizadoEm:firebase.firestore.FieldValue.serverTimestamp(),
      ...(enviar?{status:"orcamento_enviado",decisaoCliente:null,historico:historicoOrc(atual,registro),naoLidoCliente:true}:{})}),"orcamento-admin");
    if(!vigente())return;
    aplicarMudancaOrc(o,mudanca);editando.modo=null;verOrdem();desenharSino();
    toast(enviar?"Orçamento confirmado no servidor. Avise no WhatsApp.":"Orçamento guardado e confirmado.","ok");
  }catch(err){
    if(vigente()){
      toast((lerEnvioFicha(chave)?"Orçamento sem confirmação. Confira o recibo antes de repetir. ":"Não deu para salvar: ")+(err.message||err),"err");
      controles.forEach(x=>x.el.disabled=x.disabled);
      if($("reciboFicha"))$("reciboFicha").innerHTML=avisoEnvioFicha();
    }
  }finally{e.gravando=false;}
}
