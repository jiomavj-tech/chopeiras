/* ═══════════════════════════════════════════════════════════════════
   ARRANQUE

   Configuração do Firebase, portão de acesso, gravação sem esperar
   a rede e o aviso de versão. Corre antes de haver aplicativo.

   Script clássico, não módulo: o aplicativo tem 147 handlers escritos
   no próprio HTML (onclick="salvarCliente()"), e módulo tem escopo
   próprio — todos parariam de funcionar de uma vez. A ordem de
   carregamento está no index.html.
   ═══════════════════════════════════════════════════════════════════ */

/* ─────────────────────────────────────────────────────────────
   Configuração do Firebase.
   Estes valores NÃO são segredo: numa página web eles são
   públicos por definição. Quem protege os dados são as regras
   em firestore.rules, conferidas no servidor do Google.
   ───────────────────────────────────────────────────────────── */
const ADMIN_EMAIL = "gibasolucoes@gmail.com";
const CFG_ARQUIVO = {
  projectId:         "giba-chopeiras",
  appId:             "1:71037864694:web:4180a7ff5977444c7c3ad7",
  apiKey:            "AIzaSyCrO_C06FdhiW8UfIynarN5uB_0NbIY5xE",
  authDomain:        "giba-chopeiras.firebaseapp.com",
  storageBucket:     "giba-chopeiras.firebasestorage.app",
  messagingSenderId: "71037864694"
};

/* Enquanto o arquivo não tiver a configuração, ela pode ser colada no
   próprio aparelho — serve para experimentar com o Firebase de verdade
   sem ter de editar e publicar nada. Fica só neste navegador: para os
   clientes verem, os valores têm de acabar no arquivo. */
function cfgColada(){
  try{ const v = localStorage.getItem("chopeiras.cfg"); return v ? JSON.parse(v) : null; }
  catch(e){ return null; }
}
const CFG_VAZIA = String(CFG_ARQUIVO.apiKey).startsWith("COLE_AQUI");
const CFG = CFG_VAZIA ? (cfgColada() || CFG_ARQUIVO) : CFG_ARQUIVO;
const CONFIGURADO = !String(CFG.apiKey).startsWith("COLE_AQUI");
const USANDO_COLADA = CONFIGURADO && CFG_VAZIA;

/* Aceita o bloco inteiro copiado do console — const firebaseConfig = {…},
   ou o JSON puro. Ninguém devia ter de separar campo por campo. */
function lerConfigColada(t){
  const pega = k => {
    /* a aspa depois do nome é opcional: no JSON a chave vem entre aspas
       ("apiKey": "..."), no JavaScript não (apiKey: "..."). */
    const m = String(t).match(new RegExp(k + "[\"'`]?\\s*[:=]\\s*[\"'`]([^\"'`]+)[\"'`]"));
    return m ? m[1].trim() : "";
  };
  return {
    apiKey:            pega("apiKey"),
    authDomain:        pega("authDomain"),
    projectId:         pega("projectId"),
    storageBucket:     pega("storageBucket"),
    messagingSenderId: pega("messagingSenderId"),
    appId:             pega("appId")
  };
}

function ligarConfigColada(){
  const c = lerConfigColada(document.getElementById("agColar").value);
  const faltam = ["apiKey","authDomain","projectId","appId"].filter(k => !c[k]);
  const aviso = document.getElementById("agColarErro");
  if(faltam.length){
    aviso.style.display = "";
    aviso.innerHTML = "<b>Falta " + faltam.join(", ") + ".</b> Cole o bloco inteiro que o " +
      "console mostra, do <code>{</code> ao <code>}</code>.";
    return;
  }
  try{ localStorage.setItem("chopeiras.cfg", JSON.stringify(c)); }
  catch(e){
    aviso.style.display = "";
    aviso.textContent = "Este navegador não deixou guardar a configuração.";
    return;
  }
  location.reload();
}

function esquecerConfig(){
  if(!confirm("Esquecer a configuração colada e voltar à demonstração?")) return;
  try{ localStorage.removeItem("chopeiras.cfg"); }catch(e){}
  location.reload();
}

