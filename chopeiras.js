/* ═══════════════════════════════════════════════════════════════════
   CHOPEIRAS

   Equipamentos: cadastro e ficha técnica dos componentes

   Script clássico, não módulo: o aplicativo tem 147 handlers escritos
   no próprio HTML (onclick="salvarCliente()"), e módulo tem escopo
   próprio — todos parariam de funcionar de uma vez. A ordem de
   carregamento está no index.html.
   ═══════════════════════════════════════════════════════════════════ */

/* ═══════════════════ CHOPEIRAS ═══════════════════ */
const TIPOS = ["Direta", "Banco de gelo", "Portátil", "Outra"];
const APLICACOES = ["LBP", "MBP", "HBP", "não sei"];

function telaChopeiras(){
  if(editando && editando.tipo === "chopeira") return formChopeira();
  if(editando && editando.tipo === "verChopeira") return verChopeira();
  if(editando && editando.tipo === "componentes") return formComponentes();
  if(editando && editando.tipo === "importarChopeiras") return formImportarEquipamentos();

  if(!EU.admin && !EU.clienteId){
    $("tela").innerHTML = '<div class="alert yel"><b>Seu acesso ainda não está ligado a uma empresa.</b> ' +
      'Fale com o Giba para ligar o seu e-mail ao cadastro da sua empresa.</div>';
    return;
  }

  const dados=fichasFiltradas();
  $("tela").innerHTML =
    (EU.admin?'<div id="reciboFicha">'+avisoEnvioFicha()+'</div>':'') +
    (EU.admin ? '<div class="btns" style="margin:0 0 12px">' +
      '<button class="btn pri" onclick="novaChopeira()">+ Nova chopeira</button>' +
      '<button class="btn" onclick="importarEquipamentos()">Importar lista</button>' +
      '<button class="btn" onclick="atualizar()">Atualizar</button></div>' : '') +
    '<label for="buscaChopeiras">Buscar equipamento</label>' +
    '<div class="busca"><input id="buscaChopeiras" type="search" placeholder="Etiqueta, marca, local, componente ou série" value="'+esc(window.__buscaCho||"")+
      '" oninput="filtrarChopeiras(this.value)"></div>' +
    (EU.admin ? '<label for="filtroFichas">Conferência de cadastro</label><select id="filtroFichas" onchange="filtrarFichas(this.value)">'+
      FILTROS_FICHAS.map(([v,rot])=>'<option value="'+v+'"'+(v===(window.__filtroFichas||"todas")?' selected':'')+'>'+rot+'</option>').join("")+'</select>'+
      '<div class="esc">Pendências de informação, não defeitos. O compressor pode ter dados na ficha de componentes; confira o resumo sem inferir modelo ou gás.</div>'+
      '<div class="card checklistFichas"><h2>Checklist de inventário</h2><div class="esc">Baixe localmente todas as fichas dos filtros atuais, inclusive outras páginas. Não altera cadastros nem confirma inspeção. Etiquetas continuam sendo identificadores (não anonimização). Importe códigos como texto.</div>'+
      '<label class="checkOpcao"><input type="checkbox" id="checkClientesFicha"> Incluir nome do cliente e referência interna da ficha</label>'+
      '<label class="checkOpcao"><input type="checkbox" id="checkSeriesFicha"> Incluir séries dos componentes atuais, em coluna separada</label>'+
      '<div id="resumoChecklistFichas" class="esc" role="status">'+dados.lista.length+' ficha(s) nos filtros atuais.</div><button class="btn" onclick="baixarChecklistFichas()">Baixar checklist CSV</button>'+
      '<div class="esc">Sem contatos, endereços, imagens ou valores. Colunas para preencher durante a conferência ficam em branco.</div></div>':'') +
    '<div id="listaChopeiras">' + corpoChopeiras(dados) + '</div>';
}

/* Componentes atuais da própria máquina. Não buscar por série de
   outro equipamento nem converter o resultado em vínculo automático. */
function componentesBusca(c){
  return (Array.isArray(c.componentes) ? c.componentes : []).filter(Boolean);
}

function camposBuscaChopeira(c){
  return [c.codigo,c.marca,c.modelo,c.local,c.compressorMarca,c.compressorModelo,
    ...componentesBusca(c).flatMap(x=>[x.tipo,x.marca,x.modelo,x.serie])];
}

function seriesBuscaChopeira(c,consulta){
  const termos=termosBusca(consulta);
  if(!termos.length) return "";
  return componentesBusca(c)
    .filter(x=>x.serie && termos.some(t=>normalBusca(x.serie).includes(t)))
    .map(x=>'<div class="dt">Série do componente '+esc(x.tipo||"não identificado")+': '+esc(x.serie)+'</div>').join("");
}

const FILTROS_FICHAS=[
  ["todas","Todas as fichas"],["ativas","Em uso"],["desativadas","Desativadas (histórico preservado)"],["pendentes","Com informações por conferir"],["identidade","Vínculo ou etiqueta a conferir"],
  ["provisoria","Provisórias"],["identificacao","Etiqueta, marca ou modelo"],
  ["compressor","Modelo no resumo do compressor"],["gas","Gás no resumo do compressor"],
  ["componentes","Sem componente identificado"],["foto","Sem referência de foto"],
  ["desconhecido","Informação marcada como desconhecida"]
];

function filtrarFichas(v){
  window.__filtroFichas=v;
  const dados=fichasFiltradas();trocarLista("listaChopeiras",corpoChopeiras(dados));
  limparOpcoesChecklistFichas();pintarResumoChecklistFichas(dados.lista.length);
}

