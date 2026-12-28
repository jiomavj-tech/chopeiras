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

  $("tela").innerHTML =
    (EU.admin ? '<div class="btns" style="margin:0 0 12px">' +
      '<button class="btn pri" onclick="novaChopeira()">+ Nova chopeira</button>' +
      '<button class="btn" onclick="importarEquipamentos()">Importar lista</button>' +
      '<button class="btn" onclick="atualizar()">Atualizar</button></div>' : '') +
    '<label for="buscaChopeiras">Buscar equipamento</label>' +
    '<div class="busca"><input id="buscaChopeiras" type="search" placeholder="Etiqueta, marca, local, componente ou série" value="'+esc(window.__buscaCho||"")+
      '" oninput="filtrarChopeiras(this.value)"></div>' +
    (EU.admin ? '<label for="filtroFichas">Conferência de cadastro</label><select id="filtroFichas" onchange="filtrarFichas(this.value)">'+
      FILTROS_FICHAS.map(([v,rot])=>'<option value="'+v+'"'+(v===(window.__filtroFichas||"todas")?' selected':'')+'>'+rot+'</option>').join("")+'</select>'+
      '<div class="esc">Pendências de informação, não defeitos. O compressor pode ter dados na ficha de componentes; confira o resumo sem inferir modelo ou gás.</div>':'') +
    '<div id="listaChopeiras">' + corpoChopeiras() + '</div>';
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
  ["todas","Todas as fichas"],["pendentes","Com informações por conferir"],
  ["provisoria","Provisórias"],["identificacao","Etiqueta, marca ou modelo"],
  ["compressor","Modelo no resumo do compressor"],["gas","Gás no resumo do compressor"],
  ["componentes","Sem componente identificado"],["foto","Sem referência de foto"],
  ["desconhecido","Informação marcada como desconhecida"]
];

function filtrarFichas(v){
  window.__filtroFichas=v;
  trocarLista("listaChopeiras",corpoChopeiras());
}

function corpoChopeiras(){
  const busca=window.__buscaCho || "";
  const visiveis=CHOPEIRAS.filter(c=>EU.admin || (EU.clienteId && c.clienteId===EU.clienteId));
  const filtro=EU.admin?(window.__filtroFichas||"todas"):"todas";
  const lista=visiveis.filter(c=>{
    const p=pendenciasFicha(c);
    return (filtro==="todas" || (filtro==="pendentes"?p.length>0:
      p.some(x=>x.chave===filtro || (filtro==="desconhecido" && x.estado===filtro)))) &&
      combinaBusca(busca,[...camposBuscaChopeira(c),EU.admin ? nomeCliente(c.clienteId) : ""]);
  });
  return (EU.admin || termosBusca(busca).length ? '<div class="esc" role="status">'+lista.length+' de '+visiveis.length+' equipamentos</div>' : '') +
    (lista.length ? lista.map(cartaoChopeira).join("") :
      '<div class="vazio">'+(visiveis.length ? "Nada encontrado." :
        (EU.admin ? "Nenhuma chopeira cadastrada ainda." : "Nenhuma chopeira cadastrada na sua empresa ainda."))+'</div>');
}

function filtrarChopeiras(v){
  window.__buscaCho = v;
  trocarLista("listaChopeiras", corpoChopeiras());
}

function cartaoChopeira(c){
  return '<div class="reg"><div class="top">' +
    '<div style="display:flex;gap:11px;min-width:0">' +
      (c.thumb ? '<img class="th" src="'+esc(c.thumb)+'" alt="">' : '') +
      '<div style="min-width:0">' +
        '<div class="dt">Etiqueta cadastrada</div><div class="nm mono">'+esc(c.codigo || "sem número")+'</div>' +
        seriesBuscaChopeira(c,window.__buscaCho || "") +
        '<div class="dt">'+esc([c.marca, c.modelo].filter(Boolean).join(" ") || "sem marca")+'</div>' +
        (EU.admin ? '<div class="dt">'+esc(nomeCliente(c.clienteId))+'</div>' : '') +
        (c.local ? '<div class="dt">'+esc(c.local)+'</div>' : '') +
      '</div>' +
    '</div>' +
    '<button class="btn sm" onclick="verChopeiraId(\''+c.id+'\')">Abrir</button>' +
  '</div>' +
  '<div style="margin-top:9px;display:flex;gap:6px;flex-wrap:wrap">' +
    (c.tipo ? '<span class="pill">'+esc(c.tipo)+'</span>' : '') +
    (c.torneiras ? '<span class="pill">'+esc(c.torneiras)+' torneira'+(Number(c.torneiras)===1?"":"s")+'</span>' : '') +
    (c.compressorGas ? '<span class="pill cold">'+esc(c.compressorGas)+'</span>' : '') +
    (c.provisorio ? '<span class="pill pend">ficha por completar</span>' : '') +
    (EU.admin ? pendenciasFicha(c).filter(p=>p.chave!=="provisoria").map(p=>'<span class="pill">'+esc(p.rot)+'</span>').join("") : '') +
  '</div></div>';
}