let db = null;
/* EU: quem está usando o app agora. Preenchido depois do portão. */
let EU = { uid:null, email:"", nome:"", foto:"", papel:"cliente", clienteId:null, admin:false };

function agMostrar(id){
  const gate=document.getElementById("authGate");
  if(gate){
    if(!gate.contains(document.activeElement))FOCO_ANTES_PORTAO=document.activeElement;
    gate.style.display="flex";bloquearFundoAcesso(true);
  }
  ["agLoading","agLogin","agPendente","agFalha","agSetup","agSDK","agRevalidar"].forEach(k=>{
    const e = document.getElementById(k);
    if(e) e.style.display = (k === id ? "" : "none");
  });
  if(gate&&!gate.contains(document.activeElement))gate.focus({preventScroll:true});
}

function agEntrar(){
  const p = new firebase.auth.GoogleAuthProvider();
  p.setCustomParameters({prompt:"select_account"});
  firebase.auth().signInWithPopup(p).catch(e=>{
    const erro = document.getElementById("agErro");
    erro.style.display = "";
    erro.textContent = "Não deu para entrar. " + (e && e.message ? e.message : "Tente de novo.");
  });
}
function agSair(){ firebase.auth().signOut().then(()=>location.reload()); }

/* ═══════════════════ GRAVAR SEM DEPENDER DA REDE ═══════════════════
   No Firestore, a promessa de um set/update só resolve quando o
   servidor confirma. Sem internet ela fica pendurada para sempre — e
   como o aplicativo esperava por ela, a tela travava com o botão
   apagado, embora o dado já estivesse gravado no aparelho.

   Este envelope devolve o controlo assim que a gravação entra na fila
   local. A ida ao servidor continua a acontecer sozinha quando a rede
   voltar; o que ficou por sincronizar aparece na faixa do topo.        */

/* A promessa de cada escrita confirma o servidor, não a durabilidade
   local. Guardamos só contagens/avisos por conta nesta sessão de aba:
   nenhum dado de cliente, orçamento, documento ou mensagem de erro. */
let SINCRONIA = {uid:null, pendentes:0, falhas:0, anteriores:false};
let PERSISTENCIA = "verificando";
const SINCRONIAS_DA_ABA=new Map();

function guardarSincronia(estado){
  if(!estado.uid) return;
  try{
    const k = "chopeiras.sincronia." + estado.uid;
    if(estado.pendentes || estado.falhas || estado.anteriores){
      sessionStorage.setItem(k, JSON.stringify({
        pendentes:estado.pendentes, falhas:estado.falhas, anteriores:estado.anteriores
      }));
    } else sessionStorage.removeItem(k);
  }catch(_){}
}

function ativarSincroniaUsuario(uid){
  if(SINCRONIA.uid === uid) return;
  // Ao voltar a uma conta nesta aba, as promessas antigas ainda vivas
  // devem atualizar o mesmo contador, nunca apagar as novas escritas.
  if(uid && SINCRONIAS_DA_ABA.has(uid)){SINCRONIA=SINCRONIAS_DA_ABA.get(uid);pintarRede();return;}
  let anterior = {};
  if(uid){
    try { anterior = JSON.parse(sessionStorage.getItem("chopeiras.sincronia." + uid) || "{}") || {}; }
    catch(_){}
  }
  SINCRONIA = {
    uid:uid,
    pendentes:0,
    falhas:Number.isSafeInteger(anterior.falhas) && anterior.falhas>0 ? anterior.falhas : 0,
    anteriores:!!(anterior.anteriores || anterior.pendentes>0)
  };
  if(uid)SINCRONIAS_DA_ABA.set(uid,SINCRONIA);
  guardarSincronia(SINCRONIA);
  pintarRede();
}

function conferirSincronia(){
  /* Reconhecer aviso não confirma que o servidor recebeu a gravação.
     Só remove o aviso após conferência manual, nunca a fila atual. */
  SINCRONIA.falhas=0;
  SINCRONIA.anteriores=false;
  guardarSincronia(SINCRONIA);
  pintarRede();
}