function indiceEtiquetasPorEmpresa(lista){
  const m=new Map();
  for(const c of lista){
    const k=chaveEtiquetaFicha(c);if(k)m.set(k,(m.get(k)||0)+1);
  }
  return m;
}
function chaveEtiquetaFicha(c){
  const etiqueta=String(c.codigo??"").normalize("NFC").trim().toLowerCase();
  return c.clienteId&&estadoInformacao(c.codigo)==="informado"?JSON.stringify([c.clienteId,etiqueta]):"";
}
function problemasIdentidadeEquipamento(c,indice){
  const problemas=[],k=chaveEtiquetaFicha(c),estado=estadoInformacao(c.codigo);
  if(!c.clienteId)problemas.push("Empresa não informada");
  else if(!CLIENTES.some(x=>x.id===c.clienteId))problemas.push("Empresa não encontrada no cadastro carregado");
  if(estado==="ausente")problemas.push("Etiqueta ausente");
  else if(estado==="desconhecido")problemas.push("Etiqueta a confirmar");
  else if(k&&(indice.get(k)||0)>1)problemas.push("Etiqueta repetida nesta empresa");
  return problemas;
}
function avisoIdentidadeEquipamento(c,indice){
  if(!EU.admin)return "";
  const falta=problemasIdentidadeEquipamento(c,indice).join(" · ");
  return falta?'<div class="esc identificador"><b>'+esc(falta)+'</b> · referência: '+esc(c.id)+'</div>':"";
}
function fichasFiltradas(){
  const busca=window.__buscaCho || "";
  const visiveis=CHOPEIRAS.filter(c=>EU.admin || (EU.clienteId && c.clienteId===EU.clienteId));
  const filtro=EU.admin?(window.__filtroFichas||"todas"):"todas",indice=indiceEtiquetasPorEmpresa(visiveis);
  const lista=visiveis.filter(c=>{
    const p=filtro==="todas"||filtro==="ativas"||filtro==="desativadas"?[]:pendenciasFicha(c);
    const identidade=EU.admin&&["pendentes","identidade"].includes(filtro)?problemasIdentidadeEquipamento(c,indice):[];
    return (filtro==="todas" || (filtro==="ativas"?c.desativada!==true:filtro==="desativadas"?c.desativada===true:filtro==="pendentes"?p.length>0||identidade.length>0:filtro==="identidade"?identidade.length>0:
      p.some(x=>x.chave===filtro || (filtro==="desconhecido" && x.estado===filtro)))) &&
      (!termosBusca(busca).length||combinaBusca(busca,[...camposBuscaChopeira(c),...(EU.admin?[nomeCliente(c.clienteId),c.id]:[])]));
  });
  return {busca,visiveis,filtro,indice,lista};
}
function corpoChopeiras(dados=fichasFiltradas()){
  const {busca,visiveis,filtro,indice,lista}=dados;
  const pagina=paginarLista("chopeiras",[filtro,busca],lista.length);
  return (EU.admin || termosBusca(busca).length ? '<div class="esc" role="status">'+lista.length+' de '+visiveis.length+' equipamentos</div>' : '') +
    controlesPagina("chopeiras",pagina)+(lista.length ? lista.slice(pagina.inicio,pagina.fim).map(c=>cartaoChopeira(c,indice)).join("") :
      '<div class="vazio">'+(visiveis.length ? "Nada encontrado." :
        (EU.admin ? "Nenhuma chopeira cadastrada ainda." : "Nenhuma chopeira cadastrada na sua empresa ainda."))+'</div>')+controlesPagina("chopeiras",pagina,"rodape");
}

function filtrarChopeiras(v){
  window.__buscaCho = v;
  const dados=fichasFiltradas();trocarLista("listaChopeiras", corpoChopeiras(dados));
  limparOpcoesChecklistFichas();pintarResumoChecklistFichas(dados.lista.length);
}

