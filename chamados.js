/* ═══════════════════════════════════════════════════════════════════
   CHAMADOS

   Ordens de serviço: abrir, mover, prazos e recados

   Script clássico, não módulo: o aplicativo tem 147 handlers escritos
   no próprio HTML (onclick="salvarCliente()"), e módulo tem escopo
   próprio — todos parariam de funcionar de uma vez. A ordem de
   carregamento está no index.html.
   ═══════════════════════════════════════════════════════════════════ */

/* ═══════════════════════════════════════════════════════════════════
   CHAMADOS (ordens de serviço)

   O cliente abre; o Giba move o status; os dois veem a mesma linha do
   tempo. Cada mudança acende um aviso do outro lado — e, quando é o
   cliente que precisa saber, oferece a mensagem pronta no WhatsApp.
   ═══════════════════════════════════════════════════════════════════ */



/* Fluxo sugerido de status baseado na lógica do processo */


/* Numeração no mesmo esquema da OS: data mais sufixo. É de propósito
   não ser um contador sequencial — um contador precisaria de ir ao
   servidor buscar o último número, e sem rede daria dois laudos com o
   mesmo. Aqui cada aparelho gera sozinho, sem colidir. */


function quando(v){
  if(!v) return "";
  if(diaCivilValido(v))return dataCurta(v);
  const d=instanteRegistrado(v);if(!d)return "";
  return d.toLocaleString("pt-BR", {timeZone:AGENDA_FUSO,day:"2-digit", month:"2-digit", year:"2-digit",
                                    hour:"2-digit", minute:"2-digit"});
}

/* ── o sino ───────────────────────────────────────────────────────── */
function naoLidas(){
  return ordensDaConta().filter(o => EU.admin ? o.naoLidoAdmin : o.naoLidoCliente).length;
}
function desenharSino(){
  const n = naoLidas(), s = $("sino");
  if(!s) return;
  s.innerHTML = n
    ? '<button class="btn sm" style="border-color:var(--copper);color:var(--copperhi);margin-top:8px" ' +
      'onclick="verNovidadesChamados()">' + n + ' novidade' + (n===1?"":"s") + ' nos chamados</button>'
    : "";
}

/* ── lista ────────────────────────────────────────────────────────── */
/* ═══════════════════ PRAZOS E RECADOS ═══════════════════
   Duas coisas que o aplicativo tinha pela metade: o cliente nunca via a
   data do que estava combinado, e a validade do orçamento era uma frase
   sem consequência — dava para aprovar preço de três meses atrás.

   Aqui ficam as contas de prazo e o texto que o cliente lê. Um sítio só,
   para a tela e o WhatsApp dizerem a mesma coisa.                     */


/* Até quando o orçamento vale. "" se não há orçamento enviado. */


/* Há quantos dias o orçamento está à espera de resposta. */

/* Desde quando está no estado atual — serve para ver o que empacou. */

/* Data por extenso curta, do jeito que se fala: "26/08". */

/* O recado que o cliente lê — o texto do status, mais a data e o valor
   quando existem. É isto que responde "quando" e "quanto". */

/* O que o cliente precisa fazer agora, se precisar de alguma coisa. */

