/* ═══════════════════════════════════════════════════════════════════
   INTEGRACOES

   O que sai para fora: WhatsApp e agenda do Google

   Script clássico, não módulo: o aplicativo tem 147 handlers escritos
   no próprio HTML (onclick="salvarCliente()"), e módulo tem escopo
   próprio — todos parariam de funcionar de uma vez. A ordem de
   carregamento está no index.html.
   ═══════════════════════════════════════════════════════════════════ */

/* ═══════════════════════════════════════════════════════════════════
   NOTIFICAÇÕES E INTEGRAÇÃO
   ═══════════════════════════════════════════════════════════════════ */

/* O que existia aqui montava um aviso interno — "NOVO CHAMADO, cliente
   X, problema Y" — e mandava-o para o WhatsApp do próprio cliente, além
   de nunca chegar a abrir. Estava errado no destinatário e no conteúdo.

   Quem tem de saber do chamado novo é o administrador, e ele já sabe: a
   ordem nasce com naoLidoAdmin e o sino acende. O cliente, esse, precisa
   é de confirmação de que o pedido entrou. */
function confirmarChamadoAberto(){
  toast("Pedido enviado. O Giba já foi avisado e entra em contacto.", "ok");
}

/* ═══════════════════ AGENDA DO GOOGLE ═══════════════════
   O compromisso é criado uma vez e depois ATUALIZADO: o id do evento
   fica guardado dentro da ordem, então remarcar muda a data no mesmo
   compromisso em vez de encher a agenda de duplicatas. Apagar a data
   apaga o compromisso.

   Sem Client ID configurado nada disso roda — e o app continua
   funcionando igual, oferecendo o link de "pôr na agenda" à mão. */

const AGENDA_ESCOPO = "https://www.googleapis.com/auth/calendar.events";
const AGENDA_API    = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

function agendaClientId(){
  try{ return (localStorage.getItem("googleClientId") || "").trim(); }
  catch(e){ return ""; }
}

function agendaConfigurada(){ return !!agendaClientId(); }

function agendaDisponivel(){
  return agendaConfigurada() &&
    !!(window.google && google.accounts && google.accounts.oauth2);
}

let AGENDA_TOKEN = null;     /* {valor, expira} — só na memória */
let AGENDA_CLIENTE = null;

/* interativo=true abre a janela de permissão do Google; false tenta
   renovar calado, que é o que serve no meio de um salvamento. */
function tokenAgenda(interativo){
  return new Promise(resolve => {
    if(AGENDA_TOKEN && AGENDA_TOKEN.expira > Date.now() + 30000){
      return resolve(AGENDA_TOKEN.valor);
    }
    if(!agendaDisponivel()) return resolve(null);
    try{
      if(!AGENDA_CLIENTE){
        AGENDA_CLIENTE = google.accounts.oauth2.initTokenClient({
          client_id: agendaClientId(),
          scope: AGENDA_ESCOPO,
          callback: function(){}
        });
      }
      let respondido = false;
      const responder = v => { if(!respondido){ respondido = true; resolve(v); } };
      AGENDA_CLIENTE.callback = function(r){
        if(r && r.access_token){
          AGENDA_TOKEN = {valor: r.access_token,
            expira: Date.now() + (Number(r.expires_in || 3600) - 60) * 1000};
          responder(r.access_token);
        } else responder(null);
      };
      AGENDA_CLIENTE.error_callback = function(){ responder(null); };
      AGENDA_CLIENTE.requestAccessToken({prompt: interativo ? "consent" : ""});
      /* se a renovação calada não voltar, seguimos sem agenda */
      if(!interativo) setTimeout(() => responder(null), 8000);
    }catch(e){ resolve(null); }
  });
}

/* "2026-08-25" + "09:00" → {inicio, fim} no formato que a API quer,
   sem passar por UTC: quem diz o fuso é o campo timeZone. */

/* O código HTTP distingue ausência comprovada de falha temporária.
   Não repetir POST com ID aleatório quando PATCH falha ou resposta se perde. */
async function chamarAgenda(caminho, metodo, corpo){
  try{
    const token = await tokenAgenda(false);
    if(!token) return {ok:false,status:0,dados:null};
    const r = await fetch(AGENDA_API + caminho, {
      method: metodo,
      headers: {Authorization: "Bearer " + token, "Content-Type": "application/json"},
      body: corpo ? JSON.stringify(corpo) : undefined
    });
    if(r.status===401 || r.status===403) AGENDA_TOKEN=null;
    if(!r.ok) return {ok:false,status:r.status,dados:null};
    return {ok:true,status:r.status,dados:metodo==="DELETE" ? null : await r.json()};
  }catch(_){
    // Rede, autenticação ou resposta não confirmada. Não sabemos se gravou.
    return {ok:false,status:0,dados:null};
  }
}