function limparOpcoesChecklistFichas(){
  for(const id of ["checkClientesFicha","checkSeriesFicha"]){const e=$(id);if(e)e.checked=false;}
}
function pintarResumoChecklistFichas(total){
  const e=$("resumoChecklistFichas");if(!e||!EU.admin)return;
  e.textContent=total+" ficha(s) nos filtros atuais.";
}
function baixarChecklistFichas(){
  if(!EU.admin||!acessoLiberadoNaTela()||VISTA!=="chopeiras"||editando)return;
  const {lista,indice}=fichasFiltradas();
  if(!lista.length){limparOpcoesChecklistFichas();return toast("Nenhuma ficha com estes filtros.","err");}
  const clientes=$("checkClientesFicha")?.checked===true,series=$("checkSeriesFicha")?.checked===true;
  const linhas=lista.map(c=>{
    const componentes=componentesBusca(c).filter(x=>estadoInformacao(x.serie)==="informado");
    return {etiqueta:c.codigo,situacao:c.desativada===true?"Desativada":c.provisorio?"Provisória":"Não marcada como desativada",
      identificacao:problemasIdentidadeEquipamento(c,indice).join(" | "),pendencias:pendenciasFicha(c),quantidadeSeries:componentes.length,
      ...(clientes?{cliente:nomeCliente(c.clienteId),referencia:c.id}:{}),
      ...(series?{series:componentes.map(x=>(estadoInformacao(x.tipo)==="informado"?String(x.tipo):"Componente não identificado")+": "+String(x.serie)).join(" | ")}:{})};
  });
  const blob=new Blob([csvChecklistFichas(linhas,{clientes,series})],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="GIBA_Checklist_fichas_"+hojeAgenda()+(clientes?"_clientes":"")+(series?"_series":"")+".csv";
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
  limparOpcoesChecklistFichas();toast("Checklist preparado no aparelho.","ok");
}
function cartaoChopeira(c,indice=indiceEtiquetasPorEmpresa(CHOPEIRAS)){
  return '<div class="reg"><div class="top">' +
    '<div style="display:flex;gap:11px;min-width:0">' +
      (miniaturaLocal(c.thumb) ? '<img class="th" src="'+esc(c.thumb)+'" alt="">' : '') +
      '<div style="min-width:0">' +
        '<div class="dt">Etiqueta cadastrada</div><div class="nm mono">'+esc(c.codigo || "sem número")+'</div>' +
        avisoIdentidadeEquipamento(c,indice) + seriesBuscaChopeira(c,window.__buscaCho || "") +
        '<div class="dt">'+esc([c.marca, c.modelo].filter(Boolean).join(" ") || "sem marca")+'</div>' +
        (EU.admin ? '<div class="dt">'+esc(nomeCliente(c.clienteId))+'</div>' : '') +
        (c.local ? '<div class="dt">'+esc(c.local)+'</div>' : '') +
      '</div>' +
    '</div>' +
    '<button class="btn sm" data-id="'+esc(c.id)+'" onclick="verChopeiraId(this.dataset.id)">Abrir</button>' +
  '</div>' +
  '<div style="margin-top:9px;display:flex;gap:6px;flex-wrap:wrap">' +
    (c.tipo ? '<span class="pill">'+esc(c.tipo)+'</span>' : '') +
    (c.torneiras ? '<span class="pill">'+esc(c.torneiras)+' torneira'+(Number(c.torneiras)===1?"":"s")+'</span>' : '') +
    (c.compressorGas ? '<span class="pill cold">'+esc(c.compressorGas)+'</span>' : '') +
    (c.desativada===true ? '<span class="pill pend">Desativada</span>' : '') +
    (c.provisorio ? '<span class="pill pend">ficha por completar</span>' : '') +
    (EU.admin ? pendenciasFicha(c).filter(p=>p.chave!=="provisoria").map(p=>'<span class="pill">'+esc(p.rot)+'</span>').join("") : '') +
  '</div></div>';
}

function verChopeiraId(id){
  const c = CHOPEIRAS.find(x=>x.id === id);
  if(!c || !(EU.admin || (EU.clienteId && c.clienteId===EU.clienteId))) return;
  editando = {tipo:"verChopeira", id:id, dados:c, foto:null};
  telaChopeiras();
  fotosDa(c).forEach((fid, i) => carregarFoto(fid, i));
}

/* Uma chopeira tinha uma foto só. Passou a ter várias — a máquina, o
   compressor, a plaqueta, a etiqueta de série — porque é isso que se
   quer olhar quando ela volta e ninguém lembra como estava. Os registos
   antigos têm fotoId e não fotos; os dois formatos convivem, e por isso
   quem lê passa sempre por aqui. */
function fotosDa(c){
  // Preserva também um fotoId legado fora do array, sem remover referências.
  return [...new Set([c.fotoId,...(Array.isArray(c.fotos) ? c.fotos : [])].filter(Boolean))];
}

async function carregarFoto(fotoId,i){
  const ficha=editando,conta=chaveCarga();
  const vigente=()=>editando===ficha && ficha && ficha.tipo==="verChopeira" && chaveCarga()===conta;
  function indisponivel(){
    if(!vigente()) return;
    const info=$("fotoIndisponivel"+i);
    if(info) info.hidden=false;
  }
  try{
    const s=await db.collection("fotos").doc(fotoId).get();
    if(!vigente()) return;
    if(!s.exists) return indisponivel();
    const dados=s.data();
    const url=fotoLocal(dados.dataUrl);
    if(!url || (dados.clienteId && dados.clienteId!==ficha.dados.clienteId)) return indisponivel();
    const img=$("fotoGrande"+i);
    if(img){
      img.onerror=()=>{if(vigente()){img.style.display="none";indisponivel();}};
      img.src=url;img.style.display="block";
    }
  }catch(_){indisponivel();}
}

/* ═══════════════════ FICHA TÉCNICA DA CHOPEIRA ═══════════════════
   O que a máquina tem, peça por peça, com número de série.

   São três coisas diferentes, e é de propósito:
     · componentes    — o que ela tem HOJE
     · fichaOriginal  — como ela chegou da primeira vez, congelada
     · trocas         — o que mudou, quando e em que chamado

   Assim, quando a máquina volta, dá para dizer o que era original e o
   que já foi substituído — sem depender da memória de ninguém.        */

const TIPOS_COMPONENTE = [
  "Compressor",
  "Pressostato de baixa (KP1)",
  "Pressostato de alta (cartucho)",
  "Micromotor / ventilador",
  "Válvula solenoide",
  "Relé de partida",
  "Capacitor de partida",
  "Capacitor permanente",
  "Protetor térmico",
  "Bomba de recirculação",
  "Filtro secador",
  "Serpentina / banho",
  "Torneira",
  "Painel / controlador",
  "Gás refrigerante",
  "Outro"
];

const CAMPOS_COMPONENTE = [
  ["tipo",  "Componente"],
  ["marca", "Marca"],
  ["modelo","Modelo"],
  ["serie", "Número de série"],
  ["spec",  "Especificação"],
  ["obs",   "Observação"]
];


/* Só o que a pessoa preencheu conta como componente. */


/* O mesmo tipo pode representar vários componentes; comparar sem inferir troca física. */

function editarComponentes(id){
  const c = CHOPEIRAS.find(x => x.id === id);
  if(!c || !EU.admin) return;
  if((c.componentes!=null && !Array.isArray(c.componentes)) || (c.trocas!=null && !Array.isArray(c.trocas)))
    return toast("A ficha antiga precisa de conferência manual. Nenhum dado será substituído.","err");
  const itens = (c.componentes || []).map(x => Object.assign(componenteVazio(), x));
  if(!itens.length) itens.push(componenteVazio());
  editando = {tipo:"componentes", id:id, dados:JSON.parse(JSON.stringify(c)), itens:itens};
  telaChopeiras();
}

function formComponentes(){
  const c = editando.dados;
  const jaTemFicha = !!c.fichaOriginal;

  $("tela").innerHTML =
    '<div class="card">' +
      '<div class="brand" style="letter-spacing:2px">Ficha técnica</div>' +
      '<h2 class="mono" style="font-size:20px">' + esc(c.codigo || "sem número") + '</h2>' +
      '<div id="reciboFicha">'+avisoEnvioFicha()+'</div>' +
      '<div class="muted">' +
        (jaTemFicha
          ? 'A ficha original fica preservada. Alterações de registro não comprovam troca física.'
          : 'O primeiro registro disponível fica guardado como referência original; não prova configuração de fábrica.') +
      '</div>' +
      '<div id="listaComp"></div>' +
      '<div class="btns">' +
        '<button class="btn" onclick="addComponente()">+ Componente</button>' +
      '</div>' +
      '<h3>Chamado (opcional)</h3>' +
      '<label for="comp_ordem">Ligar a revisão da ficha a um chamado</label>' +
      '<select id="comp_ordem">' +
        '<option value="">— nenhum —</option>' +
        ORDENS.filter(o => o.chopeiraId === c.id && o.clienteId===c.clienteId).map(o =>
          '<option value="' + esc(o.id) + '">' + esc((o.numero || o.id.slice(0,5)) + " · " +
            (status(o.status) || {}).rot) + '</option>').join("") +
      '</select>' +
      '<div class="btns">' +
        '<button class="btn pri" id="btComp" onclick="salvarComponentes()">Salvar ficha</button>' +
        '<button class="btn" data-id="'+esc(c.id)+'" onclick="verChopeiraId(this.dataset.id)">Cancelar</button>' +
      '</div>' +
    '</div>';
  desenharComponentes();
}

function desenharComponentes(){
  $("listaComp").innerHTML = editando.itens.map((x, i) =>
    '<div class="itemOrc">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
        '<b style="font-size:12px;color:var(--copperhi)">' + (i+1) + '</b>' +
        '<button class="btn sm dg" aria-label="Tirar componente '+(i+1)+'" onclick="tirarComponente(' + i + ')">Tirar</button>' +
      '</div>' +
      '<label>Componente</label>' +
      '<select aria-label="Tipo do componente '+(i+1)+'" onchange="mudarComponente(' + i + ',\'tipo\',this.value)">' +
        '<option value="">— escolha —</option>' +
        (x.tipo && !TIPOS_COMPONENTE.includes(x.tipo)?[...TIPOS_COMPONENTE,x.tipo]:TIPOS_COMPONENTE).map(t => '<option value="' + esc(t) + '"' +
          (x.tipo === t ? " selected" : "") + '>' + esc(t) + '</option>').join("") +
      '</select>' +
      '<div class="lin">' +
        '<div><label>Marca</label><input aria-label="Marca do componente '+(i+1)+'" value="' + esc(x.marca) +
          '" oninput="mudarComponente(' + i + ',\'marca\',this.value)"></div>' +
        '<div><label>Modelo</label><input aria-label="Modelo do componente '+(i+1)+'" value="' + esc(x.modelo) +
          '" oninput="mudarComponente(' + i + ',\'modelo\',this.value)"></div>' +
      '</div>' +
      '<div class="lin">' +
        '<div><label>Número de série</label><input aria-label="Número de série do componente '+(i+1)+'" value="' + esc(x.serie) +
          '" oninput="mudarComponente(' + i + ',\'serie\',this.value)"></div>' +
        '<div><label>Especificação</label><input aria-label="Especificação do componente '+(i+1)+'" placeholder="1/3 HP, R290, 220 V…" value="' +
          esc(x.spec) + '" oninput="mudarComponente(' + i + ',\'spec\',this.value)"></div>' +
      '</div>' +
      '<label>Observação</label>' +
      '<input aria-label="Observação do componente '+(i+1)+'" value="' + esc(x.obs) + '" oninput="mudarComponente(' + i + ',\'obs\',this.value)">' +
    '</div>').join("");
}

function addComponente(){
  if(editando.gravando)return;
  editando.itens.push(componenteVazio());
  desenharComponentes();
  window.scrollTo(0, document.body.scrollHeight);
}
function mudarComponente(i, campo, v){
  if(!editando.gravando && editando.itens[i]) editando.itens[i][campo] = v;
}
function tirarComponente(i){
  if(editando.gravando)return;
  editando.itens.splice(i, 1);
  if(!editando.itens.length) editando.itens.push(componenteVazio());
  desenharComponentes();
}

async function salvarComponentes(){
  if(!EU.admin || editando?.tipo!=="componentes" || editando.gravando || conferindoEnvioFicha)return;
  const tela=editando,c=tela.dados,conta=chaveCarga(),chave=chaveEnvioFicha();
  const vigente=()=>editando===tela && chaveCarga()===conta;
  if(lerEnvioFicha(chave))return toast("Confira a edição anterior antes de repetir.","err");
  if(!navigator.onLine && !window.__demoLoja)return toast("Sem internet. Preserve a ficha até a conexão voltar.","err");
  const conhecidos=CAMPOS_COMPONENTE.map(([k])=>k);
  const novos=tela.itens.map(x=>({...x,...Object.fromEntries(conhecidos.map(k=>[k,String(x[k]??"").trim()]))}))
    .filter(x=>componentePreenchido(x)||Object.keys(x).some(k=>!conhecidos.includes(k)));
  if(novos.some(x=>!x.tipo))return toast("Escolha o componente em cada linha preenchida.","err");
  const ordemId=$("comp_ordem")?.value||"";
  if(ordemId && !ORDENS.some(o=>o.id===ordemId && o.chopeiraId===c.id && o.clienteId===c.clienteId))
    return toast("O chamado selecionado não corresponde ao equipamento e empresa.","err");
  const antigos=Array.isArray(c.componentes)?c.componentes:[];
  const quando=new Date().toISOString(),quem=EU.nome||EU.email||"Giba";
  const revisoes=mudancasComponentes(antigos,novos).map(x=>({...x,quando,quem,ordemId}));
  const mudanca={componentes:novos};
  const temOriginal=!!c.fichaOriginal;
  // Se já havia ficha por importação, preserva o registro anterior antes
  // da primeira edição, e não inventa que era a configuração de fábrica.
  if(!temOriginal && (antigos.length || novos.length))
    mudanca.fichaOriginal={quando,quem,itens:antigos.length?antigos:novos};
  if(revisoes.length && (temOriginal || antigos.length || c.trocas?.length))
    mudanca.trocas=(Array.isArray(c.trocas)?c.trocas:[]).concat(revisoes);
  const campos=Object.keys(mudanca).sort();
  const conferencia=["codigo","clienteId","componentes","fichaOriginal","trocas"];
  tela.gravando=true;
  const controles=[...$("tela").querySelectorAll("input,textarea,select,button")];
  controles.forEach(x=>x.disabled=true);
  let recibo=null;
  const erro=msg=>Object.assign(new Error(msg),{code:"invalid-argument"});
  try{
    const ref=db.collection("chopeiras").doc(c.id),base=await provaImportacao(c,conferencia);
    const snap=await ref.get({source:"server"});
    if(!vigente())return;
    if(!snap.exists || (snap.metadata && (snap.metadata.fromCache || snap.metadata.hasPendingWrites)) ||
      await provaImportacao(snap.data(),conferencia)!==base)
      throw erro("A ficha mudou no servidor. Atualize antes de salvar.");
    const atual=snap.data();
    const antes=await provaImportacao(atual,campos),depois=await provaImportacao({...atual,...mudanca},campos);
    if(!vigente())return;
    if(antes===depois){toast("Nenhuma alteração de cadastro.","ok");controles.forEach(x=>x.disabled=false);return;}
    recibo={id:ref.id,campos,antes,depois};
    if(!guardarEnvioFicha(chave,recibo)){recibo=null;throw erro("Não foi possível guardar o recibo. Nenhuma gravação iniciada.");}
    await db.runTransaction(async tx=>{
      const s=await tx.get(ref);
      // Toda leitura ocorre antes da escrita na transação.
      if(ordemId){
        const os=await tx.get(db.collection("ordens").doc(ordemId));
        if(!os.exists || os.data().chopeiraId!==c.id || os.data().clienteId!==c.clienteId)
          throw erro("O chamado mudou de vínculo. Confira novamente.");
      }
      if(!vigente() || !s.exists || await provaImportacao(s.data(),conferencia)!==base)
        throw erro("Ficha técnica ou histórico mudou durante a edição. Confira novamente.");
      if(!vigente())throw erro("Conta ou tela mudou durante o envio.");
      tx.update(ref,mudanca);
    },true);
    retirarEnvioFicha(chave,recibo.id);
    if(!vigente())return;
    await recarregar();
    if(vigente()){verChopeiraId(c.id);toast(mudanca.fichaOriginal?"Referência original guardada.": "Ficha técnica confirmada. Histórico preservado.","ok");}
  }catch(err){
    if(recibo && ["permission-denied","invalid-argument","firestore/permission-denied","firestore/invalid-argument"].includes(err.code))
      retirarEnvioFicha(chave,recibo.id);
    if(vigente()){
      toast((lerEnvioFicha(chave)?"Edição sem confirmação. Confira o recibo antes de repetir. ":"Não deu para salvar: ")+(err.message||err),"err");
      controles.forEach(x=>x.disabled=false);
      if($("reciboFicha"))$("reciboFicha").innerHTML=avisoEnvioFicha();
    }
  }finally{tela.gravando=false;}
}

/* O bloco que aparece na ficha da chopeira. */
function blocoFicha(c){
  const atuais=Array.isArray(c.componentes)?c.componentes:[];
  const orig=Array.isArray(c.fichaOriginal?.itens)?c.fichaOriginal.itens:[];
  const trocas=Array.isArray(c.trocas)?c.trocas:[];

  if(!atuais.length && !orig.length && !trocas.length){
    return '<h3>Ficha técnica</h3>' +
      '<div class="muted">Ainda sem componentes registados. É aqui que entra o que a ' +
        'máquina tem — compressor, pressostato, capacitores, número de série.</div>' +
      (EU.admin ? '<div class="btns"><button class="btn" data-id="'+esc(c.id)+'" onclick="editarComponentes(this.dataset.id)">Registrar componentes</button></div>' : '');
  }

  const comparacao=compararComponentes(orig,atuais);
  const linhas=comparacao.atuais.map(({novo:x,antes:o,estado})=>{
    const rot=!c.fichaOriginal?"sem referência":estado==="igual"?"registro igual":estado==="revisado"?"dados revistos":"novo registro";
    return '<div class="itemOrc"><div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline">'+
      '<b>'+esc(x.tipo)+'</b><span class="pill '+(estado==="revisado"?"pend":estado==="igual"?"ok":"")+'">'+esc(rot)+'</span></div>'+
      '<div style="margin-top:3px">'+esc(resumoComponente(x))+'</div>'+
      (estado==="revisado"?'<div class="esc">Registro anterior: '+esc(resumoRegistroComponente(o))+'</div>':'')+
      (x.obs?'<div class="esc">'+esc(x.obs)+'</div>':'')+'</div>';
  }).join("");
  const sumiram=comparacao.retirados.map(o=>'<div class="itemOrc"><div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline">'+
    '<b>'+esc(o.tipo)+'</b><span class="pill dg">não consta</span></div><div class="esc">Registro anterior: '+esc(resumoRegistroComponente(o))+'</div></div>').join("");

  return '<h3>Ficha técnica</h3>' +
    (c.fichaOriginal ? '<div class="esc">Ficha original de ' +
      esc(dataCurta(dataCivil(c.fichaOriginal.quando))) + '.</div>' : '') +
    '<div class="esc">Comparação de registros; não comprova substituição ou retirada física.</div>' + linhas + sumiram +
    (EU.admin ? '<div class="btns"><button class="btn" data-id="'+esc(c.id)+'" onclick="editarComponentes(this.dataset.id)">Editar ficha</button></div>' : '') +
    (trocas.length ?
      '<h3>Histórico de componentes</h3>' + trocas.slice().reverse().map(t =>
        '<div class="itemOrc">' +
          '<div class="esc">' + esc(dataCurta(dataCivil(t.quando))) + ' · ' + esc(t.quem) + '</div>' +
          '<b>' + esc(t.tipo) + '</b>' +
          (t.natureza?'<div class="esc">'+esc(t.natureza)+'</div>':'') +
          '<div style="font-size:13px">' + esc(t.antes) + ' → <b>' + esc(t.depois) + '</b></div>' +
        '</div>').join("")
      : "");
}

function verChopeira(){
  const c = editando.dados;
  const linha = (r, v) => v ? '<tr><td class="muted" style="padding:6px 10px 6px 0;white-space:nowrap">'+
    esc(r)+'</td><td style="padding:6px 0;font-weight:700">'+esc(v)+'</td></tr>' : '';
  $("tela").innerHTML =
    '<div class="card">' +
      '<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">' +
        '<div><div class="brand" style="letter-spacing:2px">Chopeira</div>' +
        '<h2 class="mono" style="font-size:22px">'+esc(c.codigo||"sem número")+'</h2></div>' +
        (EU.admin ? '<button class="btn sm" data-id="'+esc(c.id)+'" onclick="editarChopeira(this.dataset.id)">Editar</button>' : '') +
      '</div>' +
      (c.desativada===true?'<div class="alert yel">Equipamento desativado. Ficha, fotos e manutenção anterior continuam disponíveis.</div>':'') +
      (fotosDa(c).length
        ? '<div class="galeria">' + fotosDa(c).map((f, i) =>
            '<img id="fotoGrande' + i + '" class="foto" style="display:none" ' +
            'alt="Foto ' + (i+1) + ' de ' + fotosDa(c).length + ' da chopeira">' +
            '<div id="fotoIndisponivel'+i+'" class="esc" hidden>Foto '+(i+1)+' indisponível; referência preservada.</div>').join("") +
          '</div>' +
          (fotosDa(c).length > 1
            ? '<div class="esc">' + fotosDa(c).length + ' fotos deste equipamento.</div>' : '')
        : (miniaturaLocal(c.thumb) ? '<img class="foto" src="'+esc(c.thumb)+'" alt="Foto da chopeira">' : '')) +
      '<h3>Equipamento</h3><table style="width:100%">' +
        linha("Marca", c.marca) + linha("Modelo", c.modelo) + linha("Tipo", c.tipo) +
        linha("Torneiras", c.torneiras) + linha("Local", c.local) +
        (EU.admin ? linha("Cliente", nomeCliente(c.clienteId)) : "") +
      '</table>' +
      ((c.compressorMarca || c.compressorModelo || c.compressorGas || c.compressorHp) ?
        '<h3>Compressor</h3><table style="width:100%">' +
          linha("Marca", c.compressorMarca) + linha("Modelo", c.compressorModelo) +
          linha("Potência", c.compressorHp) + linha("Gás", c.compressorGas) +
          linha("Aplicação", c.compressorAplicacao) +
        '</table>' : '') +
      blocoFicha(c) +
      (c.observacoes ? '<h3>Observações</h3><div class="muted" style="white-space:pre-wrap">'+
        esc(c.observacoes)+'</div>' : '') +
      '<div class="btns">' +
        (ordensDaChopeira(c.id).length
          ? '<button class="btn pri" data-id="'+esc(c.id)+'" onclick="baixarRelatorio(this.dataset.id)">Relatório de manutenção (baixar)</button>'+
            '<button class="btn" data-id="'+esc(c.id)+'" onclick="baixarRelatorio(this.dataset.id,\'compartilhar\')">Compartilhar relatório</button>' : '') +
        '<button class="btn" onclick="irPara(\'chopeiras\')">Voltar</button>' +
      '</div>' +
    '</div>';
}

/* Recibo de uma ficha: somente id, campos e hashes, não a foto nem
   dados técnicos. A resposta incerta não autoriza gravar outra vez. */
function chaveEnvioFicha(){return "chopeiras.envioFicha."+encodeURIComponent(chaveCarga());}
function lerEnvioFicha(chave=chaveEnvioFicha()){
  try{
    const raw=sessionStorage.getItem(chave);if(!raw)return null;
    const r=JSON.parse(raw);
    if(!r || typeof r.id!=="string" || !Array.isArray(r.campos) || (typeof r.depois!=="string" && !(r.colecao==="pecas" && r.depois===null)) || (r.colecao && !["chopeiras","ordens","pecas","clientes"].includes(r.colecao)))throw new Error("recibo inválido");
    return r;
  }catch(_){return {inacessivel:true};}
}
function guardarEnvioFicha(chave,r){
  try{sessionStorage.setItem(chave,JSON.stringify(r));return true;}catch(_){return false;}
}
function retirarEnvioFicha(chave,id){
  if(lerEnvioFicha(chave)?.id===id){try{sessionStorage.removeItem(chave);}catch(_){}}
}
function reciboDecisaoVisivel(r){
  return !!(!EU.admin&&EU.clienteId&&r&&!r.inacessivel&&r.colecao==="ordens"&&r.origem==="orcamento-cliente"&&r.clienteId===EU.clienteId&&
    JSON.stringify(r.campos)===JSON.stringify(CAMPOS_RECIBO_ORC)&&ordensDaConta().some(o=>o.id===r.id&&o.clienteId===EU.clienteId));
}
function avisoEnvioFicha(){
  const r=lerEnvioFicha();
  if(!r)return "";
  if(!EU.admin&&!reciboDecisaoVisivel(r))return '<div class="alert yel">Há um recibo de resposta indisponível nesta conta. Atualize os chamados e confira antes de repetir.</div>';
  if(r.inacessivel)return '<div class="alert red">Recibo de ficha indisponível. Confira o cadastro antes de tentar de novo.</div>';
  return '<div class="alert yel">Há uma edição ou resposta por confirmar nesta aba. Não repita antes de conferir.</div>'+

    '<button class="btn" onclick="conferirEnvioFicha()">Conferir edição anterior</button>';
}
let conferindoEnvioFicha=false;
async function conferirEnvioFicha(){
  const conta=chaveCarga(),tela=editando,vista=VISTA,chave=chaveEnvioFicha(),r=lerEnvioFicha(chave);
  if(!r||r.inacessivel||(!EU.admin&&!reciboDecisaoVisivel(r))||conferindoEnvioFicha||tela?.gravando||tela?.servico?.gravando||tela?.laudo?.gravando||tela?.movendo||tela?.orc?.gravando||tela?.respondendoOrcamento)return;
  conferindoEnvioFicha=true;
  const vigente=()=>chaveCarga()===conta && editando===tela && VISTA===vista;
  const painel=$("reciboFicha");
  if(painel)painel.textContent="Aguardando fila e conferindo ficha no servidor…";
  try{
    if(!navigator.onLine && !window.__demoLoja)throw new Error("Sem internet.");
    await db.aguardarGravacoes();
    if(!vigente())return;
    const s=await db.collection(r.colecao||"chopeiras").doc(r.id).get({source:"server"});
    if(!vigente())return;
    if(s.metadata && (s.metadata.fromCache || s.metadata.hasPendingWrites))throw new Error("Ficha não confirmada no servidor.");
    if(!EU.admin&&(!reciboDecisaoVisivel(r)||!s.exists||!ordemVisivel(s.data())||s.data().clienteId!==r.clienteId))throw new Error("Registro indisponível neste vínculo.");
    const prova=await provaImportacao(s.exists?s.data():null,r.campos);
    if(!vigente())return;
    if(prova===r.depois){
      retirarEnvioFicha(chave,r.id);await recarregar();
      if(vigente()){
        if(["orcamento-admin","orcamento-cliente"].includes(r.origem)&&tela?.tipo==="verOrdem"&&tela.id===r.id){limparRascunhoTela();await abrirOrdem(r.id);}
        else irPara(vista);
        toast("Edição anterior confirmada. Não precisa repetir.","ok");
      }
    }else if(prova===r.antes){
      if(confirm("A fila foi conferida e não consta a edição esperada. Liberar nova tentativa?")){
        retirarEnvioFicha(chave,r.id);toast("Nova tentativa liberada. Confira os dados.","ok");
      }
    }else throw new Error("A ficha mudou depois da tentativa. Confira manualmente; não será repetida automaticamente.");
  }catch(err){if(vigente())toast("Não foi possível conferir: "+(err.message||err),"err");}
  finally{conferindoEnvioFicha=false;if(vigente() && $("reciboFicha"))$("reciboFicha").innerHTML=avisoEnvioFicha();}
}
function novaChopeira(){
  editando = {tipo:"chopeira", id:null, novaFoto:null, dados:{
    codigo:"", clienteId: CLIENTES.length === 1 ? CLIENTES[0].id : "", local:"",
    marca:"", modelo:"", torneiras:"", tipo:"",
    compressorMarca:"", compressorModelo:"", compressorHp:"", compressorGas:"", compressorAplicacao:"",
    observacoes:"", fotoId:null, thumb:null
  }};
  telaChopeiras();
}
function editarChopeira(id){
  const c = CHOPEIRAS.find(x=>x.id === id);
  if(!c || !EU.admin) return;
  editando = {tipo:"chopeira", id:id, novaFoto:null, dados:JSON.parse(JSON.stringify(c))};
  telaChopeiras();
}

function formChopeira(){
  const ficha=editando,conta=chaveCarga();
  const d = ficha.dados;
  const previa=fotoLocal(ficha.novaFoto)||miniaturaLocal(d.thumb);
  const opcoes = (lista, sel) => (sel && !lista.includes(sel)?[...lista,sel]:lista).map(o =>
    '<option value="'+esc(o)+'"'+(o === sel ? " selected":"")+'>'+esc(o)+'</option>').join("");
  $("tela").innerHTML =
    '<div class="card">' +
      '<h2>'+(editando.id ? "Editar chopeira" : "Nova chopeira")+'</h2>' +
      '<div id="reciboFicha">'+avisoEnvioFicha()+'</div>' +
      '<div class="muted">O número é a etiqueta do equipamento — é por ele que se busca na hora do chamado.</div>' +

      '<h3>Identificação</h3>' +
      '<label for="c_codigo">Número / código</label><input id="c_codigo" value="'+esc(d.codigo)+'">' +
      '<label for="c_cliente">Empresa dona</label>' +
      '<select id="c_cliente"'+(ficha.id?' disabled':'')+'><option value="">— escolha —</option>' +
        CLIENTES.map(c=>'<option value="'+esc(c.id)+'"'+(c.id===d.clienteId?" selected":"")+'>'+
          esc(c.nomeFantasia || c.razaoSocial)+'</option>').join("") +
      '</select>' +
      (ficha.id?'<div class="esc">Vínculo preservado: transferência de empresa exige conferência separada de fotos e histórico.</div>':'') +
      '<label for="c_local">Local de instalação</label>' +
      '<input id="c_local" placeholder="salão, depósito, balcão da frente" value="'+esc(d.local)+'">' +

      '<h3>A chopeira</h3>' +
      '<div class="lin">' +
        '<div><label for="c_marca">Marca da chopeira</label><input id="c_marca" value="'+esc(d.marca)+'"></div>' +
        '<div><label for="c_modelo">Modelo da chopeira</label><input id="c_modelo" value="'+esc(d.modelo)+'"></div>' +
      '</div>' +
      '<div class="lin">' +
        '<div><label for="c_tipo">Tipo</label><select id="c_tipo"><option value="">—</option>'+opcoes(TIPOS, d.tipo)+'</select></div>' +
        '<div><label for="c_torneiras">Torneiras</label><input id="c_torneiras" inputmode="numeric" value="'+esc(d.torneiras)+'"></div>' +
      '</div>' +

      '<h3>Compressor</h3>' +
      '<div class="lin">' +
        '<div><label for="c_cmarca">Marca do compressor</label><input id="c_cmarca" value="'+esc(d.compressorMarca)+'"></div>' +
        '<div><label for="c_cmodelo">Modelo do compressor</label><input id="c_cmodelo" value="'+esc(d.compressorModelo)+'"></div>' +
      '</div>' +
      '<div class="lin">' +
        '<div><label for="c_chp">Potência</label><input id="c_chp" placeholder="1/3 HP" value="'+esc(d.compressorHp)+'"></div>' +
        '<div><label for="c_cgas">Gás</label><input id="c_cgas" placeholder="R134a" value="'+esc(d.compressorGas)+'"></div>' +
        '<div><label for="c_capl">Aplicação</label><select id="c_capl"><option value="">—</option>'+
          opcoes(APLICACOES, d.compressorAplicacao)+'</select></div>' +
      '</div>' +
      '<div class="esc">Só o que estiver na plaqueta. O que não souber, deixe em branco — ' +
        'chute em ficha técnica atrapalha na hora do conserto.</div>' +

      '<h3>Adicionar foto</h3>' +
      '<input aria-label="Adicionar foto da chopeira" type="file" accept="image/*" capture="environment" onchange="pegarFoto(this)">' +
      '<img id="previa" class="foto" style="display:'+(previa?"block":"none")+'" ' +
        (previa?'src="'+esc(previa)+'" ':'')+'alt="">' +
      '<div class="esc">A nova foto é reduzida no aparelho antes de subir. As fotos anteriores e a capa já cadastrada permanecem preservadas.</div>' +

      '<h3>Observações</h3>' +
      '<textarea id="c_obs" aria-label="Observações da chopeira">'+esc(d.observacoes||"")+'</textarea>' +

      '<div class="btns">' +
        '<button class="btn pri" id="btSalvarCho" onclick="salvarChopeira()">Salvar</button>' +
        '<button class="btn" onclick="irPara(\'chopeiras\')">Cancelar</button>' +
        (editando.id ? '<button class="btn '+(d.desativada===true?'':'dg')+'" onclick="alterarUsoChopeira()">'+(d.desativada===true?'Reativar equipamento':'Desativar equipamento')+'</button>' : '') +
      '</div>' +
    '</div>';

  /* a miniatura esticada fica borrada: busca a foto inteira para a prévia */
  const primeira=fotosDa(d)[0];
  if(primeira && !ficha.novaFoto){
    db.collection("fotos").doc(primeira).get().then(s=>{
      const p=$("previa");
      if(s.exists && p && editando===ficha && chaveCarga()===conta && !ficha.novaFoto && !ficha.fotoProcessando){
        const dados=s.data();
        const url=fotoLocal(dados.dataUrl);
        if(url && (!dados.clienteId || dados.clienteId===d.clienteId)){
          p.src=url;p.style.display="block";
        }
      }
    }).catch(()=>{});
  }
}

async function pegarFoto(input){
  const f=input.files && input.files[0];
  if(!f || !editando || editando.tipo!=="chopeira" || editando.gravando || lerEnvioFicha()) return;
  const ficha=editando,conta=chaveCarga();
  const rev=ficha.fotoSelecao=(ficha.fotoSelecao||0)+1;
  const vigente=()=>editando===ficha && ficha.fotoSelecao===rev && chaveCarga()===conta;
  ficha.fotoProcessando=true;ficha.novaFoto=null;ficha.novaThumb=null;
  try{
    toast("Preparando a foto…");
    const grande=await reduzirImagem(f,1280,0.72);
    const thumb=await reduzirImagem(f,200,0.6);
    if(!vigente()) return;
    ficha.novaFoto=grande;ficha.novaThumb=thumb;
    const p=$("previa");
    if(p){p.src=grande;p.style.display="block";}
    toast("Foto pronta para adicionar.", "ok");
  }catch(_){
    if(vigente()){
      const p=$("previa");
      if(p){const url=miniaturaLocal(ficha.dados.thumb);if(url)p.src=url;else p.removeAttribute("src");p.style.display=url?"block":"none";}
      toast("Não deu para usar essa imagem.", "err");
    }
  }finally{if(vigente()) ficha.fotoProcessando=false;}
}

async function salvarChopeira(){
  if(!EU.admin || !editando || editando.tipo!=="chopeira")return;
  const ficha=editando,conta=chaveCarga(),chave=chaveEnvioFicha(),banco=db;
  const vigente=()=>editando===ficha && chaveCarga()===conta;
  if(ficha.gravando || conferindoEnvioFicha)return;
  if(lerEnvioFicha(chave))return toast("Confira a edição anterior antes de repetir.","err");
  if(!navigator.onLine && !window.__demoLoja)return toast("Sem internet. Preserve o formulário até a conexão voltar.","err");
  if(ficha.fotoProcessando)return toast("Espere a foto ficar pronta.","err");
  const d={
    codigo:$("c_codigo").value.trim(),clienteId:$("c_cliente").value,local:$("c_local").value.trim(),
    marca:$("c_marca").value.trim(),modelo:$("c_modelo").value.trim(),tipo:$("c_tipo").value,torneiras:$("c_torneiras").value.trim(),
    compressorMarca:$("c_cmarca").value.trim(),compressorModelo:$("c_cmodelo").value.trim(),
    compressorHp:$("c_chp").value.trim(),compressorGas:$("c_cgas").value.trim(),compressorAplicacao:$("c_capl").value,
    observacoes:$("c_obs").value.trim(),provisorio:false
  };
  if(!d.codigo)return toast("Falta o número da chopeira.","err");
  if(!d.clienteId)return toast("Escolha de qual empresa é.","err");
  if(ficha.id && d.clienteId!==ficha.dados.clienteId)return toast("O vínculo com a empresa deve ser preservado nesta edição.","err");
  if(ficha.novaFoto && (problemaFotoImportada(ficha.novaFoto,MAX_FOTO_IMPORTACAO) ||
      problemaFotoImportada(ficha.novaThumb,MAX_THUMB_IMPORTACAO)))
    return toast("A nova foto não atende ao limite ou formato de cadastro. Selecione outra.","err");
  const repetida=CHOPEIRAS.find(c=>chaveEtiqueta(c.codigo)===chaveEtiqueta(d.codigo)&&c.id!==ficha.id);
  if(repetida)return toast("Já existe uma chopeira com este número.","err");
  ficha.gravando=true;
  const controles=[...$("tela").querySelectorAll("input,textarea,select,button")].map(el=>({el,disabled:el.disabled}));
  controles.forEach(x=>x.el.disabled=true);
  let recibo=null;
  const erro=msg=>Object.assign(new Error(msg),{code:"invalid-argument"});
  try{
    const snap=await banco.collection("chopeiras").get({source:"server"});
    if(!vigente())return;
    if(snap.metadata && (snap.metadata.fromCache || snap.metadata.hasPendingWrites))
      throw erro("Não foi possível confirmar o cadastro no servidor.");
    const lista=snap.docs.map(x=>({...x.data(),id:x.id}));
    if(lista.some(c=>c.id!==ficha.id && chaveEtiqueta(c.codigo)===chaveEtiqueta(d.codigo)))
      throw erro("Já existe outra chopeira com esta etiqueta no servidor.");
    if((!ficha.id || chaveEtiqueta(ficha.dados.codigo)!==chaveEtiqueta(d.codigo)) &&
      lista.some(c=>Array.isArray(c.componentes)&&c.componentes.some(x=>x?.serie && chaveEtiqueta(x.serie)===chaveEtiqueta(d.codigo))))
      throw erro("O número coincide com série de componente. Confira a etiqueta da máquina.");
    const atual=ficha.id?lista.find(c=>c.id===ficha.id):null;
    const camposEditaveis=Object.keys(d).sort();
    if(ficha.id && (!atual || atual.clienteId!==ficha.dados.clienteId ||
      await provaImportacao(atual,camposEditaveis)!==await provaImportacao(ficha.dados,camposEditaveis)))
      throw erro("A ficha mudou desde que foi aberta. Atualize e confira antes de salvar.");
    if(!vigente())return;
    const ref=banco.collection("chopeiras").doc(ficha.id||await idEquipamentoNovo(d.clienteId,d.codigo));
    let fotoRef=null,fotoDados=null;
    if(ficha.novaFoto){
      fotoRef=banco.collection("fotos").doc();
      fotoDados={dataUrl:ficha.novaFoto,clienteId:d.clienteId,de:"chopeira",criadoEm:firebase.firestore.FieldValue.serverTimestamp()};
      const antigas=fotosDa(atual||{});
      d.fotos=[...new Set([...antigas,fotoRef.id])];
      d.fotoId=atual?.fotoId||antigas[0]||fotoRef.id;
      d.thumb=atual?.thumb||(!antigas.length?ficha.novaThumb:null)||null;
    }else if(!atual){d.fotoId=null;d.thumb=null;}
    const campos=Object.keys(d).sort();
    const antes=await provaImportacao(atual,campos),depois=await provaImportacao({...atual,...d},campos);
    if(!vigente())return;
    const paraConferir=[...new Set([...campos,"fotoId","fotos","thumb"])];
    const provaAtual=await provaImportacao(atual,paraConferir);
    if(!vigente())return;
    recibo={id:ref.id,campos,antes,depois};
    if(!guardarEnvioFicha(chave,recibo)){recibo=null;throw erro("Não foi possível guardar o recibo. Nenhuma gravação iniciada.");}
    if(atual){
      await banco.runTransaction(async tx=>{
        const s=await tx.get(ref);
        if(!vigente() || !s.exists || await provaImportacao(s.data(),paraConferir)!==provaAtual)
          throw erro("A ficha ou galeria mudou durante o envio. Confira novamente.");
        if(!vigente())throw erro("A conta ou ficha mudou durante o envio.");
        if(fotoRef)tx.set(fotoRef,fotoDados);
        tx.update(ref,d);
      },true);
    }else{
      await banco.runTransaction(async tx=>{
        const s=await tx.get(ref);
        if(!vigente()||s.exists)throw erro("Identificador de novo equipamento já ocupado. Confira a etiqueta antes de repetir.");
        if(fotoRef)tx.set(fotoRef,fotoDados);
        tx.set(ref,{...d,criadoEm:firebase.firestore.FieldValue.serverTimestamp()});
      },true);
    }
    retirarEnvioFicha(chave,recibo.id);
    if(!vigente())return;
    await recarregar();
    if(vigente()){irPara("chopeiras");toast("Chopeira salva e confirmada.","ok");}
  }catch(err){
    if(recibo && ["permission-denied","invalid-argument","firestore/permission-denied","firestore/invalid-argument"].includes(err.code))
      retirarEnvioFicha(chave,recibo.id);
    if(vigente()){
      toast((lerEnvioFicha(chave)?"Edição sem confirmação. Confira o recibo antes de repetir. ":"Não deu para salvar: ")+(err.message||err)+" Fotos anteriores preservadas.","err");
      controles.forEach(x=>x.el.disabled=x.disabled);
      if($("reciboFicha"))$("reciboFicha").innerHTML=avisoEnvioFicha();
    }
  }finally{ficha.gravando=false;}
}

/* Não apagar equipamento pelo app. O histórico pode ter referências
   legadas, fotos e OS novas concorrentes. O cadastro permanece íntegro,
   e apenas o estado de uso é alterado sob confirmação explícita. */
async function alterarUsoChopeira(){
  if(!EU.admin||editando?.tipo!=="chopeira"||!editando.id||editando.gravando||conferindoEnvioFicha)return;
  const ficha=editando,conta=chaveCarga(),chave=chaveEnvioFicha(),banco=db;
  const vigente=()=>EU.admin&&editando===ficha&&chaveCarga()===conta;
  if(lerEnvioFicha(chave))return toast("Confira a edição anterior antes de qualquer alteração.","err");
  if(!navigator.onLine&&!window.__demoLoja)return toast("Sem internet. Preserve o cadastro até a conexão voltar.","err");
  const desativar=ficha.dados.desativada!==true;
  if(!confirm(desativar?"Desativar este equipamento para novos chamados? O cadastro, fotos e histórico serão preservados. Para voltar a atender, reative-o.":"Reativar este equipamento para novos chamados?"))return;
  ficha.gravando=true;
  const controles=[...$("tela").querySelectorAll("input,textarea,select,button")].map(el=>({el,disabled:el.disabled}));
  controles.forEach(x=>x.el.disabled=true);
  let recibo=null;
  const erro=msg=>Object.assign(new Error(msg),{code:"invalid-argument"});
  try{
    const ref=banco.collection("chopeiras").doc(ficha.id);
    const s=await ref.get({source:"server"});
    if(!vigente())return;
    if(!s.exists||s.metadata&&(s.metadata.fromCache||s.metadata.hasPendingWrites))throw erro("Equipamento não confirmado no servidor.");
    const atual=s.data(),campos=["desativada","historicoUso"],conferencia=["codigo","clienteId",...campos];
    const base=await provaImportacao(atual,conferencia);
    if(base!==await provaImportacao(ficha.dados,conferencia))throw erro("O vínculo ou estado mudou. Atualize a ficha.");
    if(atual.historicoUso!=null&&!Array.isArray(atual.historicoUso))throw erro("Histórico de uso antigo precisa de conferência. Nenhum dado será alterado.");
    if(desativar){
      // Admin lê todas as ordens; vínculo por ID é prioritário e etiqueta
      // legada na mesma empresa também é considerada, sem inferir troca.
      const q=await banco.collection("ordens").get({source:"server"});
      if(!vigente())return;
      if(q.metadata&&(q.metadata.fromCache||q.metadata.hasPendingWrites))throw erro("Não foi possível conferir os chamados no servidor.");
      const possui=q.docs.some(d=>{
        const o=d.data();
        return !["entregue","cancelado"].includes(o.status) &&
          (o.chopeiraId===ficha.id || (o.clienteId===atual.clienteId&&chaveEtiqueta(o.chopeiraCodigo)===chaveEtiqueta(atual.codigo)&&chaveEtiqueta(atual.codigo)));
      });
      if(possui)throw erro("Há chamado em aberto ou não conferido para esta máquina. Encerre o atendimento antes de desativar.");
    }
    const mudanca={desativada:desativar,historicoUso:[...(atual.historicoUso||[]),{desativada:desativar,quando:new Date().toISOString(),quem:EU.uid}]};
    const antes=await provaImportacao(atual,campos),depois=await provaImportacao({...atual,...mudanca},campos);
    if(!vigente())return;
    recibo={colecao:"chopeiras",id:ref.id,campos,antes,depois};
    if(!guardarEnvioFicha(chave,recibo)){recibo=null;throw erro("Não foi possível guardar o recibo. Nenhuma alteração iniciada.");}
    await banco.runTransaction(async tx=>{
      const snap=await tx.get(ref);
      if(!vigente()||!snap.exists||await provaImportacao(snap.data(),conferencia)!==base)throw erro("Estado do equipamento mudou durante o envio. Confira.");
      if(!vigente())throw erro("A conta ou cadastro mudou durante o envio.");
      tx.update(ref,mudanca);
    },true);
    retirarEnvioFicha(chave,recibo.id);
    if(!vigente())return;
    await recarregar();
    if(vigente()){irPara("chopeiras");toast(desativar?"Equipamento desativado. Histórico e fotos preservados.":"Equipamento reativado.","ok");}
  }catch(err){
    if(recibo&&["permission-denied","invalid-argument","firestore/permission-denied","firestore/invalid-argument"].includes(err.code))retirarEnvioFicha(chave,recibo.id);
    if(vigente()){toast((lerEnvioFicha(chave)?"Alteração sem confirmação. Confira o recibo. ":"Não deu: ")+(err.message||err),"err");if($("reciboFicha"))$("reciboFicha").innerHTML=avisoEnvioFicha();}
  }finally{ficha.gravando=false;if(vigente())controles.forEach(x=>x.el.disabled=x.disabled);}
}
function apagarChopeira(){return toast("Exclusão física indisponível para preservar registros. Use Desativar equipamento.","err");}
