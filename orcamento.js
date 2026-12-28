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
/* ── Trazer peças do Giba Compressores ────────────────────────────
   O catálogo vem de um arquivo ao lado do aplicativo, gerado a partir
   do app de compressores. Traz só o que ainda não existe, e sempre com
   preço zerado: o valor é seu, não do catálogo. */
async function importarPecasCompressores(){
  if(lerEnvioFicha()?.colecao==="pecas" || lerEnvioFicha()?.inacessivel) return toast("Confira a edição anterior do catálogo antes de importar.","err");
  const bt = $("btImportar");
  if(bt) bt.disabled = true;
  try{
    const r = await fetch("./pecas-compressores.json");
    if(!r.ok) throw new Error("não achei o catálogo");
    const dados = await r.json();
    const vindas = (dados && dados.pecas) || [];
    if(!vindas.length) throw new Error("catálogo vazio");

    const jaTem = p => PECAS.some(x =>
      (p.codigo && x.codigo && x.codigo.toLowerCase() === p.codigo.toLowerCase()) ||
      (x.descricao || "").toLowerCase() === (p.descricao || "").toLowerCase());

    const novas = vindas.filter(p => !jaTem(p));
    if(!novas.length){
      if(bt) bt.disabled = false;
      return toast("Todas as " + vindas.length + " peças já estão na sua lista.", "ok");
    }
    if(!confirm("Trazer " + novas.length + " peça" + (novas.length===1?"":"s") +
        " do Giba Compressores?\n\nOs preços vêm zerados para você preencher." +
        (novas.length < vindas.length
          ? "\n\n(" + (vindas.length - novas.length) + " já estavam na lista e ficam como estão.)"
          : ""))){
      if(bt) bt.disabled = false;
      return;
    }

    for(const p of novas){
      await db.collection("pecas").add(Object.assign({}, p,
        {criadoEm: firebase.firestore.FieldValue.serverTimestamp()}));
    }
    await recarregar();
    telaPecas();
    toast(novas.length + " peças trazidas. Agora ponha os preços.", "ok");
  }catch(e){
    toast("Não deu para trazer: " + (e.message || e), "err");
    if(bt) bt.disabled = false;
  }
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
    '<div class="btns" style="margin:0 0 12px">' +
      '<button class="btn pri" onclick="novaPeca()">+ Nova peça</button>' +
      '<button class="btn" id="btImportar" onclick="importarPecasCompressores()">Trazer do Compressores</button>' +
      '<button class="btn" onclick="atualizar()">Atualizar</button>' +
    '</div>' +
    '<div class="busca"><input placeholder="Código, descrição, ou o modelo da máquina" value="' +
      esc(window.__buscaPec||"") + '" oninput="filtrarPecas(this.value)"></div>' +
    '<div id="listaPecas">' + listaPecas() + '</div>';
}

function precoCatalogoTexto(v){
  if(typeof v!=="number" || decimalCadastro(v,2)===null) return "Preço não confirmado";
  return v===0?"R$ 0,00 · conferir":reais(v);
}
function cartaoPeca(p){
  return '<div class="reg"><div class="top"><div style="min-width:0">' +
    '<div class="nm">' + esc(p.descricao) + '</div>' +
    (p.codigo ? '<div class="dt mono">' + esc(p.codigo) + '</div>' : '') +
    (p.aplicacao ? '<div class="dt">' + esc(p.aplicacao) + '</div>' : '') +
    '</div>' +
    '<div style="text-align:right"><div class="nm" style="color:var(--copperhi);white-space:nowrap">' +
      esc(precoCatalogoTexto(p.precoVenda)) + '</div>' +
      '<div class="dt">' + esc(p.unidade || "un") + '</div>' +
      '<button class="btn sm" style="margin-top:6px" onclick="editarPeca(\'' + p.id + '\')">Abrir</button>' +
    '</div></div></div>';
}