function telaChamados(){
  if(editando && editando.tipo === "novoChamado") return formChamado();
  if(editando && editando.tipo === "verOrdem")    return verOrdem();

  if(!EU.admin && !EU.clienteId){
    $("tela").innerHTML = '<div class="alert yel"><b>Seu acesso ainda não está ligado a uma empresa.</b> ' +
      'Fale com o Giba.</div>';
    return;
  }

  const filtro=window.__filtroChamados || "abertos";
  const todas=ordensDaConta();
  const abertos=todas.filter(ehAberto).length,fechados=todas.filter(ehEncerrado).length,conferir=todas.filter(situacaoAConferir).length;
  const botao=(valor,rot)=>'<button class="btn sm'+(filtro===valor?' pri':'')+'" aria-pressed="'+(filtro===valor)+'" onclick="modoChamados(\''+valor+'\')">'+esc(rot)+'</button>';
  $("tela").innerHTML =
    '<div id="reciboFicha">'+avisoEnvioFicha()+'</div>' +
    (lerEnvioChamado()?'<div class="alert yel">Há um envio de chamado por conferir nesta aba. <button class="btn sm" onclick="novoChamado()">Conferir envio</button></div>':'') +
    '<div class="btns" style="margin:0 0 12px">' +
      (EU.admin
        ? '<button class="btn pri" onclick="novoChamado()">+ Abrir chamado</button>'
        : '<button class="btn pri" onclick="novoChamado()">Preciso de manutenção</button>') +
      '<button class="btn" onclick="atualizar()">Atualizar</button>' +
    '</div><div class="btns chamadosFiltros">' +
      botao("abertos","Ver abertos ("+abertos+")") +
      botao("encerrados","Ver encerrados ("+fechados+")") +
      botao("conferir","Situação a conferir ("+conferir+")") +
      botao("todos","Ver todos ("+todas.length+")") +
    '</div><label for="buscaChamados">Buscar chamados</label>' +
    '<div class="busca"><input id="buscaChamados" type="search" value="'+esc(window.__buscaChamados||"")+'" placeholder="'+
      (EU.admin ? "Etiqueta, cliente, OS, referência ou problema" : "Etiqueta, status ou problema")+'" oninput="filtrarChamados(this.value)"></div>' +
    '<div id="listaChamados">'+corpoChamados()+'</div>';
}

function ordemVisivel(o){return !!(o && (EU.admin || (!!EU.clienteId && o.clienteId===EU.clienteId)));}
function ordensDaConta(){return ORDENS.filter(ordemVisivel);}
const chaveNumeroOS=v=>String(v??"").normalize("NFC").trim().toLowerCase();
function indiceNumerosOS(){
  const m=new Map();
  for(const o of ordensDaConta()){
    const k=chaveNumeroOS(o.numero);if(k)m.set(k,(m.get(k)||0)+1);
  }
  return m;
}
function identidadeOS(o,indice=indiceNumerosOS()){
  const k=chaveNumeroOS(o.numero);
  const falta=!k?"Número ausente":(indice.get(k)||0)>1?"Número repetido":"";
  return {falta,referencia:falta?String(o.id??""):""};
}
function avisoIdentidadeOS(o,indice){
  if(!EU.admin)return "";
  const i=identidadeOS(o,indice);
  return i.falta?'<div class="esc identificador"><b>'+esc(i.falta)+'</b> · confira o registro.<br>Referência: '+esc(i.referencia)+'</div>':"";
}
function etiquetaAtualDaOrdem(o){
  const c=maquinaDoHistorico(o);
  return c&&String(c.codigo??"")!==String(o.chopeiraCodigo??"")&&c.codigo?
    '<div class="dt">Etiqueta atual no cadastro: '+esc(c.codigo)+'</div>':"";
}
function verNovidadesChamados(){
  window.__filtroChamados="todos";window.__buscaChamados="";
  irPara("chamados");
}
function maquinaDoHistorico(o){return CHOPEIRAS.find(c=>c.id===o.chopeiraId && c.clienteId===o.clienteId) || null;}
function modoChamados(v){
  if(!["abertos","encerrados","conferir","todos"].includes(v)) return;
  window.__filtroChamados=v;telaChamados();
}
function filtrarChamados(v){window.__buscaChamados=v;trocarLista("listaChamados",corpoChamados());}
function corpoChamados(){
  const filtro=window.__filtroChamados || "abertos",busca=window.__buscaChamados || "";
  const todas=ordensDaConta(),indice=indiceNumerosOS(),grupo=todas.filter(o=>filtro==="todos" || (filtro==="abertos"?ehAberto(o):filtro==="encerrados"?ehEncerrado(o):situacaoAConferir(o)));
  const termos=termosBusca(busca);
  const lista=termos.length?grupo.filter(o=>{
    const c=maquinaDoHistorico(o);
    return combinaBusca(busca,[o.chopeiraCodigo,status(o.status).rot,situacaoAConferir(o)?statusOriginalTexto(o.status):"",o.problemaRelatado,
      ...(EU.admin ? [o.numero,o.id,nomeCliente(o.clienteId),c?.id,identidadeOS(o,indice).falta] : []),...(c ? camposBuscaChopeira(c) : [])]);
  }):grupo;
  const pagina=paginarLista("chamados",[filtro,busca],lista.length);
  return (termosBusca(busca).length ? '<div class="esc" role="status">'+lista.length+' de '+grupo.length+' chamados nesta situação</div>' : '') +
    controlesPagina("chamados",pagina)+(lista.length ? lista.slice(pagina.inicio,pagina.fim).map(o=>cartaoOrdem(o,indice)).join("") :
      '<div class="vazio">'+(termosBusca(busca).length ? "Nenhum chamado encontrado com esta busca." :
      (filtro==="conferir"?"Nenhum chamado com situação a conferir.":filtro==="encerrados" ? "Nenhum chamado encerrado." : filtro==="abertos" && todas.length ? "Nenhum chamado aberto." :
       EU.admin ? "Nenhum chamado ainda." : "Nenhum chamado ainda. Quando uma chopeira der problema, abra por aqui."))+'</div>')+controlesPagina("chamados",pagina,"rodape");
}

