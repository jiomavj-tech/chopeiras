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
async function chamarAgenda(caminho,metodo,corpo,etag=null){
  try{
    const token = await tokenAgenda(false);
    if(!token) return {ok:false,status:0,dados:null};
    const r = await fetch(AGENDA_API + caminho, {
      method: metodo,
      headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",...(typeof etag==="string"&&etag?{"If-Match":etag}:{})},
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

function eventoVinculadoAgenda(r,id,marca){
  return !!(r.ok&&r.dados?.id===id&&r.dados.extendedProperties?.private?.gibaChopeiras===marca);
}
async function porNaAgenda(idExistente,dados,ordemId,permitirRecriar=false){
  if(!Number.isInteger(dados.duracaoMin))return null;
  const janela=janelaAgenda(dados.data,dados.hora,dados.duracaoMin),marca=await idAgendaOrdem(ordemId,dados.chave);
  if(!janela||!marca)return null;
  const evento={summary:dados.titulo,description:dados.descricao||"",location:dados.local||"",
    start:{dateTime:janela.inicio,timeZone:AGENDA_FUSO},end:{dateTime:janela.fim,timeZone:AGENDA_FUSO}};
  if(idExistente){
    const consulta=await chamarAgenda("/"+encodeURIComponent(idExistente),"GET");
    if(consulta.ok){
      if(!eventoVinculadoAgenda(consulta,idExistente,marca))return null;
      if(consulta.dados.status!=="cancelled"){
        const r=await chamarAgenda("/"+encodeURIComponent(idExistente),"PATCH",evento,consulta.dados.etag);
        if(r.ok&&r.dados?.id===idExistente)return idExistente;
        if(!eventoAusente(r)||!permitirRecriar)return null;
      }else if(!permitirRecriar)return null;
    }else if(!eventoAusente(consulta)||!permitirRecriar)return null;
  }
  for(let geracao=0;geracao<5;geracao++){
    const id=await idAgendaOrdem(ordemId,dados.chave,geracao);
    const corpo={...evento,id,extendedProperties:{private:{gibaChopeiras:marca}}};
    const r=await chamarAgenda("","POST",corpo);
    if(r.ok&&r.dados?.id===id)return id;
    if(r.status!==409)return null;
    const achado=await chamarAgenda("/"+encodeURIComponent(id),"GET");
    if(!eventoVinculadoAgenda(achado,id,marca))return null;
    if(achado.dados.status==="cancelled"){if(!permitirRecriar)return null;continue;}
    const atual=await chamarAgenda("/"+encodeURIComponent(id),"PATCH",evento,achado.dados.etag);
    return atual.ok&&atual.dados?.id===id?id:null;
  }
  return null;
}
async function tirarDaAgenda(id,ordemId,chave){
  if(!id)return true;
  const marca=await idAgendaOrdem(ordemId,chave);
  if(!marca)return false;
  const consulta=await chamarAgenda("/"+encodeURIComponent(id),"GET");
  if(eventoAusente(consulta))return true; // remoção foi escolhida explicitamente
  if(!eventoVinculadoAgenda(consulta,id,marca))return false;
  if(consulta.dados.status==="cancelled")return true;
  const r=await chamarAgenda("/"+encodeURIComponent(id),"DELETE",undefined,consulta.dados.etag);
  return r.ok||eventoAusente(r);
}
function avaliarAgendaDaOrdem(o){
  const cli=nomeCliente(o.clienteId),os="OS "+(o.numero||""),compromissos=[],invalidos=[];
  const presente=v=>v!==undefined&&v!==null&&v!=="";
  const dataValida=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&dataCivil(v)===v;
  const recolha=o.agenda?.recolhaPrevista,entrega=o.agenda?.entregaPrevista,real=o.entrega?.quando;
  if(presente(recolha)&&!dataValida(recolha))invalidos.push("Data de recolha inválida.");
  if(presente(entrega)&&!dataValida(entrega))invalidos.push("Data prevista de entrega inválida.");
  const realValido=typeof real==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(real)&&!!janelaAgenda(real.slice(0,10),real.slice(11),1);
  if(presente(real)&&!realValido)invalidos.push("Data/hora de entrega registrada inválida ou sem interpretação civil segura.");
  if(dataValida(recolha))compromissos.push({chave:"recolha",data:recolha,hora:"",horaSugerida:"09:00",duracaoSugerida:120,
    origem:"Data prevista de recolha",titulo:"Retirar chopeira — "+cli,descricao:"Retirada da chopeira de "+cli+". "+os,local:""});
  if(realValido||dataValida(entrega))compromissos.push({chave:"entrega",data:realValido?real.slice(0,10):entrega,hora:realValido?real.slice(11):"",
    horaSugerida:"14:00",duracaoSugerida:120,origem:realValido?"Data/hora de entrega registrada"+(dataValida(entrega)?" (previsão anterior: "+entrega+")":""):"Data prevista de entrega",
    titulo:"Entregar chopeira — "+cli,descricao:"Entrega da chopeira de "+cli+". "+os,local:o.entrega?.local||""});
  return {compromissos,invalidos,removiveis:["recolha","entrega"].filter(k=>o.eventos?.[k]&&!compromissos.some(c=>c.chave===k))};
}
function compromissosDaOrdem(o){return avaliarAgendaDaOrdem(o).compromissos;}
function validarPlanoAgenda(o,plano){
  const a=avaliarAgendaDaOrdem(o);
  if(a.invalidos.length)return {erro:a.invalidos.join(" ")};
  if(!plano||!Array.isArray(plano.itens)||!Array.isArray(plano.remover)||!Array.isArray(plano.recriar))return {erro:"Confira a prévia da agenda antes de continuar."};
  if(plano.itens.length!==a.compromissos.length||new Set(plano.itens.map(x=>x.chave)).size!==plano.itens.length||
    plano.remover.some(k=>!a.removiveis.includes(k))||plano.recriar.some(k=>!a.compromissos.some(c=>c.chave===k)))return {erro:"A prévia não corresponde à OS atual."};
  const itens=[];
  for(const c of a.compromissos){
    const escolha=plano.itens.find(x=>x.chave===c.chave),duracao=inteiroPrazo(escolha?.duracaoMin);
    if(!escolha||escolha.data!==c.data||c.hora&&escolha.hora!==c.hora||duracao===null||!janelaAgenda(c.data,escolha.hora,duracao))
      return {erro:"Escolha horário e duração válidos para "+(c.chave==="recolha"?"a recolha":"a entrega")+"."};
    itens.push({...c,hora:escolha.hora,duracaoMin:duracao});
  }
  if(itens.length===2){
    const [a,b]=itens.map(c=>janelaAgenda(c.data,c.hora,c.duracaoMin));
    if(a.inicio<b.fim&&b.inicio<a.fim)return {erro:"Recolha e entrega se sobrepõem. Confira os horários."};
  }
  return {itens,remover:[...new Set(plano.remover)],recriar:[...new Set(plano.recriar)]};
}

/* Põe a agenda de acordo com a ordem: cria o que falta, atualiza o que
   mudou, apaga o que deixou de ter data. Nunca atrapalha o salvamento —
   se a agenda não estiver ligada, sai calada. */
/* Serializa pedidos da mesma OS, mesmo que o usuário remarca em
   sequência. O último estado conhecido de IDs fica apenas em memória. */
const filaAgenda = new Map();

async function sincronizarAgenda(o,opcoes){
  if(!opcoes?.autorizado||!agendaDisponivel()||!EU.admin||!o?.id)return {ok:false};
  const plano=validarPlanoAgenda(o,opcoes.plano);
  if(plano.erro){toast(plano.erro,"err");return {ok:false};}
  const ordemId=o.id,vigente=opcoes.vigente||(()=>true),anterior=filaAgenda.get(ordemId);
  let falhou=false;
  const rodar=async()=>{
    const anteriorIds=anterior?await anterior:null;
    const antes=Object.assign({},o.eventos||{},anteriorIds||{});
    if(anteriorIds){for(const k of ["recolha","entrega"]){if(!anteriorIds[k])delete antes[k];}}
    const depois={...antes};
    for(const c of plano.itens){
      if(!vigente()){falhou=true;return depois;}
      const id=await porNaAgenda(antes[c.chave],c,ordemId,plano.recriar.includes(c.chave)).catch(()=>null);
      if(id)depois[c.chave]=id;else falhou=true;
    }
    for(const k of plano.remover){
      if(!vigente()){falhou=true;return depois;}
      if(antes[k]&&!plano.itens.some(c=>c.chave===k)){
        if(await tirarDaAgenda(antes[k],ordemId,k))delete depois[k];else falhou=true;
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
  if(!o||sincronizandoAgendaManual)return;
  const escolhido=lerPlanoAgendaTela(o),plano=validarPlanoAgenda(o,escolhido);
  if(plano.erro)return toast(plano.erro,"err");
  if(!plano.itens.length&&!plano.remover.length)return toast("Nenhuma ação selecionada.","err");
  if(!agendaDisponivel() || window.__demoLoja)return toast("Conecte a agenda Google na aba Acessos.","err");
  const conta=chaveCarga(),tela=editando,vigente=()=>chaveCarga()===conta&&EU.admin&&editando===tela;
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
    const linhas=plano.itens.map(c=>c.chave+": "+c.data+" "+c.hora+" por "+c.duracaoMin+" min"+(plano.recriar.includes(c.chave)?" (recriar se ausente autorizado)":""));
    if(plano.remover.length)linhas.push("Remover vínculo/evento selecionado: "+plano.remover.join(", "));
    if(!confirm("Confira a conta Google selecionada e os conflitos na agenda. Confirmar somente estas ações?\n"+linhas.join("\n")))return;
    const resultado=await sincronizarAgenda(o,{autorizado:true,vigente,plano:escolhido,persistir:async eventos=>{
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
      '<label for="cfgClientId">Client ID do Google</label>' +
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
/* Ler uma versão antiga não confirma que uma atualização mais recente
   foi vista. Compare toda a ficha (exceto flags de leitura) na transação
   que baixa o aviso; nenhum campo operacional é regravado. */
function versaoLeituraOrdem(o){
  const normalizar=v=>{
    if(v===null||typeof v!=="object")return v;
    if(typeof v.toDate==="function"){
      const ms=v.toDate().getTime();
      return {$carimbo:ms,segundos:v.seconds??null,nanos:v.nanoseconds??null};
    }
    if(v instanceof Date)return {$data:v.getTime()};
    if(Array.isArray(v))return v.map(normalizar);
    return Object.fromEntries(Object.keys(v).sort().map(k=>[k,normalizar(v[k])]));
  };
  const campos=Object.keys(o).filter(k=>!["id","naoLidoAdmin","naoLidoCliente"].includes(k)).sort();
  return JSON.stringify(campos.map(k=>[k,normalizar(o[k])]));
}
async function abrirOrdem(id){
  const o=ordensDaConta().find(x=>x.id===id);
  if(!o)return;
  const conta=chaveCarga(),seq=CARGA_SEQ,papel=!!EU.admin,banco=db;
  const ficha={tipo:"verOrdem",id,dados:o,avisoLeitura:""};
  editando=ficha;
  telaChamados();
  const campo=papel?"naoLidoAdmin":"naoLidoCliente";
  if(o[campo]!==true)return;
  const vigente=()=>editando===ficha&&chaveCarga()===conta&&CARGA_SEQ===seq&&VISTA==="chamados"&&
    !!EU.admin===papel&&acessoLiberadoNaTela()&&ordemVisivel(o);
  const avisar=msg=>{
    if(!vigente())return;
    ficha.avisoLeitura=msg;const e=$("avisoLeituraOS");
    if(e){e.textContent=msg;e.hidden=!msg;}
  };
  if(!vigente())return;
  if((!navigator.onLine&&!window.__demoLoja)||typeof banco.runTransaction!=="function"){
    avisar("Leitura não confirmada nesta conexão. A novidade permanece até conferência no servidor.");return;
  }
  try{
    const versao=versaoLeituraOrdem(o),ref=banco.collection("ordens").doc(id);
    const lido=await banco.runTransaction(async tx=>{
      if(!vigente())return false;
      const snap=await tx.get(ref);
      if(!vigente()||!snap.exists||snap.id!==id||snap.metadata&&(snap.metadata.fromCache||snap.metadata.hasPendingWrites))return false;
      const atual=snap.data();
      if(!ordemVisivel(atual)||atual.clienteId!==o.clienteId||versaoLeituraOrdem(atual)!==versao)return false;
      if(atual[campo]===true){if(!vigente())return false;tx.update(ref,{[campo]:false});}
      else if(atual[campo]!==false)return false;
      return true;
    },true);
    if(!vigente())return;
    if(!lido||versaoLeituraOrdem(o)!==versao){
      avisar("A OS mudou ou não pôde ser confirmada. A novidade não foi baixada nesta tela. Volte aos chamados, toque Atualizar e abra novamente.");return;
    }
    o[campo]=false;desenharSino();avisar("");
  }catch(_){avisar("Leitura sem confirmação. O aviso pode permanecer; confira ao atualizar os chamados.");}
}
function urlFotoOrdem(dados,ordem){
  if(!dados || !ordem?.clienteId || dados.clienteId!==ordem.clienteId ||
    !fotoLocal(dados.dataUrl))return null;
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
