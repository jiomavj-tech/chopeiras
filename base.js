/* ═══════════════════════════════════════════════════════════════════
   BASE

   Atalhos, estado em memória e navegação

   Script clássico, não módulo: o aplicativo tem 147 handlers escritos
   no próprio HTML (onclick="salvarCliente()"), e módulo tem escopo
   próprio — todos parariam de funcionar de uma vez. A ordem de
   carregamento está no index.html.
   ═══════════════════════════════════════════════════════════════════ */

/* ═══════════════════ ferramentas ═══════════════════ */
const $ = id => document.getElementById(id);

let toastTimer = null;
/* Redesenhar a tela inteira a cada tecla apaga a caixa de busca e
   escreve outra igual — e o teclado do telemóvel, que estava ligado à
   primeira, fecha-se. Na prática entrava só a primeira letra e a busca
   ficava inútil justamente nas listas grandes, que são as únicas em que
   ela faz falta. Troca-se só a lista; a caixa fica de pé, com o foco e
   o cursor onde estavam. */
function trocarLista(id, html){
  const alvo = $(id);
  if(alvo) alvo.innerHTML = html;
}

function toast(msg, tipo){
  const t = $("toast");
  t.textContent = msg;
  t.className = tipo || "";
  t.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>{ t.style.display = "none"; }, 3200);
}
function sair(){
  if(window.__demoLoja) return location.reload();
  firebase.auth().signOut().then(() => location.reload());
}

/* O passo a passo do Firebase continua ali, mesmo em demonstração. */
if(typeof USANDO_COLADA !== "undefined" && USANDO_COLADA){
  window.addEventListener("DOMContentLoaded", () => {
    const e = document.getElementById("avisoColada");
    if(e) e.innerHTML = ' · configuração colada neste aparelho ' +
      '(<a href="#" onclick="esquecerConfig();return false;">esquecer</a>)';
  });
}

function verConfiguracao(){
  const g = $("authGate");
  g.style.display = "flex";
  agMostrar("agSetup");
  const s = $("agSetup");
  if(s && !$("btFecharSetup")){
    s.insertAdjacentHTML("beforeend",
      '<div class="btns"><button class="btn" id="btFecharSetup" ' +
      'onclick="document.getElementById(\'authGate\').style.display=\'none\'">Voltar ao app</button></div>');
  }
}

/* ── CNPJ: máscara e conferência dos dois dígitos ── */

/* CPF: formatação e validação */


/* ── telefone só para exibição, sem exigir formato ── */