const eventoAusente = r => r.status===404 || r.status===410;

/* ID estável por OS e etapa, sem expor o código do cliente no ID.
   Google Calendar aceita base32hex (hexadecimal é um subconjunto).
   A marca privada permite recuperar apenas uma criação deste app, sem
   confundir eventos antigos ou externos em caso de conflito HTTP 409.
   https://developers.google.com/workspace/calendar/api/v3/reference/events/insert
   https://developers.google.com/workspace/calendar/api/guides/errors */
async function idAgendaOrdem(ordemId,chave,geracao=0){
  if(!ordemId || !["recolha","entrega"].includes(chave) ||
     !globalThis.crypto || !crypto.subtle) return null;
  const bytes=new TextEncoder().encode("giba-chopeiras-agenda-v1|"+ordemId+"|"+chave+"|"+geracao);
  const digest=await crypto.subtle.digest("SHA-256",bytes);
  return "giba"+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
}

async function porNaAgenda(idExistente,dados,ordemId){
  const janela = janelaAgenda(dados.data, dados.hora);
  if(!janela) return null;
  const evento = {
    summary:dados.titulo,
    description:dados.descricao || "",
    location:dados.local || "",
    start:{dateTime:janela.inicio,timeZone:AGENDA_FUSO},
    end:{dateTime:janela.fim,timeZone:AGENDA_FUSO}
  };
  if(idExistente){
    const r = await chamarAgenda("/"+encodeURIComponent(idExistente),"PATCH",evento);
    if(r.ok && r.dados && r.dados.id) return r.dados.id;
    if(!eventoAusente(r)) return null; // mantém ID anterior no registro local
  }

  const marca = await idAgendaOrdem(ordemId,dados.chave);
  if(!marca) return null;
  // Se o usuário apagou um evento e depois reagendou, avançamos apenas
  // quando a API confirmar uma geração anterior cancelada.
  for(let geracao=0;geracao<5;geracao++){
    const id=await idAgendaOrdem(ordemId,dados.chave,geracao);
    const corpo=Object.assign({},evento,{id,extendedProperties:{private:{gibaChopeiras:marca}}});
    const r=await chamarAgenda("","POST",corpo);
    if(r.ok && r.dados && r.dados.id===id) return id;
    if(r.status!==409) return null;
    // POST anterior pode ter dado certo sem confirmação local.
    const achado=await chamarAgenda("/"+encodeURIComponent(id),"GET");
    if(!achado.ok || !achado.dados || achado.dados.id!==id) return null;
    if(achado.dados.status==="cancelled") continue;
    const prop=achado.dados.extendedProperties;
    if(!prop || !prop.private || prop.private.gibaChopeiras!==marca) return null;
    const atual=await chamarAgenda("/"+encodeURIComponent(id),"PATCH",evento);
    return atual.ok && atual.dados && atual.dados.id===id ? id : null;
  }
  return null; // múltiplas gerações: exige conferência em vez de tentar para sempre
}

async function tirarDaAgenda(id){
  if(!id) return true;
  const r=await chamarAgenda("/"+encodeURIComponent(id),"DELETE");
  return r.ok || eventoAusente(r);
}

/* Link de "pôr na agenda" à mão — é o que sobra quando não há Client ID
   configurado, e funciona sem preparo nenhum. */

/* Os dois compromissos de uma ordem, do jeito que devem estar agora. */
function compromissosDaOrdem(o){
  const cli = nomeCliente(o.clienteId);
  const os  = "OS " + (o.numero || "");
  const lista = [];

  const recolha = (o.agenda && o.agenda.recolhaPrevista) || "";
  if(recolha){
    lista.push({chave:"recolha", data:recolha, hora:"09:00",
      titulo:"Retirar chopeira — " + cli,
      descricao:"Retirada da chopeira de " + cli + ". " + os,
      local:""});
  }

  const entregaData = (o.entrega && o.entrega.quando) ||
                      (o.agenda && o.agenda.entregaPrevista) || "";
  if(entregaData){
    const temHora = String(entregaData).includes("T");
    lista.push({chave:"entrega",
      data: String(entregaData).slice(0,10),
      hora: temHora ? String(entregaData).slice(11,16) : "14:00",
      titulo:"Entregar chopeira — " + cli,
      descricao:"Entrega da chopeira de " + cli + ". " + os,
      local:(o.entrega && o.entrega.local) || ""});
  }
  return lista;
}

/* Põe a agenda de acordo com a ordem: cria o que falta, atualiza o que
   mudou, apaga o que deixou de ter data. Nunca atrapalha o salvamento —
   se a agenda não estiver ligada, sai calada. */
/* Serializa pedidos da mesma OS, mesmo que o usuário remarca em
   sequência. O último estado conhecido de IDs fica apenas em memória. */