function seguirSincronia(promessa,confirmar=false){
  const estado = SINCRONIA;
  estado.pendentes++;
  guardarSincronia(estado);
  pintarRede();
  promessa.then(
    () => {
      estado.pendentes = Math.max(0, estado.pendentes - 1);
      guardarSincronia(estado);
      if(estado === SINCRONIA) pintarRede();
    },
    () => {
      estado.pendentes = Math.max(0, estado.pendentes - 1);
      estado.falhas++;
      guardarSincronia(estado);
      if(estado === SINCRONIA){
        pintarRede();
        try{ toast("Uma gravação não foi confirmada. Confira o aviso no topo.", "err"); }catch(_){}
      }
    }
  );
  return confirmar?promessa:Promise.resolve();
}

/* Mesma cara do Firestore, mas as escritas não esperam a rede. */
function semEsperarRede(fs){
  const refs=new WeakMap();
  const doc = d => {
    const ref={
    id: d.id,
    get:    (...a) => d.get(...a),
    set:    v   => seguirSincronia(d.set(v)),
    update: v   => seguirSincronia(d.update(v)),
    delete: ()  => seguirSincronia(d.delete())
    };
    refs.set(ref,d);return ref;
  };
  return {
    _fs: fs,
    // Uma transação financeira aguarda confirmação; não entra na fila otimista.
    runTransaction:(fn,acompanhar=false)=>{
      const p=fs.runTransaction(tx=>fn({
        get:ref=>tx.get(refs.get(ref)),
        update:(ref,v)=>tx.update(refs.get(ref),v),
        set:(ref,v)=>tx.set(refs.get(ref),v),
        delete:ref=>tx.delete(refs.get(ref))
      }));
      return acompanhar?seguirSincronia(p,true):p;
    },
    loteConfirmado(){
      const lote=fs.batch();
      return {set:(ref,v)=>lote.set(refs.get(ref),v),commit:()=>seguirSincronia(lote.commit(),true)};
    },
    aguardarGravacoes:()=>fs.waitForPendingWrites(),
    collection(nome){
      const col = fs.collection(nome);
      return {
        doc: id => doc(id ? col.doc(id) : col.doc()),
        add: v => { const d = col.doc(); return seguirSincronia(d.set(v)).then(() => ({id: d.id})); },
        get: (...a) => col.get(...a),
        where: (...a) => col.where(...a),
        orderBy: (...a) => col.orderBy(...a)
      };
    }
  };
}

/* Faixa persistente: envio, falha e recarga com escrita pendente são
   estados diferentes, mesmo se a rede voltar ou um toast desaparecer. */
function pintarRede(){
  const f = document.getElementById("faixaRede");
  if(!f) return;
  const fora = !navigator.onLine;
  const {pendentes:n, falhas, anteriores} = SINCRONIA;
  if(!fora && !n && !falhas && !anteriores){ f.style.display = "none"; f.replaceChildren(); return; }
  f.style.display = "block";
  f.className = falhas || anteriores ? "falha" : fora ? "fora" : "sinc";
  const textos=[];
  if(fora) textos.push("Sem internet.");
  if(n) textos.push(n + (n===1 ? " alteração aguarda" : " alterações aguardam") + " confirmação do servidor.");
  if(fora && PERSISTENCIA !== "ok") textos.push("Armazenamento offline não confirmado. Mantenha o aplicativo aberto.");
  if(falhas) textos.push(falhas + (falhas===1 ? " gravação não foi confirmada." : " gravações não foram confirmadas."));
  if(anteriores) textos.push("Havia alteração sem confirmação ao recarregar esta aba.");
  if(falhas || anteriores) textos.push("Confira o registro antes de repetir a operação.");
  const span=document.createElement("span");
  span.setAttribute("role","status");
  span.setAttribute("aria-live","polite");
  span.textContent=textos.join(" ");
  f.replaceChildren(span);
  if(falhas || anteriores){
    const btn=document.createElement("button");
    btn.type="button"; btn.className="btn sm";
    btn.textContent="Já conferi";
    btn.onclick=conferirSincronia;
    f.appendChild(btn);
  }
}
window.addEventListener("online",  pintarRede);
window.addEventListener("offline", pintarRede);