function verChopeiraId(id){
  const c = CHOPEIRAS.find(x=>x.id === id);
  if(!c) return;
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
    if(dados.clienteId && dados.clienteId!==ficha.dados.clienteId) return indisponivel();
    const img=$("fotoGrande"+i);
    if(img){
      img.onerror=()=>{if(vigente()){img.style.display="none";indisponivel();}};
      img.src=dados.dataUrl;img.style.display="block";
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


/* Duas fichas são a mesma peça se o tipo bate. */

function editarComponentes(id){
  const c = CHOPEIRAS.find(x => x.id === id);
  if(!c) return;
  const itens = (c.componentes || []).map(x => Object.assign(componenteVazio(), x));
  if(!itens.length) itens.push(componenteVazio());
  editando = {tipo:"componentes", id:id, dados:JSON.parse(JSON.stringify(c)), itens:itens};
  telaChopeiras();
}

function formComponentes(){
  const c = editando.dados;
  const jaTemFicha = !!(c.fichaOriginal && (c.fichaOriginal.itens || []).length);

  $("tela").innerHTML =
    '<div class="card">' +
      '<div class="brand" style="letter-spacing:2px">Ficha técnica</div>' +
      '<h2 class="mono" style="font-size:20px">' + esc(c.codigo || "sem número") + '</h2>' +
      '<div class="muted">' +
        (jaTemFicha
          ? 'A ficha original já está congelada. O que você mudar aqui entra como ' +
            '<b>troca</b>, com data — a original continua guardada para comparação.'
          : 'Esta é a primeira ficha desta máquina. Ao salvar, ela fica guardada como ' +
            '<b>ficha original</b>: é o retrato de como a chopeira chegou.') +
      '</div>' +
      '<div id="listaComp"></div>' +
      '<div class="btns">' +
        '<button class="btn" onclick="addComponente()">+ Componente</button>' +
      '</div>' +
      '<h3>Chamado (opcional)</h3>' +
      '<label>Ligar estas trocas a um chamado</label>' +
      '<select id="comp_ordem">' +
        '<option value="">— nenhum —</option>' +
        ORDENS.filter(o => o.chopeiraId === c.id).map(o =>
          '<option value="' + esc(o.id) + '">' + esc((o.numero || o.id.slice(0,5)) + " · " +
            (status(o.status) || {}).rot) + '</option>').join("") +
      '</select>' +
      '<div class="btns">' +
        '<button class="btn pri" id="btComp" onclick="salvarComponentes()">Salvar ficha</button>' +
        '<button class="btn" onclick="verChopeiraId(\'' + esc(c.id) + '\')">Cancelar</button>' +
      '</div>' +
    '</div>';
  desenharComponentes();
}

function desenharComponentes(){
  $("listaComp").innerHTML = editando.itens.map((x, i) =>
    '<div class="itemOrc">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
        '<b style="font-size:12px;color:var(--copperhi)">' + (i+1) + '</b>' +
        '<button class="btn sm dg" onclick="tirarComponente(' + i + ')">Tirar</button>' +
      '</div>' +
      '<label>Componente</label>' +
      '<select onchange="mudarComponente(' + i + ',\'tipo\',this.value)">' +
        '<option value="">— escolha —</option>' +
        TIPOS_COMPONENTE.map(t => '<option value="' + esc(t) + '"' +
          (x.tipo === t ? " selected" : "") + '>' + esc(t) + '</option>').join("") +
      '</select>' +
      '<div class="lin">' +
        '<div><label>Marca</label><input value="' + esc(x.marca) +
          '" oninput="mudarComponente(' + i + ',\'marca\',this.value)"></div>' +
        '<div><label>Modelo</label><input value="' + esc(x.modelo) +
          '" oninput="mudarComponente(' + i + ',\'modelo\',this.value)"></div>' +
      '</div>' +
      '<div class="lin">' +
        '<div><label>Número de série</label><input value="' + esc(x.serie) +
          '" oninput="mudarComponente(' + i + ',\'serie\',this.value)"></div>' +
        '<div><label>Especificação</label><input placeholder="1/3 HP, R290, 220 V…" value="' +
          esc(x.spec) + '" oninput="mudarComponente(' + i + ',\'spec\',this.value)"></div>' +
      '</div>' +
      '<label>Observação</label>' +
      '<input value="' + esc(x.obs) + '" oninput="mudarComponente(' + i + ',\'obs\',this.value)">' +
    '</div>').join("");
}

function addComponente(){
  editando.itens.push(componenteVazio());
  desenharComponentes();
  window.scrollTo(0, document.body.scrollHeight);
}
function mudarComponente(i, campo, v){
  if(editando.itens[i]) editando.itens[i][campo] = v;
}
function tirarComponente(i){
  editando.itens.splice(i, 1);
  if(!editando.itens.length) editando.itens.push(componenteVazio());
  desenharComponentes();
}

async function salvarComponentes(){
  const c = editando.dados;
  const novos = editando.itens.filter(componentePreenchido)
    .map(x => ({tipo:(x.tipo||"").trim(), marca:(x.marca||"").trim(),
                modelo:(x.modelo||"").trim(), serie:(x.serie||"").trim(),
                spec:(x.spec||"").trim(), obs:(x.obs||"").trim()}));

  const semTipo = novos.find(x => !x.tipo);
  if(semTipo) return toast("Escolha o componente em cada linha preenchida.", "err");

  const antigos = c.componentes || [];
  const ordemId = ($("comp_ordem") || {}).value || "";
  const agora = new Date().toISOString();

  /* O que mudou de uma ficha para a outra vira troca registada. */
  const trocas = [];
  novos.forEach(n => {
    const a = acharPorTipo(antigos, n.tipo);
    const de = a ? resumoComponente(a) : "";
    const para = resumoComponente(n);
    if(de !== para){
      trocas.push({quando:agora, quem:EU.nome || EU.email || "Giba", ordemId:ordemId,
                   tipo:n.tipo, antes:de || "(não constava)", depois:para});
    }
  });
  antigos.forEach(a => {
    if(!acharPorTipo(novos, a.tipo)){
      trocas.push({quando:agora, quem:EU.nome || EU.email || "Giba", ordemId:ordemId,
                   tipo:a.tipo, antes:resumoComponente(a), depois:"(retirado)"});
    }
  });

  const mudanca = {componentes: novos};

  /* A ficha original congela na primeira vez, e só nela. */
  if(!(c.fichaOriginal && (c.fichaOriginal.itens || []).length) && novos.length){
    mudanca.fichaOriginal = {quando:agora, quem:EU.nome || EU.email || "Giba", itens:novos};
  } else if(trocas.length){
    mudanca.trocas = (c.trocas || []).concat(trocas);
  }

  $("btComp").disabled = true;
  try{
    await db.collection("chopeiras").doc(editando.id).update(mudanca);
    Object.assign(c, mudanca);
    const naLista = CHOPEIRAS.find(x => x.id === editando.id);
    if(naLista) Object.assign(naLista, mudanca);
    verChopeiraId(editando.id);
    toast(mudanca.fichaOriginal ? "Ficha original guardada."
          : (trocas.length ? trocas.length + " troca" + (trocas.length===1?"":"s") + " registada" +
             (trocas.length===1?"":"s") + "." : "Ficha salva."), "ok");
  }catch(e){
    toast("Não deu para salvar: " + (e.message || e), "err");
    const b = $("btComp"); if(b) b.disabled = false;
  }
}

/* O bloco que aparece na ficha da chopeira. */
function blocoFicha(c){
  const atuais = c.componentes || [];
  const orig = (c.fichaOriginal && c.fichaOriginal.itens) || [];
  const trocas = c.trocas || [];

  if(!atuais.length && !orig.length){
    return '<h3>Ficha técnica</h3>' +
      '<div class="muted">Ainda sem componentes registados. É aqui que entra o que a ' +
        'máquina tem — compressor, pressostato, capacitores, número de série.</div>' +
      (EU.admin ? '<div class="btns"><button class="btn" onclick="editarComponentes(\'' +
        esc(c.id) + '\')">Registrar componentes</button></div>' : '');
  }

  const linhas = atuais.map(x => {
    const o = acharPorTipo(orig, x.tipo);
    const mudou = o && resumoComponente(o) !== resumoComponente(x);
    return '<div class="itemOrc">' +
      '<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline">' +
        '<b>' + esc(x.tipo) + '</b>' +
        (mudou ? '<span class="pill pend">trocado</span>'
               : (o ? '<span class="pill ok">original</span>' : '<span class="pill">acrescentado</span>')) +
      '</div>' +
      '<div style="margin-top:3px">' + esc(resumoComponente(x)) + '</div>' +
      (mudou ? '<div class="esc">era: ' + esc(resumoComponente(o)) + '</div>' : '') +
      (x.obs ? '<div class="esc">' + esc(x.obs) + '</div>' : '') +
    '</div>';
  }).join("");

  const sumiram = orig.filter(o => !acharPorTipo(atuais, o.tipo)).map(o =>
    '<div class="itemOrc">' +
      '<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline">' +
        '<b>' + esc(o.tipo) + '</b><span class="pill dg">retirado</span></div>' +
      '<div class="esc">era: ' + esc(resumoComponente(o)) + '</div>' +
    '</div>').join("");

  return '<h3>Ficha técnica</h3>' +
    (c.fichaOriginal ? '<div class="esc">Ficha original de ' +
      esc(dataCurta(String(c.fichaOriginal.quando).slice(0,10))) + '.</div>' : '') +
    linhas + sumiram +
    (EU.admin ? '<div class="btns"><button class="btn" onclick="editarComponentes(\'' +
      esc(c.id) + '\')">Editar ficha</button></div>' : '') +
    (trocas.length ?
      '<h3>Trocas</h3>' + trocas.slice().reverse().map(t =>
        '<div class="itemOrc">' +
          '<div class="esc">' + esc(dataCurta(String(t.quando).slice(0,10))) + ' · ' + esc(t.quem) + '</div>' +
          '<b>' + esc(t.tipo) + '</b>' +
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
        (EU.admin ? '<button class="btn sm" onclick="editarChopeira(\''+c.id+'\')">Editar</button>' : '') +
      '</div>' +
      (fotosDa(c).length
        ? '<div class="galeria">' + fotosDa(c).map((f, i) =>
            '<img id="fotoGrande' + i + '" class="foto" style="display:none" ' +
            'alt="Foto ' + (i+1) + ' de ' + fotosDa(c).length + ' da chopeira">' +
            '<div id="fotoIndisponivel'+i+'" class="esc" hidden>Foto '+(i+1)+' indisponível; referência preservada.</div>').join("") +
          '</div>' +
          (fotosDa(c).length > 1
            ? '<div class="esc">' + fotosDa(c).length + ' fotos deste equipamento.</div>' : '')
        : (c.thumb ? '<img class="foto" src="'+esc(c.thumb)+'" alt="Foto da chopeira">' : '')) +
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
          ? '<button class="btn pri" onclick="baixarRelatorio(\'' + esc(c.id) +
            '\')">Relatório de manutenção</button>' : '') +
        '<button class="btn" onclick="irPara(\'chopeiras\')">Voltar</button>' +
      '</div>' +
    '</div>';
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
  if(!c) return;
  editando = {tipo:"chopeira", id:id, novaFoto:null, dados:JSON.parse(JSON.stringify(c))};
  telaChopeiras();
}

function formChopeira(){
  const ficha=editando,conta=chaveCarga();
  const d = ficha.dados;
  const opcoes = (lista, sel) => lista.map(o =>
    '<option value="'+esc(o)+'"'+(o === sel ? " selected":"")+'>'+esc(o)+'</option>').join("");
  $("tela").innerHTML =
    '<div class="card">' +
      '<h2>'+(editando.id ? "Editar chopeira" : "Nova chopeira")+'</h2>' +
      '<div class="muted">O número é a etiqueta do equipamento — é por ele que se busca na hora do chamado.</div>' +

      '<h3>Identificação</h3>' +
      '<label>Número / código</label><input id="c_codigo" value="'+esc(d.codigo)+'">' +
      '<label>Empresa dona</label>' +
      '<select id="c_cliente"><option value="">— escolha —</option>' +
        CLIENTES.map(c=>'<option value="'+c.id+'"'+(c.id===d.clienteId?" selected":"")+'>'+
          esc(c.nomeFantasia || c.razaoSocial)+'</option>').join("") +
      '</select>' +
      '<label>Local de instalação</label>' +
      '<input id="c_local" placeholder="salão, depósito, balcão da frente" value="'+esc(d.local)+'">' +

      '<h3>A chopeira</h3>' +
      '<div class="lin">' +
        '<div><label>Marca</label><input id="c_marca" value="'+esc(d.marca)+'"></div>' +
        '<div><label>Modelo</label><input id="c_modelo" value="'+esc(d.modelo)+'"></div>' +
      '</div>' +
      '<div class="lin">' +
        '<div><label>Tipo</label><select id="c_tipo"><option value="">—</option>'+opcoes(TIPOS, d.tipo)+'</select></div>' +
        '<div><label>Torneiras</label><input id="c_torneiras" inputmode="numeric" value="'+esc(d.torneiras)+'"></div>' +
      '</div>' +

      '<h3>Compressor</h3>' +
      '<div class="lin">' +
        '<div><label>Marca</label><input id="c_cmarca" value="'+esc(d.compressorMarca)+'"></div>' +
        '<div><label>Modelo</label><input id="c_cmodelo" value="'+esc(d.compressorModelo)+'"></div>' +
      '</div>' +
      '<div class="lin">' +
        '<div><label>Potência</label><input id="c_chp" placeholder="1/3 HP" value="'+esc(d.compressorHp)+'"></div>' +
        '<div><label>Gás</label><input id="c_cgas" placeholder="R134a" value="'+esc(d.compressorGas)+'"></div>' +
        '<div><label>Aplicação</label><select id="c_capl"><option value="">—</option>'+
          opcoes(APLICACOES, d.compressorAplicacao)+'</select></div>' +
      '</div>' +
      '<div class="esc">Só o que estiver na plaqueta. O que não souber, deixe em branco — ' +
        'chute em ficha técnica atrapalha na hora do conserto.</div>' +

      '<h3>Adicionar foto</h3>' +
      '<input type="file" accept="image/*" capture="environment" onchange="pegarFoto(this)">' +
      '<img id="previa" class="foto" style="display:'+((ficha.novaFoto||d.thumb)?"block":"none")+'" ' +
        'src="'+esc(ficha.novaFoto||d.thumb||"")+'" alt="">' +
      '<div class="esc">A nova foto é reduzida no aparelho antes de subir. As fotos anteriores e a capa já cadastrada permanecem preservadas.</div>' +

      '<h3>Observações</h3>' +
      '<textarea id="c_obs">'+esc(d.observacoes||"")+'</textarea>' +

      '<div class="btns">' +
        '<button class="btn pri" id="btSalvarCho" onclick="salvarChopeira()">Salvar</button>' +
        '<button class="btn" onclick="irPara(\'chopeiras\')">Cancelar</button>' +
        (editando.id ? '<button class="btn dg" onclick="apagarChopeira()">Apagar</button>' : '') +
      '</div>' +
    '</div>';

  /* a miniatura esticada fica borrada: busca a foto inteira para a prévia */
  const primeira=fotosDa(d)[0];
  if(primeira && !ficha.novaFoto){
    db.collection("fotos").doc(primeira).get().then(s=>{
      const p=$("previa");
      if(s.exists && p && editando===ficha && chaveCarga()===conta && !ficha.novaFoto && !ficha.fotoProcessando){
        const dados=s.data();
        if(!dados.clienteId || dados.clienteId===d.clienteId){
          p.src=dados.dataUrl;p.style.display="block";
        }
      }
    }).catch(()=>{});
  }
}

async function pegarFoto(input){
  const f=input.files && input.files[0];
  if(!f || !editando || editando.tipo!=="chopeira" || editando.gravando) return;
  const ficha=editando,conta=chaveCarga();
  const rev=ficha.fotoSelecao=(ficha.fotoSelecao||0)+1;
  const vigente=()=>editando===ficha && ficha.fotoSelecao===rev && chaveCarga()===conta;
  ficha.fotoProcessando=true;ficha.novaFoto=null;ficha.novaThumb=null;ficha.fotoEnviada=null;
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
      if(p){p.src=ficha.dados.thumb||"";p.style.display=ficha.dados.thumb?"block":"none";}
      toast("Não deu para usar essa imagem.", "err");
    }
  }finally{if(vigente()) ficha.fotoProcessando=false;}
}

async function salvarChopeira(){
  if(!EU.admin || !editando || editando.tipo!=="chopeira") return;
  const ficha=editando,conta=chaveCarga(),banco=db;
  const vigente=()=>editando===ficha && chaveCarga()===conta;
  if(ficha.gravando) return;
  if(ficha.fotoProcessando) return toast("Espere a foto ficar pronta.", "err");
  const d = {
    codigo: $("c_codigo").value.trim(),
    clienteId: $("c_cliente").value,
    local: $("c_local").value.trim(),
    marca: $("c_marca").value.trim(),
    modelo: $("c_modelo").value.trim(),
    tipo: $("c_tipo").value,
    torneiras: $("c_torneiras").value.trim(),
    compressorMarca: $("c_cmarca").value.trim(),
    compressorModelo: $("c_cmodelo").value.trim(),
    compressorHp: $("c_chp").value.trim(),
    compressorGas: $("c_cgas").value.trim(),
    compressorAplicacao: $("c_capl").value,
    observacoes: $("c_obs").value.trim(),
    provisorio: false,
    thumb: ficha.dados.thumb || null,
    fotoId: ficha.dados.fotoId || null
  };
  if(!d.codigo)    return toast("Falta o número da chopeira.", "err");
  if(!d.clienteId) return toast("Escolha de qual empresa é.", "err");

  const repetida = CHOPEIRAS.find(c =>
    String(c.codigo || "").toLowerCase() === d.codigo.toLowerCase() && c.id !== editando.id);
  if(repetida) return toast("Já existe uma chopeira com este número.", "err");

  ficha.gravando=true;
  $("btSalvarCho").disabled=true;
  try{
    const atual=ficha.id ? CHOPEIRAS.find(c=>c.id===ficha.id) : null;
    const antigas=[...new Set([...fotosDa(atual||{}),...fotosDa(ficha.dados)])];
    if(ficha.novaFoto){
      let novaId=ficha.fotoEnviada;
      if(novaId){
        // Um envio anterior pode ter ficado sem vínculo: só reutiliza após
        // conferir a mesma foto recém-selecionada e o proprietário.
        const snap=await banco.collection("fotos").doc(novaId).get();
        if(!snap.exists || snap.data().clienteId!==d.clienteId || snap.data().dataUrl!==ficha.novaFoto)
          throw new Error("Foto enviada anteriormente sem confirmação. Confira antes de selecionar outra.");
      }else{
        const ref=await banco.collection("fotos").add({
          dataUrl:ficha.novaFoto,clienteId:d.clienteId,de:"chopeira",
          criadoEm:firebase.firestore.FieldValue.serverTimestamp()
        });
        novaId=ficha.fotoEnviada=ref.id;
      }
      if(chaveCarga()!==conta) return; // não prossegue sob outra conta
      d.fotoId=antigas[0] || novaId;
      // A capa de uma ficha existente não é substituída automaticamente.
      d.thumb=(atual && atual.thumb) || ficha.dados.thumb || (antigas.length ? null : ficha.novaThumb) || null;
      if(ficha.id){
        // Acrescenta sem sobrescrever fotos incluídas por outro editor.
        const ja=(atual && Array.isArray(atual.fotos)) ? atual.fotos : [];
        const acrescentar=[...antigas,novaId].filter(id=>!ja.includes(id));
        if(acrescentar.length) d.fotos=firebase.firestore.FieldValue.arrayUnion(...acrescentar);
      }else d.fotos=[novaId];
    }else if(atual){
      // Não regrava capa/referência carregada há mais tempo que o cadastro.
      delete d.fotoId;delete d.thumb;
    }
    if(chaveCarga()!==conta) return;
    if(ficha.id) await banco.collection("chopeiras").doc(ficha.id).update(d);
    else {
      d.criadoEm=firebase.firestore.FieldValue.serverTimestamp();
      await banco.collection("chopeiras").add(d);
    }
    if(chaveCarga()!==conta) return;
    const resultado=await recarregar();
    if(vigente()){
      irPara("chopeiras");
      if(resultado) toast(SINCRONIA.pendentes ? "Alteração encaminhada; confira a confirmação no topo." : "Chopeira salva.", "ok");
    }
  }catch(e){
    if(vigente()){
      toast("Não deu para salvar: "+(e.message||e)+(ficha.fotoEnviada ? " As fotos anteriores foram preservadas." : ""), "err");
      const b=$("btSalvarCho");if(b)b.disabled=false;
    }
  }finally{ficha.gravando=false;}
}

async function apagarChopeira(){
  if(!confirm("Apagar esta chopeira? Não dá para desfazer. As fotos não serão apagadas automaticamente.")) return;
  try{
    await db.collection("chopeiras").doc(editando.id).delete();
    await recarregar();
    irPara("chopeiras");
    toast("Chopeira apagada.", "ok");
  }catch(e){
    toast("Não deu para apagar: " + (e.message || e), "err");
  }
}