function cartaoOrdem(o,indice){
  const s = status(o.status);
  const novo = EU.admin ? o.naoLidoAdmin : o.naoLidoCliente;
  return '<div class="reg' + (novo ? " pend" : "") + '"><div class="top">' +
    '<div style="display:flex;gap:11px;min-width:0">' +
      (miniaturaLocal(o.thumb) ? '<img class="th" src="' + esc(o.thumb) + '" alt="">' : '') +
      '<div style="min-width:0">' +
        '<div class="dt">Etiqueta da ordem</div><div class="nm mono">' + esc(o.chopeiraCodigo || "sem número") + '</div>' +
        etiquetaAtualDaOrdem(o) +
        (maquinaDoHistorico(o) ? seriesBuscaChopeira(maquinaDoHistorico(o),window.__buscaChamados||"") : "") +
        (EU.admin ? '<div class="dt">OS: ' + esc(o.numero||"sem número") + '</div>' + avisoIdentidadeOS(o,indice) +
                    '<div class="dt">' + esc(nomeCliente(o.clienteId)) + '</div>' : '') +
        '<div class="dt">' + esc(quando(o.dataAtendimento||o.abertoEm)) + '</div>' +
      '</div>' +
    '</div>' +
    '<button class="btn sm" data-id="'+esc(o.id)+'" onclick="abrirOrdem(this.dataset.id)">Abrir</button>' +
  '</div>' +
  '<div style="margin-top:9px;display:flex;gap:6px;flex-wrap:wrap;align-items:center">' +
    '<span class="pill ' + s.pill + '">' + esc(s.rot) + '</span>' +
    (situacaoAConferir(o)?'<span class="esc">Status original: '+esc(statusOriginalTexto(o.status))+'</span>':'') +
    (novo ? '<span class="pill pend">novidade</span>' : '') +
    (o.agenda && o.agenda.recolhaPrevista && ETAPAS.aBuscar.includes(o.status)
      ? '<span class="pill cold">buscar ' + esc(dataAgendaCurta(o.agenda.recolhaPrevista)) + '</span>' : '') +
    (o.agenda && o.agenda.entregaPrevista &&
     ETAPAS.aEntregar.includes(o.status)
      ? '<span class="pill cold">entregar ' + esc(dataAgendaCurta(o.agenda.entregaPrevista)) + '</span>' : '') +
    (situacaoOrcamentoOperacional(o)==="vencido" ? '<span class="pill dg">orçamento vencido</span>' : situacaoOrcamentoOperacional(o)==="conferir"?'<span class="pill pend">orçamento a conferir</span>':'') +
  '</div></div>';
}

/* ── abrir chamado (cliente) ──────────────────────────────────────── */
/* Recibo mínimo na sessão: não guarda descrição, foto nem endereço.
   Uma tentativa incerta não é repetida automaticamente após recarga. */