/* ═══════════════════ VERSÃO E ATUALIZAÇÃO ═══════════════════
   O número no rodapé é lido da cache do service worker, e não escrito à
   mão: escrito à mão ele diverge — e foi o que aconteceu, com a página
   a dizer 5 enquanto o service worker já ia no 6. Quem olha o rodapé
   precisa de saber qual versão o aparelho tem de facto.              */

function mostrarVersao(){
  // O rodapé descreve o HTML que realmente está aberto, e não o maior
  // número de cache (uma versão nova ainda pode estar aguardando).
}
async function aguardarInstalacaoApp(reg){
  if(!reg?.installing)return;
  const worker=reg.installing;
  await new Promise((resolve,reject)=>{
    const t=setTimeout(()=>{limpar();reject(new Error("Instalação ainda não confirmada."));},15000);
    const limpar=()=>{clearTimeout(t);worker.removeEventListener("statechange",mudou);};
    const mudou=()=>{if(worker.state==="installed"||worker.state==="activated"){limpar();resolve();}
      else if(worker.state==="redundant"){limpar();reject(new Error("Nova versão não ficou completa."));}};
    worker.addEventListener("statechange",mudou);mudou();
  });
}
async function ativarAppAguardando(worker){
  const anterior=navigator.serviceWorker.controller;
  return new Promise((resolve,reject)=>{
    const canal=new MessageChannel();
    let t;
    const limpar=()=>{clearTimeout(t);navigator.serviceWorker.removeEventListener("controllerchange",mudou);canal.port1.close();};
    const mudou=()=>{if(navigator.serviceWorker.controller&&navigator.serviceWorker.controller!==anterior){limpar();resolve(true);}};
    canal.port1.onmessage=e=>{if(e.data?.ok===false){limpar();resolve(false);}};
    navigator.serviceWorker.addEventListener("controllerchange",mudou);
    t=setTimeout(()=>{limpar();reject(new Error("Ativação não confirmada."));},15000);
    try{worker.postMessage({tipo:"ATIVAR_VERSAO"},[canal.port2]);}
    catch(err){limpar();reject(err);}
  });
}
async function procurarAtualizacao(){
  if(!navigator.onLine)return toast("Sem internet agora. A versão disponível foi mantida.","err");
  const conta=typeof chaveCarga==="function"?chaveCarga():null;
  const vigente=()=>conta===null||chaveCarga()===conta;
  const autorizar=()=>vigente()&&(!(typeof autorizarSaidaRascunho==="function")||autorizarSaidaRascunho("Atualizar o aplicativo"));
  const recarregarApp=()=>{if(vigente()){if(typeof limparRascunhoTela==="function")limparRascunhoTela();location.reload();}};
  if(!("serviceWorker" in navigator)){if(autorizar())recarregarApp();else toast("Atualização adiada. Rascunho preservado.","ok");return;}
  toast("Procurando atualização…","");
  try{
    const reg=await navigator.serviceWorker.getRegistration(new URL("./",location.href));
    if(reg){await reg.update();await aguardarInstalacaoApp(reg);}
    const resposta=await fetch("./index.html?verificar="+Date.now(),{cache:"no-store"});
    if(!resposta.ok)throw new Error("Não foi possível consultar a versão.");
    if(!vigente())return;
    if(!autorizar()){toast("Atualização adiada. Rascunho preservado.","ok");return;}
    if(reg?.waiting){
      if(!await ativarAppAguardando(reg.waiting)){if(vigente())toast("Feche outras abas deste aplicativo e tente novamente. Rascunho preservado.","err");return;}
      recarregarApp();
    }else{
      toast("Nenhuma nova versão completa aguardando. Reabrindo a disponível.","ok");recarregarApp();
    }
  }catch(e){if(vigente())toast("Atualização não confirmada. A versão anterior e o rascunho foram mantidos.","err");}
}

