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

/* Limite local de DOM. Busca e contadores percorrem todos os dados já
   carregados; paginação só decide quais cartões renderizar, não altera
   escopo do servidor e não é usada na exportação. */
const TAM_PAGINA_LISTA=40;
const PAGINAS_LISTAS=new Map();
function paginarLista(vista,chave,total){
  const k=JSON.stringify([chaveCarga(),chave]),anterior=PAGINAS_LISTAS.get(vista);
  const paginas=Math.max(1,Math.ceil(total/TAM_PAGINA_LISTA));
  const pagina=Math.min(paginas,anterior?.chave===k?anterior.pagina:1);
  const p={chave:k,pagina,paginas,total,inicio:(pagina-1)*TAM_PAGINA_LISTA,fim:Math.min(total,pagina*TAM_PAGINA_LISTA)};
  PAGINAS_LISTAS.set(vista,p);
  return p;
}
function controlesPagina(vista,p,local="topo"){
  if(p.paginas<=1)return "";
  const botao=(delta,rot,ativo)=>'<button class="btn sm" data-vista="'+vista+'" data-delta="'+delta+'" onclick="mudarPaginaLista(this.dataset.vista,Number(this.dataset.delta))"'+(ativo?'':' disabled')+'>'+rot+'</button>';
  return '<div class="paginacaoLista" role="group" aria-label="Paginação — '+(local==="topo"?"acima":"abaixo")+'">'+
    '<div class="esc" '+(local==="topo"?'id="resumoPaginaLista" tabindex="-1" role="status"':'')+'>Registros '+(p.inicio+1)+'–'+p.fim+' de '+p.total+' · página '+p.pagina+' de '+p.paginas+'</div>'+
    '<div class="btns">'+botao(-1,"Anterior",p.pagina>1)+botao(1,"Próxima",p.pagina<p.paginas)+'</div></div>';
}
function mudarPaginaLista(vista,delta){
  if(VISTA!==vista||editando||!acessoLiberadoNaTela()||![-1,1].includes(delta))return;
  const p=PAGINAS_LISTAS.get(vista);
  if(!p||p.pagina+delta<1||p.pagina+delta>p.paginas)return;
  p.pagina+=delta;
  if(vista==="semana")trocarLista("listaSemana",corpoSemana());
  else if(vista==="chamados")trocarLista("listaChamados",corpoChamados());
  else if(vista==="chopeiras")trocarLista("listaChopeiras",corpoChopeiras());
  const resumo=$("resumoPaginaLista");
  if(resumo){resumo.focus();resumo.scrollIntoView({block:"nearest"});}
}
function toast(msg, tipo){
  const t = $("toast");
  t.textContent = msg;
  const aviso=$("avisoToast");if(aviso)aviso.textContent=msg;
  t.className = tipo || "";
  t.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>{ t.style.display = "none"; }, 3200);
}
function acessoLiberadoNaTela(){
  const g=$("authGate");
  return !!EU.uid&&!!g&&getComputedStyle(g).display==="none";
}
let MENSAGEM_SEQ=0;
function contextoMensagem(){
  const conta=chaveCarga(),vista=VISTA,tela=editando,seq=CARGA_SEQ,consulta=++MENSAGEM_SEQ;
  $("previaMensagem")?.remove();
  return ()=>EU.admin&&acessoLiberadoNaTela()&&conta===chaveCarga()&&vista===VISTA&&tela===editando&&seq===CARGA_SEQ&&consulta===MENSAGEM_SEQ;
}
function dadosContatoMensagem(c){
  return {id:String(c?.id??""),nome:String(c?.nomeFantasia||c?.razaoSocial||""),contato:String(c?.contato??""),
    whatsapp:String(c?.whatsapp??""),telefone:String(c?.telefone??"")};
}
function origemNumeroMensagem(c){return c?.whatsapp?"WhatsApp informado no cadastro; confira o destinatário.":"Telefone do cadastro; disponibilidade no WhatsApp não confirmada.";}
async function confirmarContatoMensagem(c){
  if(!c||!navigator.onLine)throw new Error("Confirme o contato cadastrado com internet antes de preparar a mensagem.");
  const snap=await db.collection("clientes").doc(c.id).get({source:"server"});
  if(!snap.exists||snap.id!==c.id||snap.metadata?.fromCache||snap.metadata?.hasPendingWrites)
    throw new Error("Contato não confirmado no servidor.");
  const atual={...snap.data(),id:snap.id};
  if(JSON.stringify(dadosContatoMensagem(atual))!==JSON.stringify(dadosContatoMensagem(c)))
    throw new Error("O contato mudou no servidor. Atualize e confira o destinatário; nenhuma mensagem foi aberta.");
  return atual;
}
function previaMensagem({titulo,destinatario,numero,texto,vigente,origem}){
  if(!vigente())return;
  $("previaMensagem")?.remove();
  const foco=document.activeElement,painel=document.createElement("section");
  painel.id="previaMensagem";painel.className="card previaMensagem";painel.setAttribute("aria-label","Prévia da mensagem");painel.tabIndex=-1;
  const el=(tag,t,classe)=>{const e=document.createElement(tag);e.textContent=t;if(classe)e.className=classe;return e;};
  const h=el("h3",titulo),alvo=el("div",destinatario||"Sem destinatário cadastrado","muted");
  const contato=el("div",numero?"Número: +"+numero:"Sem número escolhido","esc");
  const aviso=el("div",(origem||"Confira o conteúdo e o destinatário.")+" Nenhuma mensagem é enviada pelo app automaticamente.","esc");
  const campo=document.createElement("textarea");campo.readOnly=true;campo.value=texto;campo.setAttribute("aria-label","Texto da mensagem para conferir");campo.style.minHeight="170px";
  const controles=document.createElement("div");controles.className="btns";
  const prazo=Date.now()+120000;
  const pode=()=>painel.isConnected&&vigente()&&Date.now()<=prazo;
  const fechar=()=>{painel.remove();if(foco?.isConnected)foco.focus({preventScroll:true});};
  const botao=(rot,fn,pri=false)=>{const b=el("button",rot,"btn"+(pri?" pri":""));b.type="button";
    b.onclick=()=>{if(!pode()){fechar();if(vigente())toast("Prévia antiga ou cadastro alterado. Prepare novamente.","err");return;}void fn();};
    controles.appendChild(b);};
  if(numero)botao("Abrir WhatsApp",()=>{fechar();if(vigente())window.open("https://wa.me/"+numero+"?text="+encodeURIComponent(texto),"_blank","noopener,noreferrer");},true);
  botao("Copiar texto",async()=>{
    try{
      if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(texto);
      else {campo.select();if(!document.execCommand("copy"))throw Error("Cópia indisponível.");}
      if(pode())toast("Texto copiado.","ok");
    }catch(_){if(pode())toast("Não foi possível copiar. Selecione o texto manualmente.","err");}
  });
  if(typeof navigator.share==="function")botao("Compartilhar texto",async()=>{
    try{await navigator.share({title:titulo,text:texto});}
    catch(e){if(pode()&&e?.name!=="AbortError")toast("Não foi possível compartilhar. Nenhuma cópia automática foi feita.","err");}
  });
  const cancelar=el("button","Cancelar prévia","btn");cancelar.type="button";cancelar.onclick=fechar;controles.appendChild(cancelar);
  painel.append(h,alvo,contato,aviso,campo,controles);$("tela").appendChild(painel);painel.focus();
}
function sair(){
  if(!autorizarSaidaRascunho("Sair da conta"))return;
  limparRascunhoTela();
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
      'onclick="fecharConfiguracao()">Voltar ao app</button></div>');
  }
}