function chaveEnvioChamado(){
  return "chopeiras.envioChamado."+encodeURIComponent(chaveCarga());
}
function lerEnvioChamado(chave=chaveEnvioChamado()){
  try{
    const raw=sessionStorage.getItem(chave);
    if(!raw) return null;
    const x=JSON.parse(raw);
    if(typeof x.id!=="string" || typeof x.numero!=="string" || typeof x.clienteId!=="string")
      throw new Error("recibo inválido");
    return x;
  }catch(_){return {inacessivel:true};}
}
function guardarEnvioChamado(chave,recibo){
  try{sessionStorage.setItem(chave,JSON.stringify(recibo));return true;}
  catch(_){return false;}
}
function retirarEnvioChamado(chave,id){
  const x=lerEnvioChamado(chave);
  if(!x || x.id!==id) return;
  try{sessionStorage.removeItem(chave);}catch(_){}
}
function avisoEnvioChamado(){
  const x=lerEnvioChamado();
  if(!x) return "";
  if(x.inacessivel) return '<div class="alert red">Não foi possível ler o recibo de envio desta sessão. Confira os chamados antes de tentar novamente.</div>';
  return '<div class="alert yel"><b>Envio anterior a conferir: '+esc(x.numero)+'</b><br>Não envie outra vez até verificar no servidor. O recibo vale nesta aba.</div>'+
    '<button class="btn" onclick="conferirEnvioChamado()">Conferir envio anterior</button>';
}
async function conferirEnvioChamado(){
  const chave=chaveEnvioChamado(),conta=chaveCarga(),x=lerEnvioChamado(chave),tela=editando;
  if(!x || x.inacessivel || tela?.enviando || tela?.conferindoEnvio) return;
  tela.conferindoEnvio=true;
  const vigente=()=>editando===tela && chaveCarga()===conta;
  const painel=$("ch_envio");
  if(painel) painel.textContent="Conferindo gravações e recibo no servidor…";
  try{
    if(!navigator.onLine && !window.__demoLoja) throw new Error("Sem internet. Aguarde a conexão.");
    await db.aguardarGravacoes();
    if(!vigente()) return;
    const snap=await db.collection("ordens").where("clienteId","==",x.clienteId).get({source:"server"});
    if(!vigente()) return;
    if(snap.metadata && (snap.metadata.fromCache || snap.metadata.hasPendingWrites))
      throw new Error("Não foi possível confirmar o recibo no servidor.");
    const achado=snap.docs.find(d=>d.id===x.id);
    if(achado){
      const o=achado.data();
      if(o.numero!==x.numero || o.clienteId!==x.clienteId || o.abertoPor?.uid!==EU.uid)
        throw new Error("Recibo não coincide com a ordem. Confira manualmente.");
      retirarEnvioChamado(chave,x.id);
      toast("Envio anterior confirmado: "+x.numero+". Não precisa repetir.","ok");
      await recarregar();
      if(vigente()) irPara("chamados");
      return;
    }
    if(confirm("Após aguardar a fila, o servidor não encontrou "+x.numero+". Confira se não houve outro chamado para o mesmo serviço. Liberar nova tentativa?")){
      retirarEnvioChamado(chave,x.id);
      toast("Nova tentativa liberada. Revise os dados antes de enviar.","ok");
    }
  }catch(err){if(vigente())toast("Não foi possível conferir: "+(err.message||err),"err");}
  finally{tela.conferindoEnvio=false;if(vigente() && $("ch_envio"))$("ch_envio").innerHTML=avisoEnvioChamado();}
}
function novoChamado(){
  editando = {tipo:"novoChamado", chopeira:null, provisoria:false, fotos:[], thumb:null,
    /* O cliente só pode abrir para a empresa dele; o administrador
       escolhe, porque o chamado costuma chegar por telefone. */
    clienteId: EU.admin ? (CLIENTES.length === 1 ? CLIENTES[0].id : "") : EU.clienteId};
  telaChamados();
}

/* De quem é este chamado — a empresa escolhida, ou a de quem está a abrir. */
function empresaDoChamado(){
  return EU.admin ? (editando.clienteId || "") : EU.clienteId;
}

function trocarEmpresaChamado(v){
  if(editando.enviando) return;
  editando.problemaRascunho=$("ch_problema")?.value || "";
  editando.clienteId = v;
  editando.chopeira = null;
  editando.provisoria = false;
  formChamado();
}