let PORTAO_SEQ=0;
let SESSAO_PORTAO=null;
let FOCO_ANTES_PORTAO=null;
let REVALIDACAO_SEQ=0;
function bloquearFundoAcesso(valor){
  for(const el of document.querySelectorAll("header,#tela,.foot,#faixaDemo,#faixaRede,#faixaCarga,#faixaRascunho,#faixaAcesso,#toast,#avisoToast")){
    el.inert=valor;
    if(valor)el.setAttribute("aria-hidden","true");else el.removeAttribute("aria-hidden");
  }
}
function fecharPortao(){
  document.getElementById("authGate").style.display="none";bloquearFundoAcesso(false);
  const foco=FOCO_ANTES_PORTAO;FOCO_ANTES_PORTAO=null;
  if(foco?.isConnected&&foco!==document.body&&!document.getElementById("authGate").contains(foco))foco.focus({preventScroll:true});
  else document.getElementById("tela")?.focus({preventScroll:true});
}
document.addEventListener("keydown",ev=>{
  if(ev.key!=="Tab")return;
  const g=document.getElementById("authGate");
  if(!g||getComputedStyle(g).display==="none")return;
  const alvos=[...g.querySelectorAll("button,input,select,textarea,a[href],[tabindex]")].filter(e=>!e.disabled&&e.tabIndex>=0&&e.getClientRects().length&&getComputedStyle(e).visibility!=="hidden");
  if(!alvos.length){ev.preventDefault();g.focus();return;}
  const i=alvos.indexOf(document.activeElement);
  if(i<0||ev.shiftKey&&i===0||!ev.shiftKey&&i===alvos.length-1){
    ev.preventDefault();alvos[ev.shiftKey?alvos.length-1:0].focus();
  }
});
function avisoAcessoLocal(sessao){
  const f=document.getElementById("faixaAcesso");if(!f)return;
  f.hidden=!(sessao&&sessao.estado==="local");
  f.textContent=f.hidden?"":"Acesso em cache: não foi possível consultar a autorização atual. Ao voltar à internet, a conta será conferida.";
  if(!f.hidden){
    const b=document.createElement("button");b.type="button";b.className="btn sm";b.textContent="Verificar autorização";
    b.onclick=revalidarSessao;f.append(" ",b);
  }
}
function telaRevalidacao(texto,aguardando){
  document.getElementById("authGate").style.display="flex";
  agMostrar("agRevalidar");
  const msg=document.getElementById("agRevalidarMsg"),bt=document.getElementById("agRevalidarBt");
  msg.textContent=texto;bt.disabled=!!aguardando;
  if(aguardando)msg.focus();else bt.focus();
}
function perfilDaSessao(user,d,admin){
  return {uid:user.uid,email:String(user.email||"").toLowerCase(),nome:d.nome||user.displayName||"",
    foto:d.foto||user.photoURL||"",papel:admin?"admin":(d.papel||"cliente"),clienteId:d.clienteId||null,admin};
}
function voltarAoApp(sessao){
  avisoAcessoLocal(sessao);fecharPortao();
}
function marcaRecusaAcesso(uid,recusado){
  if(!uid)return;
  try{const k="chopeiras.acessoRecusado."+encodeURIComponent(uid);
    if(recusado)sessionStorage.setItem(k,"1");else sessionStorage.removeItem(k);
  }catch(_){}
}
function recusaAcessoNestaAba(uid){
  try{return sessionStorage.getItem("chopeiras.acessoRecusado."+encodeURIComponent(uid))==="1";}catch(_){return false;}
}
function invalidarDadosSessao(sessao){
  sessao.estado="revogado";marcaRecusaAcesso(sessao.user.uid,true);
  EU={uid:null,email:"",nome:"",foto:"",papel:"",clienteId:null,admin:false};
  limparCarga();avisoAcessoLocal(sessao);document.getElementById("toast").replaceChildren();document.getElementById("avisoToast")?.replaceChildren();
}
/* Reconexão consulta SOMENTE o perfil da própria sessão. Não passa pelo
   portão de primeiro acesso, não relê convites, não escreve nem readmite.
   Resposta negada não deixa a edição anterior navegável. Resposta incerta
   conserva rascunho em memória, bloqueado até confirmação do mesmo vínculo. */