const filaAgenda = new Map();

async function sincronizarAgenda(o,opcoes){
  if(!opcoes?.autorizado || !agendaDisponivel() || !EU.admin || !o?.id)return {ok:false};
  const ordemId=o.id,vigente=opcoes.vigente||(()=>true),anterior=filaAgenda.get(ordemId);
  let falhou=false;
  const rodar=async()=>{
    const anteriorIds=anterior?await anterior:null;
    const antes=Object.assign({},o.eventos||{},anteriorIds||{});
    if(anteriorIds){for(const k of ["recolha","entrega"]){if(!anteriorIds[k])delete antes[k];}}
    const depois={...antes},querem=compromissosDaOrdem(o),chaves=querem.map(c=>c.chave);
    for(const c of querem){
      if(!vigente()){falhou=true;return depois;}
      const id=await porNaAgenda(antes[c.chave],c,ordemId).catch(()=>null);
      if(id)depois[c.chave]=id;else falhou=true;
    }
    for(const k of ["recolha","entrega"]){
      if(!vigente()){falhou=true;return depois;}
      if(antes[k]&&!chaves.includes(k)){
        if(await tirarDaAgenda(antes[k]))delete depois[k];else falhou=true;
      }
    }
    if(JSON.stringify(o.eventos||{})!==JSON.stringify(depois)){
      try{
        if(!vigente())throw new Error("Conta mudou.");
        await opcoes.persistir(depois);
        o.eventos=depois; // somente após confirmação do vínculo gravado
      }catch(_){falhou=true;}
    }
    if(falhou && vigente())toast("Agenda sem confirmação. Confira os compromissos antes de remarcar.","err");
    return depois;
  };
  const tarefa=rodar();filaAgenda.set(ordemId,tarefa);
  try{await tarefa;return {ok:!falhou};}
  catch(_){return {ok:false};}
  finally{if(filaAgenda.get(ordemId)===tarefa)filaAgenda.delete(ordemId);}
}
let sincronizandoAgendaManual=false;
async function sincronizarAgendaConfirmada(id){
  const o=ordemParaIntegracao(id);
  if(!o || sincronizandoAgendaManual)return;
  if(!agendaDisponivel() || window.__demoLoja)return toast("Conecte a agenda Google na aba Acessos.","err");
  const conta=chaveCarga(),vigente=()=>chaveCarga()===conta && EU.admin;
  const campos=["clienteId","chopeiraId","status","agenda","entrega","eventos"];
  sincronizandoAgendaManual=true;
  try{
    const ref=db.collection("ordens").doc(o.id),base=await provaImportacao(o,campos);
    const snap=await ref.get({source:"server"});
    if(!vigente())return;
    if(!snap.exists || (snap.metadata&&(snap.metadata.fromCache||snap.metadata.hasPendingWrites)) ||
      await provaImportacao(snap.data(),campos)!==base)
      throw new Error("A OS mudou. Atualize e confira antes de sincronizar.");
    if(!vigente() || lerEnvioFicha())return;
    if(!confirm("Sincronizar esta OS com o Google Agenda usando as datas confirmadas? Isso pode criar, remarcar ou remover os compromissos vinculados."))return;
    const resultado=await sincronizarAgenda(o,{autorizado:true,vigente,persistir:async eventos=>{
      await db.runTransaction(async tx=>{
        const s=await tx.get(ref);
        if(!vigente() || !s.exists || await provaImportacao(s.data(),campos)!==base)
          throw new Error("A OS mudou durante a sincronização. Confira a agenda.");
        if(!vigente())throw new Error("Conta mudou.");
        tx.update(ref,{eventos});
      },true);
    }});
    if(!vigente())return;
    const final=await ref.get({source:"server"});
    if(!vigente())return;
    const camposData=campos.filter(k=>k!=="eventos");
    const confirmado=final.exists && !(final.metadata&&(final.metadata.fromCache||final.metadata.hasPendingWrites)) &&
      await provaImportacao(final.data(),camposData)===await provaImportacao(snap.data(),camposData) &&
      JSON.stringify(canonImportacao(final.data().eventos||{}))===JSON.stringify(canonImportacao(o.eventos||{}));
    if(vigente()&&resultado?.ok&&confirmado)toast("Agenda sincronizada e vínculo confirmado.","ok");
    else if(vigente())toast("Agenda sem confirmação completa ou OS alterada. Confira antes de repetir.","err");
  }catch(err){if(vigente())toast("Não deu para sincronizar: "+(err.message||err),"err");}
  finally{sincronizandoAgendaManual=false;}
}