function novaPeca(){
  editando = {tipo:"peca", id:null, dados:{codigo:"", descricao:"", unidade:"un",
    precoVenda:"", aplicacao:"", observacoes:""}};
  telaPecas();
}
function editarPeca(id){
  const p = PECAS.find(x => x.id === id);
  if(!p) return;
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

      '<label>Descrição</label>' +
      '<input id="p_desc" list="sugestoesPeca" value="' + esc(d.descricao) + '">' +
      '<datalist id="sugestoesPeca">' +
        PECAS_SUGERIDAS.map(s => '<option value="' + esc(s) + '"></option>').join("") +
      '</datalist>' +
      '<div class="esc">A lista sugere as peças de chopeira do seu app de compressores. ' +
        'Pode escrever qualquer outra.</div>' +

      '<div class="lin">' +
        '<div><label>Código</label><input id="p_cod" value="' + esc(d.codigo) + '"></div>' +
        '<div style="flex:0 0 100px"><label>Unidade</label><input id="p_un" list="unidadesPeca" value="' +
          esc(d.unidade || "un") + '"><datalist id="unidadesPeca"><option value="un"><option value="m"><option value="kg"><option value="l"><option value="par"><option value="kit"></datalist></div>' +
      '</div>' +
      '<label>Preço de venda</label>' +
      '<input id="p_preco" inputmode="decimal" value="' +
        esc(d.precoVenda==null?"":String(d.precoVenda).replace(".", ",")) + '" placeholder="0,00">' +
      '<label>Serve em</label>' +
      '<input id="p_aplic" placeholder="Embraco 1/5 HP, chopeira Beertec" value="' + esc(d.aplicacao) + '">' +
      '<label>Observações</label><textarea id="p_obs">' + esc(d.observacoes || "") + '</textarea>' +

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
    unidade:$("p_un").value.trim(),precoVenda:decimalCadastro($("p_preco").value,2),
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
  if(lerDiarioImportacao()?.pendenteHash)return toast("Confira a importação pendente antes de editar o catálogo.","err");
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
function assinaturaOrc(o){
  const canon=v=>v && typeof v==="object"?Array.isArray(v)?v.map(canon):
    Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v;
  return JSON.stringify(canon([o.status,o.orcamento||null,o.decisaoCliente||null]));
}
async function atualizarOrcamentoConferido(ref,verificar,mudanca){
  const validar=snap=>{
    if(!snap.exists || (snap.metadata && (snap.metadata.fromCache || snap.metadata.hasPendingWrites)))
      throw new Error("Não foi possível confirmar o orçamento no servidor.");
    verificar(snap.data());
  };
  if(typeof db.runTransaction==="function")
    return db.runTransaction(async tx=>{validar(await tx.get(ref));tx.update(ref,mudanca);});
  if(window.__demoLoja){validar(await ref.get());return ref.update(mudanca);}
  throw new Error("Conexão não permite confirmar o orçamento de forma segura.");
}
/* O que os dois lados veem, depois de o orçamento estar na mesa. */
function blocoOrcamento(o){
  const orc = o.orcamento;
  if(!orc || !(orc.itens || []).length) return "";

  const linhas = tipo => (orc.itens || []).filter(i => i.tipo === tipo).map(i =>
    '<tr><td style="padding:7px 8px 7px 0">' + esc(i.descricao) +
      '<div class="dt">' + esc(i.qtd) + ' × ' + esc(valorOrcTexto(i.valorUnit)) + '</div></td>' +
    '<td style="padding:7px 0;text-align:right;white-space:nowrap;font-weight:700">' +
      esc((centavosLinha(i)===null?"Não informado":reais(centavosLinha(i)/100))) + '</td></tr>').join("");

  const pecas = linhas("peca"), servicos = linhas("servico");
  const d = o.decisaoCliente;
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
      '<tr><td style="padding:11px 0 0;font-weight:800;border-top:1px solid var(--line)">Total</td>' +
      '<td style="padding:11px 0 0;text-align:right;font-weight:800;font-size:17px;' +
        'color:var(--copperhi);border-top:1px solid var(--line)">' + esc(valorOrcTexto(orc.total)) + '</td></tr>' +
    '</table>' +
    (orc.prazoDias ? '<div class="alert blu" style="margin-top:10px">' +
      '<b>Fica pronto em ' + esc(orc.prazoDias) + ' dia' +
      (Number(orc.prazoDias) === 1 ? "" : "s") + '</b> depois da aprovação.</div>' : '') +

    (validoAte(o)
      ? (orcamentoVencido(o)
          ? '<div class="alert red" style="margin-top:10px"><b>Este orçamento venceu</b> em ' +
            esc(dataCurta(validoAte(o))) + '. Os preços podem ter mudado — ' +
            (EU.admin ? 'monte um novo para o cliente poder responder.'
                      : 'peça um novo ao Giba.') + '</div>'
          : '<div class="esc">Responda até <b>' + esc(dataCurta(validoAte(o))) + '</b>.' +
            (diasAte(validoAte(o)) <= 3 ? ' Falta pouco.' : '') + '</div>')
      : '') +

    (d ? '<div class="alert ' + (d.valor === "aprovado" ? "grn" : "red") + '" style="margin-top:12px">' +
      '<b>' + (d.valor === "aprovado" ? "Aprovado" : "Não aprovado") + '</b> por ' + esc(d.por) +
      ' em ' + esc(quando(d.quando)) + (d.motivo ? '<br>' + esc(d.motivo) : '') + '</div>' : '') +

    (!conferido ? '<div class="alert yel">Valores precisam de conferência. Registro original preservado.</div>' : '') +
    (conferido && !d && !EU.admin && o.status === "orcamento_enviado" && !orcamentoVencido(o)
      ? botoesDecisao() : '') +
    (!d && EU.admin && o.status === "orcamento_enviado"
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
  const o = editando.dados;
  if(!orcamentoConferido(o.orcamento) || o.decisaoCliente || o.status!=="orcamento_enviado" || orcamentoVencido(o)) return toast("Confira o orçamento antes de responder.","err");
  let motivo = "";
  if(valor === "reprovado"){
    motivo = prompt("Se quiser, diga por que não aprovou (ajuda o Giba a rever):") || "";
  } else if(!confirm("Aprovar o serviço no valor de " + reais(o.orcamento.total) + "?")){
    return;
  }
  const agora = new Date().toISOString();
  const novo = valor === "aprovado" ? "orcamento_aprovado" : "orcamento_reprovado";
  const decisao = {valor:valor, motivo:motivo.trim(), quando:agora,
                   por: EU.nome || EU.email, porUid: EU.uid};
  const registro = {status:novo, quando:agora, quem: EU.nome || EU.email, nota:motivo.trim()};
  try{
    const assinatura=assinaturaOrc(o),tela=editando,conta=chaveCarga();
    await atualizarOrcamentoConferido(db.collection("ordens").doc(o.id),atual=>{
      if(editando!==tela || chaveCarga()!==conta || assinaturaOrc(atual)!==assinatura || !orcamentoConferido(atual.orcamento) || orcamentoVencido(atual))
        throw new Error("O orçamento mudou. Atualize e confira antes de responder.");
    },{
      status: novo,
      decisaoCliente: decisao,
      historico: firebase.firestore.FieldValue.arrayUnion(registro),
      naoLidoAdmin: true,
      naoLidoCliente: false,
      atualizadoEm: firebase.firestore.FieldValue.serverTimestamp()
    });
    if(editando!==tela || chaveCarga()!==conta) return;
    o.status = novo; o.decisaoCliente = decisao;
    o.historico = (o.historico || []).concat([registro]);
    o.naoLidoAdmin = true;
    verOrdem();
    toast(valor === "aprovado" ? "Aprovado. O Giba já foi avisado." : "Resposta registrada.", "ok");
  }catch(e){
    toast("Não deu para registrar: " + (e.message || e), "err");
  }
}

/* ── o editor, só do lado do Giba ─────────────────────────────────── */
function montarOrcamento(){
  const o = editando.dados;
  const orc = o.orcamento;
  if(!EU.admin || orcamentoProtegido(o)) return toast("Orçamento aprovado fica preservado. Abra outra OS para nova proposta.","err");
  editando.orc = {
    itens: orc ? JSON.parse(JSON.stringify(orc.itens || [])) : [],
    validadeDias: orc ? (orc.validadeDias || 15) : 15,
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
        '<div style="flex:1 1 100%"><input value="' + esc(i.descricao) + '" placeholder="descrição" ' +
          'oninput="mudarItem(' + idx + ',\'descricao\',this.value)"></div>' +
      '</div>' +
      '<div class="lin" style="gap:8px;margin-top:8px;align-items:flex-end">' +
        '<div style="flex:0 0 66px"><label style="margin:0 0 4px">Qtd</label>' +
          '<input inputmode="decimal" value="' + esc(i.qtd) + '" ' +
          'oninput="mudarItem(' + idx + ',\'qtd\',this.value)"></div>' +
        '<div><label style="margin:0 0 4px">Valor unitário</label>' +
          '<input inputmode="decimal" value="' + esc(i.valorUnit==null?"":typeof i.valorUnit==="number"?String(i.valorUnit).replace(".", ","):i.valorUnit) + '" ' +
          'oninput="mudarItem(' + idx + ',\'valorUnit\',this.value)"></div>' +
        '<div style="flex:0 0 auto"><button class="btn dg sm" onclick="tirarItem(' + idx + ')">×</button></div>' +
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
          ? '<select style="width:auto;flex:1 1 160px" onchange="itemDoCatalogo(this)">' +
              '<option value="">— do cadastro de peças —</option>' +
              PECAS.map(p => '<option value="' + p.id + '">' + esc(p.descricao) +
                ' · ' + esc(precoCatalogoTexto(p.precoVenda)) + '</option>').join("") +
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
      '<div><label>Validade (dias)</label>' +
        '<input id="orc_validade" inputmode="numeric" value="' + esc(e.validadeDias) + '" ' +
          'oninput="editando.orc.validadeDias=this.value"></div>' +
      '<div><label>Fica pronto em (dias)</label>' +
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
                           qtd:1, valorUnit:(typeof p.precoVenda==="number" && p.precoVenda>0 && decimalCadastro(p.precoVenda,2)!==null)?p.precoVenda:""});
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
  const tela=editando,e=tela.orc,o=tela.dados,conta=chaveCarga();
  if(!EU.admin || !e || e.gravando || orcamentoProtegido(o)) return;
  if(!enviar && o.orcamento?.enviadoEm)
    return toast("Este orçamento já foi enviado. Para revisar, envie a proposta atualizada; não altere em silêncio.","err");
  const soma=calcularOrcamento(e.itens);
  if(!soma.valido) return toast(soma.erros[0],"err");
  const dias=(v,vazio)=>String(v??"").trim()===""?vazio:
    (/^\d+$/.test(String(v).trim()) && Number.isSafeInteger(Number(v))?Number(v):null);
  const validade=dias(e.validadeDias,null),prazo=dias(e.prazoDias,0);
  if(validade===null || validade<=0 || prazo===null) return toast("Informe validade positiva e prazo em dias inteiros.","err");
  const orc={itens:soma.itens,totalPecas:soma.totalPecas,totalServico:soma.totalServico,total:soma.total,
    validadeDias:validade,prazoDias:prazo,enviadoEm:enviar?new Date().toISOString():null};
  e.gravando=true;
  const controles=[...$("tela").querySelectorAll("input,textarea,select,button")];
  controles.forEach(x=>x.disabled=true);
  const vigente=()=>editando===tela && chaveCarga()===conta;
  try{
    const ref=db.collection("ordens").doc(o.id),assinatura=assinaturaOrc(o);
    const mudanca={orcamento:orc,atualizadoEm:firebase.firestore.FieldValue.serverTimestamp()};
    const registro={status:"orcamento_enviado",quando:orc.enviadoEm,quem:EU.nome||"Giba",nota:"Orçamento de "+reais(orc.total)+"."};
    if(enviar){
      mudanca.status="orcamento_enviado";mudanca.decisaoCliente=null;
      mudanca.historico=firebase.firestore.FieldValue.arrayUnion(registro);mudanca.naoLidoCliente=true;
    }
    await atualizarOrcamentoConferido(ref,atual=>{
      if(!vigente() || orcamentoProtegido(atual) || assinaturaOrc(atual)!==assinatura)
        throw new Error("O orçamento ou situação mudou. Atualize e confira antes de gravar.");
    },mudanca);
    if(!vigente()) return;
    if(enviar){o.status="orcamento_enviado";o.decisaoCliente=null;o.naoLidoCliente=true;
      o.historico=(o.historico||[]).concat([registro]);}
    o.orcamento=orc;editando.modo=null;verOrdem();desenharSino();
    toast(enviar?"Orçamento enviado. Avise no WhatsApp.":"Orçamento guardado.","ok");
  }catch(err){
    if(vigente()){toast("Não deu para salvar: "+(err.message||err),"err");controles.forEach(x=>x.disabled=false);}
  }finally{e.gravando=false;}
}