async function revalidarSessao(){
  const sessao=SESSAO_PORTAO;
  if(!sessao||sessao.seq!==PORTAO_SEQ||sessao.estado==="consultando")return;
  const atual=firebase.auth().currentUser;
  if(!atual||atual.uid!==sessao.user.uid)return;
  const anterior=sessao.estado, tentativa=++REVALIDACAO_SEQ;
  const vigente=()=>SESSAO_PORTAO===sessao&&sessao.seq===PORTAO_SEQ&&tentativa===REVALIDACAO_SEQ&&
    firebase.auth().currentUser?.uid===sessao.user.uid;
  sessao.estado="consultando";
  telaRevalidacao("Conferindo o acesso no servidor. Seu formulário permanece nesta aba.",true);
  let timer;
  try{
    const s=await Promise.race([db.collection("usuarios").doc(atual.uid).get({source:"server"}),
      new Promise((_,rej)=>{timer=setTimeout(()=>rej(Object.assign(new Error("Consulta demorada"),{code:"deadline-exceeded"})),15000);})]);
    if(!vigente())return;
    if(!usuarioPortaoConfirmado(s)||!s.metadata||s.metadata.fromCache!==false)throw new Error("Acesso não confirmado.");
    const d=s.exists?s.data():null;
    if(!usuarioAtivoPortao(d,sessao.admin)){
      invalidarDadosSessao(sessao);
      telaRevalidacao(d?.bloqueado===true?"Acesso bloqueado no servidor. O formulário anterior foi encerrado para proteger os dados. Fale com o Giba.":"Acesso não liberado no servidor. Dados anteriores foram ocultados; fale com o Giba.",false);
      return;
    }
    const novo=perfilDaSessao(atual,d,sessao.admin);
    const mudou=EU.uid!==novo.uid||EU.clienteId!==novo.clienteId||EU.admin!==novo.admin||EU.papel!==novo.papel;
    if(mudou){limparCarga();EU=novo;await iniciar();}
    else {EU=novo;}
    if(!vigente())return;
    sessao.estado="confirmado";marcaRecusaAcesso(atual.uid,false);voltarAoApp(sessao);
    if(mudou)toast("Vínculo confirmado. O cadastro anterior e seu rascunho foram encerrados.","ok");
  }catch(e){
    if(!vigente())return;
    const codigo=String(e?.code||"").split("/").pop();
    if(["permission-denied","unauthenticated"].includes(codigo)){
      invalidarDadosSessao(sessao);
      telaRevalidacao("Servidor não autorizou esta consulta. Dados anteriores foram ocultados. Confira o acesso com o Giba.",false);
    }else if(!navigator.onLine&&falhaRedePortao(e)&&["local","confirmado"].includes(anterior)&&EU.uid===atual.uid){
      // Voltou a ficar realmente offline sem resposta de recusa: continua
      // só na sessão anteriormente aberta, com limitação explícita.
      sessao.estado="local";voltarAoApp(sessao);
    }else{
      sessao.estado=anterior==="revogado"?"revogado":"incerto";
      telaRevalidacao("Não foi possível confirmar o acesso no servidor. Seu formulário, se ainda existir, está preservado mas bloqueado nesta aba. Tente novamente.",false);
    }
  }finally{clearTimeout(timer);}
}
window.addEventListener("online",()=>{if(SESSAO_PORTAO)revalidarSessao();});
const QUER_DEMO = /[?&]demo\b/.test(location.search);