function formChamado(){
  const e = editando;
  $("tela").innerHTML =
    '<div class="card">' +
      '<h2>' + (EU.admin ? "Abrir chamado" : "Preciso de manutenção") + '</h2>' +
      '<div class="muted">' + (EU.admin
        ? "Chamado que chegou por telefone ou na rua. Escolha a empresa e a chopeira."
        : "Diga qual chopeira é, mande uma foto e conte o que está acontecendo. " +
          "O Giba recebe depois da confirmação.") + '</div>' +
      '<div id="ch_envio">'+avisoEnvioChamado()+'</div>' +

      (EU.admin ?
        '<h3>De quem é</h3>' +
        '<label for="ch_empresa">Empresa</label>' +
        '<select id="ch_empresa" onchange="trocarEmpresaChamado(this.value)">' +
          '<option value="">— escolha —</option>' +
          CLIENTES.map(c => '<option value="' + esc(c.id) + '"' +
            (e.clienteId === c.id ? " selected" : "") + '>' +
            esc(c.nomeFantasia || c.razaoSocial || "sem nome") + '</option>').join("") +
        '</select>'
      : '') +

      '<h3>Qual chopeira</h3>' +

      /* Escolher da lista é melhor do que decorar a etiqueta: quem abre
         o chamado costuma estar à frente da máquina, não do cadastro. */
      listaChopeirasDoChamado() +

      '<label for="ch_busca">' + (listaChopeirasDoChamado() ? "Ou digite o número da etiqueta"
                                             : "Número da etiqueta") + '</label>' +
      '<input id="ch_busca" placeholder="CH-014" value="' + esc(e.chopeira ? e.chopeira.codigo : (e.codigoLivre||"")) +
        '" oninput="acharChopeira(this.value)">' +
      '<div id="ch_achou"></div>' +

      '<h3>Foto</h3>' +
      '<input aria-label="Adicionar foto do chamado" type="file" accept="image/*" capture="environment" onchange="fotoChamado(this)">' +
      '<div id="ch_fotos" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"></div>' +
      '<div class="esc">Até 3 fotos. Ajuda a saber o que levar antes de sair da oficina.</div>' +

      '<h3>O que está acontecendo</h3>' +
      '<textarea id="ch_problema" aria-label="O que está acontecendo com a chopeira" placeholder="O chope está saindo quente desde ontem de manhã." ' +
        'style="min-height:110px">' + esc(e.problemaRascunho||"") + '</textarea>' +
      '<div class="btns" style="margin-top:8px">' +
        '<button class="btn" id="btDitar" aria-pressed="false" onclick="ditarProblema()">Ditar</button>' +
      '</div>' +
      '<div id="ouvindo" class="alert blu" role="status" hidden></div>' +
      '<div class="esc">O ditado usa o reconhecimento do navegador e precisa de internet no momento ' +
        'da fala. Sem sinal, escreva — ou use o microfone do próprio teclado.</div>' +

      '<div class="btns">' +
        '<button class="btn pri" id="btEnviar" onclick="enviarChamado()">Enviar chamado</button>' +
        '<button class="btn" onclick="pararDitado();irPara(\'chamados\')">Cancelar</button>' +
      '</div>' +
    '</div>';
  acharChopeira($("ch_busca").value);
  desenharFotosChamado();
}

function acharChopeira(v){
  const e = editando, alvo = $("ch_achou");
  if(e.enviando) return;
  const codigo = String(v||"").trim();
  e.codigoLivre = codigo;
  if(!codigo){ e.chopeira = null; e.provisoria = false; alvo.innerHTML = ""; return; }

  const empresa=empresaDoChamado();
  const daEmpresa=CHOPEIRAS.filter(c=>empresa && c.clienteId===empresa && c.desativada!==true);
  const r=resolverEtiqueta(CHOPEIRAS,empresa,codigo,EU.admin);
  e.chopeira=null;e.provisoria=false;
  if(r.tipo==="existente"){
    const achada=daEmpresa.find(c=>c.id===r.id);
    e.chopeira=achada;
    alvo.innerHTML='<div class="alert grn"><b>'+esc(achada.codigo)+'</b> — '+
      esc([achada.marca,achada.modelo].filter(Boolean).join(" ") || "sem marca cadastrada")+
      (achada.local?' · '+esc(achada.local):'')+'</div>';
    return;
  }
  if(r.tipo!=="nova"){
    alvo.innerHTML='<div class="alert yel">'+esc(avisoEtiqueta(r.tipo))+'</div>';
    return;
  }
  const parecidas = daEmpresa.filter(c =>
    String(c.codigo||"").toLowerCase().includes(codigo.toLowerCase())).slice(0,4);
  e.chopeira = null; e.provisoria = true;
  alvo.innerHTML =
    '<div class="alert yel"><b>Não achei esse número no seu cadastro.</b> ' +
      'Pode enviar assim mesmo — a chopeira entra como <b>provisória</b> e o Giba completa a ficha depois.</div>' +
    (parecidas.length ? '<div class="esc">Você quis dizer: ' +
      parecidas.map(c => '<a href="#" data-id="'+esc(c.id)+'" onclick="usarChopeira(this.dataset.id);return false;">' + esc(c.codigo) + '</a>').join(" · ") + '</div>' : '');
}
/* As chopeiras já cadastradas da empresa, para tocar em vez de digitar.
   Fica vazio enquanto não houver empresa escolhida — mostrar as de todas
   as empresas convidaria a abrir o chamado na errada. */