function fecharConfiguracao(){if(EU.uid||window.__demoLoja)fecharPortao();}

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
  PAGINAS_LISTAS.clear();
  window.__buscaChamados="";
  window.__filtroChamados="abertos";
  window.__buscaCho="";window.__filtroFichas="todas";window.__buscaCli="";window.__buscaPec="";
  if(typeof limparFiltrosSemana==="function") limparFiltrosSemana();
}
function limparCarga(){
  limparRascunhoTela();
  if(typeof limparRascunhoCliente==="function")limparRascunhoCliente();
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
    : e==="pendente" ? "Dados incluem alterações locais ainda sem confirmação do servidor. Confira antes de repetir."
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
  const consulta=recarregar(),seq=CARGA_SEQ;
  await consulta;
  if(seq!==CARGA_SEQ || CARGA.chave!==chave || chaveCarga()!==chave) return;
  irPara(EU.admin ? "semana" : "chamados");
}


function marcarNav(v){
  for(const a of (EU.admin?ABAS_ADMIN:ABAS_CLIENTE)){const b=$("nav_"+a.id);if(!b)continue;
    b.className=a.id===v?"on":"";if(a.id===v)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");}
}
function desenharNav(){
  const abas = EU.admin ? ABAS_ADMIN : ABAS_CLIENTE;
  $("nav").innerHTML = abas.map(a =>
    '<button id="nav_'+a.id+'" onclick="irPara(\''+a.id+'\')">'+esc(a.rot)+'</button>').join("");marcarNav(VISTA);
}

/* Rascunho apenas em memória. Não grava dados, documentos ou fotos em
   localStorage/sessionStorage; cancela navegação mantendo o formulário. */
let rascunhoTela=null;
function limparRascunhoTela(){rascunhoTela=null;const f=$("faixaRascunho");if(f){f.hidden=true;f.textContent="";}}
function modoRascunhoTela(){
  const e=editando;if(!e)return "";
  if(["novoChamado","chopeira","cliente","peca","componentes","importarChopeiras","orcAvulso","visita"].includes(e.tipo))return e.tipo;
  if(e.tipo==="verOrdem")return e.modo||($("os_status")?"status":"");
  return "";
}
function marcaValorRascunho(v){
  const s=String(v??"");let a=2166136261,b=5381;
  for(let i=0;i<s.length;i++){const n=s.charCodeAt(i);a=Math.imul(a^n,16777619);b=Math.imul(b,33)^n;}
  // Apenas impressão para comparação local, não prova criptográfica.
  return [s.length,a,b];
}
function assinaturaRascunhoTela(){
  const e=editando||{},t=$("tela");
  const campos=t?[...t.querySelectorAll("input,textarea,select")].filter(x=>x.type!=="file"&&x.type!=="hidden").map(x=>[
    x.id,x.name,x.tagName,x.type,x.type==="checkbox"||x.type==="radio"?x.checked:marcaValorRascunho(x.value)
  ]):[];
  // Só contagens/referência booleana: não copiar imagem, conteúdo de
  // documentos ou objetos inteiros do cadastro para acompanhar alterações.
  const tamanhos=[e.fotos?.length||0,!!e.novaFoto,e.itens?.length||0,e.dados?.emailsAutorizados?.length||0,
    e.orc?.itens?.length||0,e.laudo?.componentes?.length||0,e.laudo?.pecas?.length||0,e.dados?.itens?.length||0];
  return JSON.stringify([campos,tamanhos]);
}
function estadoRascunhoTela(){
  const modo=modoRascunhoTela(),conta=chaveCarga();
  if(!modo){rascunhoTela=null;return null;}
  if(!rascunhoTela||rascunhoTela.editor!==editando||rascunhoTela.modo!==modo||rascunhoTela.conta!==conta)
    rascunhoTela={editor:editando,modo,conta,base:assinaturaRascunhoTela(),oculto:false};
  return rascunhoTela;
}
function rascunhoSujo(){
  const r=estadoRascunhoTela();
  return !!(r&&(r.oculto||r.base!==assinaturaRascunhoTela()));
}
function rascunhoEmEnvio(){
  const e=editando;return !!(e&&(e.gravando||e.enviando||e.movendo||e.dados?.gravando||e.servico?.gravando||e.laudo?.gravando||e.orc?.gravando));
}
function pintarRascunhoTela(){
  const f=$("faixaRascunho");if(!f)return;
  const pendente=rascunhoSujo()||rascunhoEmEnvio();
  f.hidden=!pendente;f.textContent=pendente?"Rascunho somente nesta tela. Salve antes de sair ou fechar o aplicativo.":"";
}
function autorizarSaidaRascunho(acao){
  if(!rascunhoSujo()&&!rascunhoEmEnvio())return true;
  const aviso=rascunhoEmEnvio()?"Há uma operação em andamento. Se sair, confira a confirmação ou recibo depois.":"Há alterações não gravadas neste formulário. O rascunho está somente em memória e será descartado se sair.";
  return confirm(acao+"? "+aviso+" Cancelar mantém o formulário.");
}
document.addEventListener("DOMContentLoaded",()=>{
  const t=$("tela");if(!t)return;
  const observar=new MutationObserver(()=>pintarRascunhoTela());
  observar.observe(t,{childList:true,subtree:true});
  // Mudanças que podem repintar e esconder campos (tipo PF/PJ, seleções,
  // foto), sem reter os bytes do arquivo ou dados fora da tela.
  t.addEventListener("change",ev=>{
    const r=estadoRascunhoTela(),el=ev.target;if(!r)return;
    if(el.type==="file"&&el.files?.length)r.oculto=true;
    else if((el.type==="radio"||el.tagName==="SELECT")&&r.base!==assinaturaRascunhoTela())r.oculto=true;
    queueMicrotask(pintarRascunhoTela);
  },true);
  t.addEventListener("input",()=>queueMicrotask(pintarRascunhoTela),true);
  document.addEventListener("click",ev=>{
    const el=ev.target.closest?.("button,a");if(!el)return;
    const cmd=el.getAttribute("onclick")||"",texto=el.textContent.trim();
    // Cancelar/Sair sem gravar já é uma intenção explícita de descarte.
    // Navegar por abas, Voltar ou abrir outro editor é diferente.
    if(/^(Cancelar|Sair sem gravar)/i.test(texto))return;
    if(!(/\birPara\(|\bverChopeiraId\(|\babrirOrdem\(|\beditarChopeira\(|\beditarComponentes\(|\bmontarOrcamento\(|\beditarOrcamento\(|\bnovoLaudo\(|\bmontarLaudoForm\(|\bnovoServico\(|\bmontarServico\(/.test(cmd)||el.closest("#nav")))return;
    if(!autorizarSaidaRascunho("Sair do formulário")){ev.preventDefault();ev.stopImmediatePropagation();}
  },true);
});
function irPara(v){
  limparRascunhoTela();
  if(typeof pararDitado === "function") pararDitado();
  VISTA = v; editando = null;
  marcarNav(v);
  desenhar();
  window.scrollTo(0,0);
}

async function recarregar(){
  const chave=chaveCarga();
  if(CARGA.chave!==chave){
    // Também cobre mudança de papel em demonstração, sem recarregar a página.
    limparCarga();
    CARGA={chave,estado:"inicial",temDados:false};
    $("quemSou").innerHTML=EU.admin?'Painel do administrador · <b>'+esc(EU.email)+'</b>':esc(EU.nome||EU.email);desenharNav();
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
      clientes=c.docs.map(d=>({...d.data(),id:d.id}));
      chopeiras=ch.docs.map(d=>({...d.data(),id:d.id}));
      ordens=ordenar(os.docs.map(d=>({...d.data(),id:d.id})));
      pecas=pc.docs.map(d=>({...d.data(),id:d.id}));
    }else if(clienteId){
      const [c,ch,os]=await Promise.all([
        db.collection("clientes").doc(clienteId).get(),
        db.collection("chopeiras").where("clienteId","==",clienteId).get(),
        db.collection("ordens").where("clienteId","==",clienteId).get()
      ]);
      snapshots=[c,ch,os];
      if(c.exists && c.id===clienteId) clientes=[{...c.data(),id:c.id}];
      chopeiras=ch.docs.map(d=>({...d.data(),id:d.id})).filter(d=>d.clienteId===clienteId)
        .sort((a,b)=>String(a.codigo||"").localeCompare(String(b.codigo||""),"pt-BR"));
      ordens=ordenar(os.docs.map(d=>({...d.data(),id:d.id})).filter(d=>d.clienteId===clienteId));
    }
    if(!vigente()) return false;
    // Só troca o conjunto completo após todas as leituras/transformações.
    CLIENTES=clientes;CHOPEIRAS=chopeiras;ORDENS=ordens;PECAS=pecas;
    CARGA.temDados=true;
    CARGA.estado=snapshots.some(x=>x.metadata?.hasPendingWrites) ? "pendente"
      : snapshots.some(x=>x.metadata?.fromCache) ? "local"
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