bloquearFundoAcesso(true);
if(!CONFIGURADO || QUER_DEMO){
  /* Sem Firebase o aplicativo não teria o que mostrar. Em vez de uma
     página de instruções e mais nada, ele abre em demonstração — e as
     instruções ficam a um toque, no rodapé da faixa. */
  document.getElementById("agDominio").textContent =
    "Domínio desta página:\n" + location.origin;
  window.addEventListener("DOMContentLoaded", () => {
    try{ ligarDemo(); }
    catch(e){ agMostrar("agSetup"); }
  });
} else if(typeof firebase==="undefined"||typeof firebase.initializeApp!=="function"||typeof firebase.firestore!=="function"||typeof firebase.auth!=="function"){
  agMostrar("agSDK");
} else {
  try{
  firebase.initializeApp(CFG);
  const fs = firebase.firestore();
  fs.enablePersistence({synchronizeTabs:true}).then(()=>{PERSISTENCIA="ok";pintarRede();},()=>{PERSISTENCIA="indisponivel";pintarRede();});
  db = semEsperarRede(fs);
  pintarRede();

  firebase.auth().onAuthStateChanged(function(user){
    const seq=++PORTAO_SEQ;
    SESSAO_PORTAO=null;REVALIDACAO_SEQ++;avisoAcessoLocal(null);bloquearFundoAcesso(false);
    document.getElementById("authGate").style.display="flex";
    if(typeof EU!=="undefined")EU={uid:null,email:"",nome:"",foto:"",papel:"",clienteId:null,admin:false};
    if(typeof limparCarga==="function") limparCarga();
    ativarSincroniaUsuario(user ? user.uid : null);
    if(!user){ agMostrar("agLogin"); return; }
    agMostrar("agLoading");
    portao(user,seq);
  });
  }catch(_){agMostrar("agFalha");}
}

/* O portão decide identidade e acesso. Permissão de acesso nunca é
   concedida a partir de escrita otimista nem de convite em cache. */