function avisoEtiqueta(tipo){
  return ({
    incompleto:"Escolha a empresa e informe a etiqueta.",
    ambigua:"Etiqueta repetida no cadastro. Confira a identificação antes de abrir o chamado.",
    divergente:"Etiqueta já cadastrada fora da empresa selecionada. Confira a empresa e a etiqueta.",
    desativada:"Equipamento desativado. Solicite a reativação ao Giba antes de abrir novo chamado.",
    serie:"Este número coincide com uma série de componente, não com etiqueta cadastrada. Confira a etiqueta da máquina."
  })[tipo] || "Não foi possível confirmar a etiqueta.";
}

function listaChopeirasDoChamado(){
  const empresa = empresaDoChamado();
  if(!empresa) return "";
  const chs = CHOPEIRAS.filter(c => c.clienteId === empresa && c.desativada!==true)
    .sort((a,b) => String(a.codigo||"").localeCompare(String(b.codigo||""), "pt-BR"));
  if(!chs.length) return "";

  const escolhida = editando.chopeira ? editando.chopeira.id : "";
  return '<div class="esc" style="margin-bottom:6px">' +
      (chs.length === 1 ? "A chopeira desta empresa:" : "As chopeiras desta empresa:") + '</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">' +
      chs.map(c => '<button class="btn sm' + (c.id === escolhida ? " pri" : "") + '" ' +
        'data-id="'+esc(c.id)+'" onclick="usarChopeira(this.dataset.id)">' +
        esc(c.codigo || "sem número") +
        (c.local ? ' <span style="font-weight:400;opacity:.75">· ' + esc(c.local) + '</span>' : '') +
        '</button>').join("") +
    '</div>';
}

function usarChopeira(id){
  const c = CHOPEIRAS.find(x => x.id === id);
  if(!c || c.desativada===true || editando.enviando || c.clienteId!==empresaDoChamado()) return;
  editando.problemaRascunho=$("ch_problema")?.value || "";
  editando.chopeira = c;
  editando.provisoria = false;
  editando.codigoLivre = c.codigo;
  formChamado();          /* repinta para marcar qual ficou escolhida */
}

async function fotoChamado(input){
  const f = input.files && input.files[0];
  input.value = "";
  if(!f) return;
  const tela=editando,conta=chaveCarga();
  if(tela.enviando || tela.fotos.length >= 3) return toast("Três fotos já dizem bastante.", "err");
  try{
    toast("Preparando a foto…");
    const grande = await reduzirImagem(f, 1280, 0.72);
    const th = await reduzirImagem(f, 200, 0.6);
    if(editando!==tela || chaveCarga()!==conta || tela.enviando || tela.fotos.length>=3) return;
    tela.fotos.push({grande:grande, thumb:th});
    if(!editando.thumb) editando.thumb = th;
    desenharFotosChamado();
    toast("Foto pronta.", "ok");
  }catch(e){ toast("Não deu para usar essa imagem.", "err"); }
}
function desenharFotosChamado(){
  const alvo = $("ch_fotos");
  if(!alvo) return;
  alvo.innerHTML = editando.fotos.map((f,i) =>
    '<div style="position:relative">' +
      (miniaturaLocal(f.thumb)?'<img class="th" style="width:78px;height:78px" src="' + esc(f.thumb) + '" alt="">':'<span class="esc">Miniatura indisponível</span>') +
      '<button class="btn sm" style="position:absolute;top:-6px;right:-6px;padding:2px 8px;' +
        'border-radius:20px" aria-label="Retirar foto '+(i+1)+'" onclick="tirarFoto(' + i + ')">×</button>' +
    '</div>').join("");
}
function tirarFoto(i){
  editando.fotos.splice(i,1);
  editando.thumb = editando.fotos.length ? editando.fotos[0].thumb : null;
  desenharFotosChamado();
}