/* ── foto: reduz na captura, senão não cabe em lugar nenhum ── */
function reduzirImagem(file, lado, qualidade){
  return new Promise((ok, falha)=>{
    const fr = new FileReader();
    fr.onerror = ()=> falha(new Error("não deu para ler a imagem"));
    fr.onload = ()=>{
      const img = new Image();
      img.onerror = ()=> falha(new Error("arquivo não é uma imagem"));
      img.onload = ()=>{
        let {width:w, height:h} = img;
        const maior = Math.max(w, h);
        if(maior > lado){ const f = lado/maior; w = Math.round(w*f); h = Math.round(h*f); }
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        ok(c.toDataURL("image/jpeg", qualidade));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

/* ═══════════════════ estado ═══════════════════ */
let CLIENTES = [], CHOPEIRAS = [], USUARIOS = [], ORDENS = [], PECAS = [];
let VISTA = "chamados";
let editando = null;   // rascunho do formulário aberto

let CARGA={chave:null,estado:"inicial",temDados:false};
let CARGA_SEQ=0;
const chaveCarga = () => JSON.stringify([EU.uid,!!EU.admin,EU.clienteId || null]);

function limparFiltrosIdentidade(){
  window.__buscaChamados="";
  window.__filtroChamados="abertos";
  window.__buscaCho="";window.__filtroFichas="todas";window.__buscaCli="";window.__buscaPec="";
  if(typeof limparFiltrosSemana==="function") limparFiltrosSemana();
}
function limparCarga(){
  CARGA_SEQ++;limparFiltrosIdentidade();
  CARGA={chave:null,estado:"inicial",temDados:false};
  CLIENTES=[];CHOPEIRAS=[];USUARIOS=[];ORDENS=[];PECAS=[];editando=null;
  for(const id of ["tela","nav","sino","quemSou"]){const e=$(id);if(e)e.replaceChildren();}
  pintarCarga();
}

function pintarCarga(){
  const f=$("faixaCarga");
  if(!f) return;
  const e=CARGA.estado;
  const texto=e==="local" ? "Dados disponíveis no aparelho; atualização do servidor não confirmada."
    : e==="falha" ? (CARGA.temDados ? "Não foi possível atualizar. Você está vendo dados anteriores; confira de novo antes de alterar."
                                  : "Não foi possível carregar os dados. Tente novamente.")
    : e==="carregando" && CARGA.temDados ? "Consultando dados…" : "";
  f.textContent=texto;
  f.className=e==="falha" ? "falha" : "";
  f.hidden=!texto;
}

const ABAS_ADMIN = [
  {id:"semana",    rot:"Semana"},
  {id:"chamados",  rot:"Chamados"},
  {id:"chopeiras", rot:"Chopeiras"},
  {id:"clientes",  rot:"Clientes"},
  {id:"pecas",     rot:"Peças"},
  {id:"avulsos",   rot:"Avulsos"},
  {id:"acessos",   rot:"Acessos"}
];
const ABAS_CLIENTE = [
  {id:"chamados",  rot:"Chamados"},
  {id:"chopeiras", rot:"Chopeiras"},
  {id:"empresa",   rot:"Empresa"}
];

async function iniciar(){
  const chave=chaveCarga();
  if(CARGA.chave!==chave) limparCarga();
  $("quemSou").innerHTML = EU.admin
    ? 'Painel do administrador · <b>' + esc(EU.email) + '</b>'
    : esc(EU.nome || EU.email);
  desenharNav();
  await recarregar();
  if(CARGA.chave!==chave || chaveCarga()!==chave) return;
  irPara(EU.admin ? "semana" : "chamados");
}


function desenharNav(){
  const abas = EU.admin ? ABAS_ADMIN : ABAS_CLIENTE;
  $("nav").innerHTML = abas.map(a =>
    '<button id="nav_'+a.id+'" onclick="irPara(\''+a.id+'\')">'+esc(a.rot)+'</button>').join("");
}

function irPara(v){
  if(typeof pararDitado === "function") pararDitado();
  VISTA = v; editando = null;
  (EU.admin ? ABAS_ADMIN : ABAS_CLIENTE).forEach(a=>{
    const b = $("nav_"+a.id);
    if(b) b.className = (a.id === v ? "on" : "");
  });
  desenhar();
  window.scrollTo(0,0);
}

async function recarregar(){
  const chave=chaveCarga();
  if(CARGA.chave!==chave){
    // Também cobre mudança de papel em demonstração, sem recarregar a página.
    CARGA_SEQ++;limparFiltrosIdentidade();
    CLIENTES=[];CHOPEIRAS=[];USUARIOS=[];ORDENS=[];PECAS=[];
    CARGA={chave,estado:"inicial",temDados:false};
  }
  const seq=++CARGA_SEQ;
  const vigente=()=>seq===CARGA_SEQ && chave===chaveCarga() && CARGA.chave===chave;
  const admin=EU.admin, clienteId=EU.clienteId;
  CARGA.estado="carregando";pintarCarga();
  try{
    let clientes=[],chopeiras=[],ordens=[],pecas=[],snapshots=[];
    if(admin){
      const [c,ch,os,pc]=await Promise.all([
        db.collection("clientes").orderBy("nomeFantasia").get(),
        db.collection("chopeiras").orderBy("codigo").get(),
        db.collection("ordens").get(),
        db.collection("pecas").orderBy("descricao").get()
      ]);
      snapshots=[c,ch,os,pc];
      clientes=c.docs.map(d=>({id:d.id,...d.data()}));
      chopeiras=ch.docs.map(d=>({id:d.id,...d.data()}));
      ordens=ordenar(os.docs.map(d=>({id:d.id,...d.data()})));
      pecas=pc.docs.map(d=>({id:d.id,...d.data()}));
    }else if(clienteId){
      const [c,ch,os]=await Promise.all([
        db.collection("clientes").doc(clienteId).get(),
        db.collection("chopeiras").where("clienteId","==",clienteId).get(),
        db.collection("ordens").where("clienteId","==",clienteId).get()
      ]);
      snapshots=[c,ch,os];
      if(c.exists) clientes=[{id:c.id,...c.data()}];
      chopeiras=ch.docs.map(d=>({id:d.id,...d.data()}))
        .sort((a,b)=>String(a.codigo||"").localeCompare(String(b.codigo||""),"pt-BR"));
      ordens=ordenar(os.docs.map(d=>({id:d.id,...d.data()})));
    }
    if(!vigente()) return false;
    // Só troca o conjunto completo após todas as leituras/transformações.
    CLIENTES=clientes;CHOPEIRAS=chopeiras;ORDENS=ordens;PECAS=pecas;
    CARGA.temDados=true;
    CARGA.estado=snapshots.some(x=>x.metadata && (x.metadata.fromCache || x.metadata.hasPendingWrites)) ? "local"
      : snapshots.length && snapshots.every(x=>x.metadata && x.metadata.fromCache===false) ? "servidor" : "carregado";
    pintarCarga();desenharSino();
    return CARGA.estado;
  }catch(_){
    if(!vigente()) return false;
    CARGA.estado="falha";pintarCarga();desenharSino();
    toast("Não foi possível atualizar os dados. Confira o aviso no topo.", "err");
    return false;
  }
}

/* Mais recente primeiro. Ordenado aqui e não no Firestore de propósito:
   um campo de servidor fica vazio por um instante depois de gravar, e
   uma ordem recém-criada sumiria da lista justamente quando importa. */

function nomeCliente(id){
  const c = CLIENTES.find(x=>x.id === id);
  return c ? (c.nomeFantasia || c.razaoSocial || "sem nome") : "—";
}

function desenhar(){
  if(!CARGA.temDados && (CARGA.estado==="falha" || CARGA.estado==="carregando")){
    $("tela").innerHTML=CARGA.estado==="falha"
      ? '<div class="card"><p>Não foi possível carregar o cadastro.</p><button class="btn" onclick="atualizar()">Tentar novamente</button></div>'
      : '<div class="vazio">Carregando…</div>';
    return;
  }
  if(VISTA === "semana")    return telaSemana();
  if(VISTA === "chamados")  return telaChamados();
  if(VISTA === "clientes")  return telaClientes();
  if(VISTA === "pecas")     return telaPecas();
  if(VISTA === "avulsos")   return telaDocumentos();
  if(VISTA === "chopeiras") return telaChopeiras();
  if(VISTA === "acessos")   return telaAcessos();
  if(VISTA === "empresa")   return telaEmpresa();
}