/* Conectar a agenda: pedido explícito, uma vez. */
async function conectarAgenda(){
  if(!agendaConfigurada()){
    return toast("Cole primeiro o Client ID do Google.", "err");
  }
  if(!agendaDisponivel()){
    return toast("A biblioteca do Google não carregou. Recarregue a página.", "err");
  }
  const t = await tokenAgenda(true);
  toast(t ? "Agenda conectada." : "Não deu para conectar a agenda.", t ? "ok" : "err");
  if(VISTA === "acessos") telaAcessos();
}

function salvarClientIdAgenda(){
  const v = $("cfgClientId").value.trim();
  try{
    if(v) localStorage.setItem("googleClientId", v);
    else localStorage.removeItem("googleClientId");
  }catch(e){ return toast("O navegador não deixou guardar.", "err"); }
  AGENDA_CLIENTE = null; AGENDA_TOKEN = null;
  toast(v ? "Client ID guardado. Agora clique em Conectar." : "Client ID apagado.", "ok");
  telaAcessos();
}

function cartaoAgenda(){
  const ligado = !!AGENDA_TOKEN && AGENDA_TOKEN.expira > Date.now();
  const cid = agendaClientId();
  return '<h3>Agenda do Google</h3>' +
    '<div class="card">' +
      '<div class="muted">Com a agenda ligada, confirme a mudança do chamado e clique em Sincronizar agenda Google. ' +
        'O aplicativo usa as datas registradas e mantém o mesmo compromisso ao remarcar, sem duplicar.</div>' +
      '<label>Client ID do Google</label>' +
      '<input id="cfgClientId" placeholder="000000-xxxx.apps.googleusercontent.com" value="' +
        esc(cid) + '">' +
      '<div class="btns">' +
        '<button class="btn" onclick="salvarClientIdAgenda()">Guardar</button>' +
        (cid ? '<button class="btn pri" onclick="conectarAgenda()">' +
          (ligado ? "Reconectar" : "Conectar agenda") + '</button>' : '') +
      '</div>' +
      '<div class="esc">' +
        (!cid ? 'Ainda sem Client ID: por enquanto cada chamado mostra um botão ' +
                'para pôr na agenda à mão.'
              : (ligado ? 'Conectada nesta sessão.'
                        : 'Guardado. Clique em Conectar — o Google vai pedir permissão uma vez.')) +
      '</div>' +
    '</div>';
}

/* ── ver e mover ──────────────────────────────────────────────────── */
async function abrirOrdem(id){
  const o=ordensDaConta().find(x=>x.id===id);
  if(!o)return;
  const conta=chaveCarga();
  editando={tipo:"verOrdem",id,dados:o};
  telaChamados();
  const campo=EU.admin?"naoLidoAdmin":"naoLidoCliente";
  if(o[campo]){
    try{
      await db.collection("ordens").doc(id).update({[campo]:false});
      if(chaveCarga()!==conta)return;
      o[campo]=false;desenharSino();
    }catch(_){/* fica marcado, tenta depois */}
  }
}
function urlFotoOrdem(dados,ordem){
  if(!dados || !ordem?.clienteId || dados.clienteId!==ordem.clienteId ||
    typeof dados.dataUrl!=="string" || !/^data:image\/(?:jpeg|png|webp);base64,/i.test(dados.dataUrl))return null;
  return dados.dataUrl;
}
function carregarFotosOrdem(){
  const ficha=editando,ordem=ficha?.dados,conta=chaveCarga();
  if(ficha?.tipo!=="verOrdem" || !ordemVisivel(ordem))return;
  (Array.isArray(ordem.fotos)?ordem.fotos:[]).forEach((id,i)=>{
    const img=$("of_"+i),aviso=$("of_aviso_"+i);
    if(img)mostrarFotoOrdem(id,i,ficha,conta,img,aviso);
  });
}
async function mostrarFotoOrdem(fotoId,i,ficha=editando,conta=chaveCarga(),img=$("of_"+i),aviso=$("of_aviso_"+i)){
  const ordem=ficha?.dados,empresa=ordem?.clienteId;
  const vigente=()=>editando===ficha && ficha?.tipo==="verOrdem" && chaveCarga()===conta &&
    ficha.id===ordem?.id && ordemVisivel(ordem) && !!empresa && ordem.clienteId===empresa && ordem.fotos?.[i]===fotoId && $("of_"+i)===img;
  function indisponivel(){
    if(!vigente())return;
    if(img){img.removeAttribute("src");img.style.display="none";}
    if(aviso)aviso.hidden=false;
  }
  if(!vigente() || !img)return;
  try{
    if(typeof fotoId!=="string" || !fotoId)return indisponivel();
    const s=await db.collection("fotos").doc(fotoId).get();
    if(!vigente())return;
    const url=s.exists?urlFotoOrdem(s.data(),ordem):null;
    if(!url)return indisponivel();
    img.onerror=indisponivel;
    img.src=url;img.style.display="block";
    if(aviso)aviso.hidden=true;
  }catch(_){indisponivel();}
}