async function enviarChamado(){
  pararDitado();
  const e = editando;
  if(!e || e.tipo!=="novoChamado" || e.enviando || e.conferindoEnvio) return;
  const chave=chaveEnvioChamado();
  if(lerEnvioChamado(chave)) return toast("Confira o envio anterior antes de repetir.","err");
  if(!navigator.onLine && !window.__demoLoja) return toast("Sem internet. Preserve o formulário e tente quando a conexão voltar.","err");
  const codigo = String($("ch_busca").value || "").trim();
  const problema = $("ch_problema").value.trim();
  const clienteId = empresaDoChamado();
  if(!clienteId) return toast("Escolha de qual empresa é o chamado.", "err");
  if(!codigo)   return toast("Falta o número da chopeira.", "err");
  if(!problema) return toast("Conte o que está acontecendo.", "err");
  if(codigo.length>60 || problema.length>4000) return toast("Etiqueta ou descrição excede o limite de cadastro.","err");
  if(e.fotos.length>3 || e.fotos.some(f=>!f || typeof f.grande!=="string" || f.grande.length>800000 || typeof f.thumb!=="string" || f.thumb.length>20000))
    return toast("Confira as fotos: uma imagem excede o limite de cadastro.","err");

  // Confere a fonte no servidor antes de criar uma provisória ou vincular
  // uma ficha. Falha de leitura não significa equipamento inexistente.
  const local=resolverEtiqueta(CHOPEIRAS,clienteId,codigo,EU.admin);
  if(!["existente","nova"].includes(local.tipo)) return toast(avisoEtiqueta(local.tipo),"err");
  const conta=chaveCarga(),admin=EU.admin;
  e.enviando=true;
  const fotos=e.fotos.slice(),thumb=e.thumb;
  const controles=[...$("tela").querySelectorAll("input,textarea,select,button")];
  controles.forEach(x=>x.disabled=true);
  const vigente=()=>editando===e && chaveCarga()===conta;
  let recibo=null,provisoriaNova=false;
  try{
    let consulta=db.collection("chopeiras");
    if(!admin) consulta=consulta.where("clienteId","==",clienteId);
    const snap=await consulta.get({source:"server"});
    if(!vigente()) return;
    if(snap.metadata && (snap.metadata.fromCache || snap.metadata.hasPendingWrites))
      throw new Error("Não foi possível confirmar a etiqueta no servidor.");
    const lista=snap.docs.map(d=>({...d.data(),id:d.id}));
    const resolvida=resolverEtiqueta(lista,clienteId,codigo,admin);
    if(!["existente","nova"].includes(resolvida.tipo)) throw new Error(avisoEtiqueta(resolvida.tipo));
    if(local.tipo==="existente" && (resolvida.tipo!=="existente" || resolvida.id!==local.id))
      throw new Error("O cadastro mudou. Atualize e confira a etiqueta antes de enviar.");
    const writes=[];
    let chopeiraId=resolvida.tipo==="existente"?resolvida.id:null;
    if(!chopeiraId){
      const ref=db.collection("chopeiras").doc(await idEquipamentoNovo(clienteId,codigo));
      if(!vigente())return;
      provisoriaNova=true;
      chopeiraId=ref.id;
      writes.push([ref,{
        codigo,clienteId,provisorio:true,local:"",marca:"",modelo:"",tipo:"",torneiras:"",
        compressorMarca:"",compressorModelo:"",compressorHp:"",compressorGas:"",compressorAplicacao:"",
        observacoes:admin?"Cadastrada ao abrir um chamado.":"Cadastrada pelo cliente ao abrir um chamado.",
        thumb:thumb||null,fotoId:null,criadoEm:firebase.firestore.FieldValue.serverTimestamp()
      }]);
    }
    const fotoIds=[];
    for(const f of fotos){
      const ref=db.collection("fotos").doc();
      fotoIds.push(ref.id);
      writes.push([ref,{dataUrl:f.grande,clienteId,de:"ordem",criadoEm:firebase.firestore.FieldValue.serverTimestamp()}]);
    }
    const refOrdem=db.collection("ordens").doc(),numero=numeroOS(),agora=new Date().toISOString();
    writes.push([refOrdem,{
      numero,clienteId,chopeiraId,chopeiraCodigo:codigo,status:"aberto",problemaRelatado:problema,
      fotos:fotoIds,thumb:thumb||null,
      historico:[{status:"aberto",quando:agora,quem:EU.nome||EU.email,nota:""}],
      agenda:{recolhaPrevista:"",entregaPrevista:""},
      abertoPor:{uid:EU.uid,nome:EU.nome||"",email:EU.email},
      naoLidoAdmin:!admin,naoLidoCliente:admin,
      abertoEm:firebase.firestore.FieldValue.serverTimestamp(),
      atualizadoEm:firebase.firestore.FieldValue.serverTimestamp()
    }]);
    recibo={id:refOrdem.id,numero,clienteId};
    if(!guardarEnvioChamado(chave,recibo)){
      recibo=null;throw new Error("Não foi possível guardar o recibo desta sessão. Nenhum envio foi iniciado.");
    }
    if(resolvida.tipo==="existente" && !window.__demoLoja){
      // Valida o vínculo dentro da transação e grava ordem/fotos juntas.
      const refMaq=db.collection("chopeiras").doc(chopeiraId);
      await db.runTransaction(async tx=>{
        const s=await tx.get(refMaq);
        if(!vigente() || !s.exists || s.data().desativada===true || s.data().clienteId!==clienteId ||
          String(s.data().codigo||"").trim().toLowerCase()!==codigo.toLowerCase())
          throw Object.assign(new Error("O vínculo da máquina mudou. Confira novamente."),{code:"invalid-argument"});
        writes.forEach(([ref,dados])=>tx.set(ref,dados));
      },true);
    }else if(admin&&provisoriaNova){
      // Admin pode ler documento ausente. Transação recusa ID ocupado.
      const refMaq=db.collection("chopeiras").doc(chopeiraId);
      await db.runTransaction(async tx=>{
        const s=await tx.get(refMaq);
        if(!vigente()||s.exists)throw Object.assign(new Error("Identificador de novo equipamento já ocupado. Atualize a etiqueta."),{code:"invalid-argument"});
        writes.forEach(([ref,dados])=>tx.set(ref,dados));
      },true);
    }else{
      // Cliente não pode ler documento ausente pelas regras atuais.
      // O lote usa ID estável; set sobre existente vira update e é
      // recusado pelas regras. Fotos, provisória e OS são atômicas.
      const lote=db.loteConfirmado();
      writes.forEach(([ref,dados])=>lote.set(ref,dados));
      await lote.commit();
    }
    retirarEnvioChamado(chave,recibo.id);
    if(!vigente()) return;
    await recarregar();
    if(!vigente()) return;
    irPara("chamados");

    if(EU.admin){
      toast("Chamado aberto para " + nomeCliente(clienteId) + ".", "ok");
    } else {
      confirmarChamadoAberto();
    }
  }catch(err){
    // Rejeições definitivas de um lote/transação não deixam gravações parciais.
    // Resultado incerto conserva o recibo e exige conferência explícita.
    if(recibo && ["permission-denied","invalid-argument","firestore/permission-denied","firestore/invalid-argument"].includes(err.code))
      retirarEnvioChamado(chave,recibo.id);
    if(vigente()){
      toast((lerEnvioChamado(chave)?"Envio sem confirmação. Confira o recibo antes de repetir. ":"Não deu para enviar: ")+(err.message||err)+(provisoriaNova?" Confira a etiqueta e atualize o cadastro antes de tentar de novo; o formulário não foi apagado.":""),"err");
      controles.forEach(x=>x.disabled=false);
      if($("ch_envio"))$("ch_envio").innerHTML=avisoEnvioChamado();
    }
  }finally{ e.enviando=false; }
}