function usuarioPortaoConfirmado(s){
  return !!s&&!(s.metadata&&(s.metadata.fromCache||s.metadata.hasPendingWrites));
}
function usuarioAtivoPortao(d,admin){return !!d&&(admin||d.ativo===true&&d.bloqueado!==true);}
function falhaRedePortao(e){
  const codigo=String(e?.code||"").split("/").pop();
  return ["unavailable","deadline-exceeded"].includes(codigo)||(!navigator.onLine&&!["permission-denied","unauthenticated"].includes(codigo));
}
async function admitirUsuarioPortao(user,email,admin,ref,vigente){
  if(typeof db.runTransaction!=="function")throw new Error("Transação de acesso indisponível.");
  const banco=db;
  await banco.runTransaction(async tx=>{
    const s=await tx.get(ref);
    if(!vigente())throw new Error("Conta mudou.");
    if(!usuarioPortaoConfirmado(s))throw new Error("Consulta de usuário não confirmada.");
    const d=s.exists?s.data():null;
    // Conta existente ativa ou bloqueada não muda com um convite.
    if(d&&(admin||d.ativo===true||d.bloqueado===true))return;
    if(d&&(d.papel!=="cliente"||String(d.email||"").toLowerCase()!==email))return;
    let cv=null;
    if(!admin){
      const convite=await tx.get(banco.collection("convites").doc(email));
      if(!vigente()||!usuarioPortaoConfirmado(convite))throw new Error("Consulta de convite não confirmada.");
      if(convite.exists){
        cv=convite.data();
        if(typeof cv?.clienteId!=="string"||!cv.clienteId.trim())throw new Error("Convite sem empresa confirmada.");
      }
    }
    if(!vigente())throw new Error("Conta mudou.");
    if(!d){
      tx.set(ref,{nome:user.displayName||"",email,foto:user.photoURL||"",papel:"cliente",
        ativo:!!cv,clienteId:cv?cv.clienteId:null,
        criadoEm:firebase.firestore.FieldValue.serverTimestamp(),
        ultimoAcesso:firebase.firestore.FieldValue.serverTimestamp()});
      return;
    }
    // Convite não transfere um vínculo pendente que já aponta para outra
    // empresa. Não consome o convite: as regras atuais não permitem.
    if(cv&&(!d.clienteId||d.clienteId===cv.clienteId))
      tx.update(ref,{ativo:true,clienteId:cv.clienteId,ultimoAcesso:firebase.firestore.FieldValue.serverTimestamp()});
  },true);
}
async function portao(user,seq=PORTAO_SEQ){
  const email=String(user?.email||"").toLowerCase(),admin=email===ADMIN_EMAIL.toLowerCase();
  const vigente=()=>seq===PORTAO_SEQ;
  try{
    if(!user?.uid||!email)throw new Error("Identidade do acesso não disponível.");
    const ref=db.collection("usuarios").doc(user.uid);
    let snap,local=false;
    try{
      snap=await ref.get({source:"server"});
      if(!usuarioPortaoConfirmado(snap))throw new Error("Consulta de usuário não confirmada.");
    }catch(e){
      // Somente acesso já confirmado anteriormente pode usar dados em
      // cache quando a rede falha. Nunca criar/liberar usuário offline.
      if(!falhaRedePortao(e))throw e;
      snap=await ref.get({source:"cache"});
      if(recusaAcessoNestaAba(user.uid)||!snap.exists||snap.metadata?.hasPendingWrites||!usuarioAtivoPortao(snap.data(),admin))throw e;
      local=true;
    }
    if(!vigente())return;
    const d0=snap.exists?snap.data():null;
    if(!local&&!recusaAcessoNestaAba(user.uid)&&(!d0||(!admin&&d0.ativo!==true&&d0.bloqueado!==true))){
      try{await admitirUsuarioPortao(user,email,admin,ref,vigente);}
      catch(e){
        // Resposta perdida não autoriza assumir liberação. Uma nova
        // consulta ao servidor prova o estado atual, sem repetir a escrita.
        if(!vigente())return;
        try{
          const confirmado=await ref.get({source:"server"});
          if(!usuarioPortaoConfirmado(confirmado)||!confirmado.exists||!usuarioAtivoPortao(confirmado.data(),admin))throw e;
          snap=confirmado;
        }catch(_){throw e;}
      }
      if(!vigente())return;
      snap=await ref.get({source:"server"});
      if(!usuarioPortaoConfirmado(snap)||!snap.exists)throw new Error("Acesso não confirmado no servidor.");
    }
    if(!vigente())return;
    const d=snap.data()||{};
    if(usuarioAtivoPortao(d,admin)){
      EU=perfilDaSessao(user,d,admin);
      SESSAO_PORTAO={user,seq,admin,estado:local?"local":"confirmado"};
      if(!local)marcaRecusaAcesso(user.uid,false);
      voltarAoApp(SESSAO_PORTAO);
      iniciar().then(()=>{if(local&&navigator.onLine&&vigente()&&SESSAO_PORTAO?.estado==="local")revalidarSessao();});
      // Último acesso é metadado, não permissão. Atualização online não
      // muda empresa, não libera conta e não usa fila otimista.
      if(!local&&d0&&usuarioAtivoPortao(d0,admin)&&typeof db.runTransaction==="function"){
        db.runTransaction(async tx=>{
          const atual=await tx.get(ref);
          if(vigente()&&usuarioPortaoConfirmado(atual)&&atual.exists&&usuarioAtivoPortao(atual.data(),admin))
            tx.update(ref,{ultimoAcesso:firebase.firestore.FieldValue.serverTimestamp()});
        }).catch(()=>{});
      }
    }else{
      document.getElementById("agEmail").textContent=user.email||"";
      const msg=document.getElementById("agPendenteMsg");
      if(msg)msg.textContent=d.bloqueado===true?"Seu acesso está bloqueado. Fale com o Giba; um convite não desfaz o bloqueio.":
        "Seu acesso ainda não foi liberado. Assim que o Giba aprovar, é só abrir de novo — não precisa cadastrar outra vez.";
      agMostrar("agPendente");
    }
  }catch(_){
    if(vigente())agMostrar("agFalha");
  }
}
