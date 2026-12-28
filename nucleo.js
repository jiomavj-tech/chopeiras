/* ═══════════════════ NÚCLEO ═══════════════════
   As regras que não dependem de tela, de banco nem de rede: validação de
   documento, contas de prazo, soma de orçamento, o texto que o cliente
   lê, o fluxo de status.

   Estão aqui fora por um motivo prático: assim dá para conferi-las no
   Node, em menos de um segundo, sem subir um navegador. Enquanto isso
   custava dois minutos, a conferência era pulada — e foi assim que um
   "else" sem fechar derrubou o aplicativo inteiro sem ninguém notar.

   A regra para mexer aqui: nada neste arquivo pode tocar em document,
   window, db, firebase, nem nas listas globais do aplicativo. Se
   precisar disso, o lugar é o index.html.

   Rodar os testes:  node testes/unidade.js
   ═══════════════════════════════════════════════ */

const esc = s => String(s == null ? "" : s)
  .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
  .replace(/"/g,"&quot;").replace(/'/g,"&#39;");

function soDigitos(s){ return String(s||"").replace(/\D/g,""); }

function cnpjFormatado(v){
  const d = soDigitos(v).slice(0,14);
  if(d.length <= 2) return d;
  if(d.length <= 5) return d.slice(0,2)+"."+d.slice(2);
  if(d.length <= 8) return d.slice(0,2)+"."+d.slice(2,5)+"."+d.slice(5);
  if(d.length <= 12) return d.slice(0,2)+"."+d.slice(2,5)+"."+d.slice(5,8)+"/"+d.slice(8);
  return d.slice(0,2)+"."+d.slice(2,5)+"."+d.slice(5,8)+"/"+d.slice(8,12)+"-"+d.slice(12);
}

function cnpjValido(v){
  const d = soDigitos(v);
  if(d.length !== 14) return false;
  if(/^(\d)\1{13}$/.test(d)) return false;
  const calc = (base, pesos) => {
    let s = 0;
    for(let i=0;i<pesos.length;i++) s += Number(base[i]) * pesos[i];
    const r = s % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const dv1 = calc(d, [5,4,3,2,9,8,7,6,5,4,3,2]);
  if(dv1 !== Number(d[12])) return false;
  const dv2 = calc(d, [6,5,4,3,2,9,8,7,6,5,4,3,2]);
  return dv2 === Number(d[13]);
}

function cpfFormatado(v){
  const d = soDigitos(v).slice(0,11);
  if(d.length <= 3) return d;
  if(d.length <= 6) return d.slice(0,3)+"."+d.slice(3);
  if(d.length <= 9) return d.slice(0,3)+"."+d.slice(3,6)+"."+d.slice(6);
  return d.slice(0,3)+"."+d.slice(3,6)+"."+d.slice(6,9)+"-"+d.slice(9);
}

function cpfValido(v){
  const d = soDigitos(v);
  if(d.length !== 11) return false;
  if(/^(\d)\1{10}$/.test(d)) return false;
  const calc = (base, pos1, pos2) => {
    let s = 0;
    for(let i=0;i<pos1;i++) s += Number(base[i]) * (pos1+1-i);
    const r = s % 11;
    const dv = r < 2 ? 0 : 11 - r;
    return dv === Number(base[pos2]);
  };
  return calc(d, 9, 9) && calc(d, 10, 10);
}

function soWhats(v){
  const bruto=String(v??"").trim();
  // Não junta ramal, dois contatos ou texto em um destino diferente.
  if(!/^\+?[0-9() .-]+$/.test(bruto)||!bruto)return "";
  const d=soDigitos(bruto),brasil=n=>/^[1-9][0-9]{9,10}$/.test(n);
  if(bruto.startsWith("+")){
    if(d.startsWith("55"))return brasil(d.slice(2))?d:"";
    return /^[1-9][0-9]{6,14}$/.test(d)?d:"";
  }
  if(brasil(d))return "55"+d;
  return d.startsWith("55")&&brasil(d.slice(2))?d:"";
}

function ordenar(lista){
  const t = o => {
    const v = o.atualizadoEm || o.abertoEm;
    return v && v.toDate ? v.toDate().getTime() : 0;
  };
  return lista.sort((a,b) => t(b) - t(a));
}

function componenteVazio(){
  return {tipo:"", marca:"", modelo:"", serie:"", spec:"", obs:""};
}

function componentePreenchido(x){
  return !!(x && (x.tipo || x.marca || x.modelo || x.serie || x.spec || x.obs));
}

function resumoComponente(x){
  return [x.marca, x.modelo, x.serie ? "série " + x.serie : "", x.spec]
    .map(v => String(v??"").trim()).filter(Boolean).join(" · ") || "—";
}

/* Comparação de registros, não afirmação de troca física. A primeira
   ocorrência de um tipo não identifica uma peça quando há várias. */
const CAMPOS_REGISTRO_COMPONENTE=["tipo","marca","modelo","serie","spec","obs"];
function chaveComponente(c,campos=CAMPOS_REGISTRO_COMPONENTE){
  return JSON.stringify(campos.map(k=>String(c?.[k]??"").trim()));
}
function resumoRegistroComponente(c){
  if(!c)return "";
  const resumo=resumoComponente(c),obs=String(c.obs??"").trim();
  return resumo+(obs?" · Obs: "+obs:"");
}
function compararComponentes(anteriores,atuais){
  const antes=(Array.isArray(anteriores)?anteriores:[]).filter(Boolean);
  const depois=(Array.isArray(atuais)?atuais:[]).filter(Boolean);
  const usados=new Set(),pares=depois.map(n=>({novo:n,antes:null,estado:"acrescentado"}));
  const casar=(i,j,estado)=>{usados.add(j);pares[i].antes=antes[j];pares[i].estado=estado;};
  // Igualdade exata é multiconjunto: duas linhas iguais contam duas vezes.
  pares.forEach((p,i)=>{
    const j=antes.findIndex((x,j)=>!usados.has(j)&&chaveComponente(x)===chaveComponente(p.novo));
    if(j>=0)casar(i,j,"igual");
  });
  // Identificação técnica igual (inclusive série, se informada).
  const tecnicos=CAMPOS_REGISTRO_COMPONENTE.filter(k=>k!=="obs");
  pares.forEach((p,i)=>{
    if(p.antes)return;
    const chave=chaveComponente(p.novo,tecnicos);
    const js=antes.map((x,j)=>({x,j})).filter(({x,j})=>!usados.has(j)&&chaveComponente(x,tecnicos)===chave);
    const ns=pares.filter(q=>!q.antes&&chaveComponente(q.novo,tecnicos)===chave);
    if(js.length===1 && ns.length===1)casar(i,js[0].j,"revisado");
  });
  // Série declarada, única dos dois lados, permite comparar dados
  // do mesmo registro sem alegar que houve substituição física.
  const serie=x=>String(x?.serie??"").trim();
  pares.forEach((p,i)=>{
    const serial=serie(p.novo);
    if(p.antes || estadoInformacao(serial)!=="informado" || /^(?:s\/?n|sem n[uú]mero|sem s[eé]rie)$/i.test(serial))return;
    const coincide=x=>String(x.tipo||"")===String(p.novo.tipo||"")&&serie(x)===serie(p.novo);
    const js=antes.map((x,j)=>({x,j})).filter(({x,j})=>!usados.has(j)&&coincide(x));
    const ns=pares.filter(q=>!q.antes&&coincide(q.novo));
    if(js.length===1 && ns.length===1 && antes.filter(coincide).length===1 && depois.filter(coincide).length===1)
      casar(i,js[0].j,"revisado");
  });
  // Sem correspondência inequívoca, nem mesmo tipo único prova troca.
  return {atuais:pares,retirados:antes.filter((_,j)=>!usados.has(j))};
}
function mudancasComponentes(anteriores,atuais){
  const c=compararComponentes(anteriores,atuais);
  return [
    ...c.atuais.filter(x=>x.estado!=="igual").map(x=>({tipo:x.novo.tipo,
      natureza:x.estado==="revisado"?"Dados do registro revistos":"Registro acrescentado",
      antes:x.antes?resumoRegistroComponente(x.antes):"(não constava)",
      depois:resumoRegistroComponente(x.novo)})),
    ...c.retirados.map(x=>({tipo:x.tipo,natureza:"Registro retirado da ficha",antes:resumoRegistroComponente(x),depois:"(não consta na ficha atual)"}))
  ];
}

function acharPorTipo(lista, tipo){
  return (lista || []).find(x => (x.tipo || "") === tipo);
}

const STATUS = [
  {id:"aberto",           rot:"Chamado aberto",       pill:"cold", cli:"Recebemos o seu chamado. Em breve combinamos a recolha."},
  {id:"recolha_agendada", rot:"Recolha agendada",     pill:"cold", cli:"A recolha está agendada."},
  {id:"recebido",         rot:"Recebido na oficina",  pill:"",     cli:"A chopeira chegou na oficina."},
  {id:"em_teste",         rot:"Em teste",             pill:"",     cli:"Estamos testando para achar o problema."},
  {id:"em_manutencao",    rot:"Em manutenção",        pill:"",     cli:"O conserto está em andamento."},
  {id:"aguardando_peca",  rot:"Aguardando peça",      pill:"pend", cli:"O serviço está parado esperando peça."},
  {id:"orcamento_enviado",   rot:"Aguardando aprovação",  pill:"orc", cli:"O orçamento está no aplicativo, esperando a sua resposta."},
  {id:"orcamento_aprovado",  rot:"Orçamento aprovado",   pill:"ok",  cli:"Orçamento aprovado. O serviço segue."},
  {id:"orcamento_reprovado", rot:"Orçamento não aprovado", pill:"dg", cli:"O orçamento não foi aprovado. Combinamos a devolução."},
  {id:"concluido",        rot:"Manutenção concluída", pill:"ok",   cli:"O serviço está pronto."},
  {id:"entrega_agendada", rot:"Entrega agendada",     pill:"ok",   cli:"A entrega está agendada."},
  {id:"saiu_pra_entrega", rot:"Saiu para entrega",    pill:"ok",   cli:"Sua chopeira saiu para entrega!"},
  {id:"entregue",         rot:"Entregue",             pill:"ok",   cli:"Chopeira entregue. Obrigado!"},
  {id:"cancelado",        rot:"Cancelado",            pill:"dg",   cli:"O chamado foi cancelado."}
];

/* As etapas agrupadas por momento do serviço. Estavam escritas à mão em
   cinco sítios, e uma lista dessas esquecida num deles é o defeito que
   ninguém vê: a chopeira some da tela e não há erro nenhum a explicar. */
const ETAPAS = {
  aBuscar:   ["aberto", "recolha_agendada"],
  aEntregar: ["concluido", "entrega_agendada", "saiu_pra_entrega"],
  naEntrega: ["entrega_agendada", "saiu_pra_entrega", "entregue"],
  fechando:  ["concluido", "entregue"]
};

/* O número de quem se avisa: o WhatsApp, e o telefone como reserva. */
function whatsDo(quem){
  return quem ? soWhats(quem.whatsapp || quem.telefone) : "";
}

const ABERTOS = ["aberto","recolha_agendada","recebido","em_teste","em_manutencao",
                 "aguardando_peca","orcamento_enviado","orcamento_aprovado",
                 "orcamento_reprovado","concluido","entrega_agendada","saiu_pra_entrega"];

function status(id){return STATUS.find(s=>s.id===id)||{id,rot:"Situação a conferir",pill:"pend",cli:"A situação deste chamado ainda precisa de conferência."};}
function ehAberto(o){return ABERTOS.includes(o?.status);}
function ehEncerrado(o){return o?.status==="entregue"||o?.status==="cancelado";}
function situacaoAConferir(o){return !ehAberto(o)&&!ehEncerrado(o);}
function statusOriginalTexto(v){
  return v===undefined||v===null||v===""?"Não informado":
    typeof v==="string"?v:typeof v==="number"||typeof v==="boolean"?String(v):"Valor não textual";
}

const FLUXO_PADRAO = {
  "aberto": "recolha_agendada",
  "recolha_agendada": "recebido",
  "recebido": "em_teste",
  "em_teste": "em_manutencao",
  "em_manutencao": "concluido",
  "aguardando_peca": "em_manutencao",
  "orcamento_enviado": "orcamento_aprovado",
  "orcamento_aprovado": "concluido",
  "orcamento_reprovado": "cancelado",
  "concluido": "entrega_agendada",
  "entrega_agendada": "saiu_pra_entrega",
  "saiu_pra_entrega": "entregue",
  "entregue": "entregue",
  "cancelado": "cancelado"
};

function proximoStatusSugerido(statusAtual){
  return STATUS.some(s=>s.id===statusAtual)?FLUXO_PADRAO[statusAtual]||null:null;
}

function numeroLaudo(instante=new Date()){
  const dia=hojeAgenda(instante).replace(/-/g,"").slice(2);
  const sufixo = Math.random().toString(36).slice(2,6).toUpperCase();
  return "LAU-" + dia + "-" + sufixo;
}

function numeroOS(instante=new Date()){
  const dia=hojeAgenda(instante).replace(/-/g,"").slice(2);
  const sufixo = Math.random().toString(36).slice(2,6).toUpperCase();
  return "OS-" + dia + "-" + sufixo;
}

function dataCurta(s){
  if(!s) return "";
  const [a,m,d] = String(s).split("-");
  return d ? d + "/" + m + "/" + a.slice(2) : s;
}

function inteiroPrazo(v,vazio=null){
  if(v===null||v===undefined||typeof v==="string"&&v.trim()==="")return vazio;
  if(typeof v!=="number"&&!(typeof v==="string"&&/^\d+$/.test(v.trim())))return null;
  const n=Number(v);return Number.isSafeInteger(n)&&n>=0?n:null;
}
function somaDias(iso,dias){
  const dia=dataCivil(iso),n=inteiroPrazo(dias);
  if(!dia||n===null)return "";
  const d=new Date(dia+"T00:00:00Z");
  d.setUTCDate(d.getUTCDate()+n);
  if(!Number.isFinite(d.valueOf()))return "";
  const final=d.toISOString();
  return /^\d{4}-\d{2}-\d{2}T/.test(final)?final.slice(0,10):"";
}
function dataEnvioOrcamento(v,agora=new Date()){
  try{
    if(v&&typeof v.toDate==="function")v=v.toDate();
    if(typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v))return dataCivil(v)&&v<=dataCivil(agora)?v:"";
    if(typeof v==="string"){
      if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(v)||!dataCivil(v.slice(0,10)))return "";
      v=instanteRegistrado(v);
    }
    return v instanceof Date&&Number.isFinite(v.valueOf())&&v.valueOf()<=agora.valueOf()?dataCivil(v):"";
  }catch(_){return "";}
}
function validoAte(o,agora=new Date()){
  const orc=o?.orcamento,validade=inteiroPrazo(orc?.validadeDias),envio=dataEnvioOrcamento(orc?.enviadoEm,agora);
  return envio&&validade!==null&&validade>0?somaDias(envio,validade):"";
}
function estadoRespostaOrcamento(o,agora=new Date()){
  if(!o?.orcamento)return "sem_orcamento";
  if(o.decisaoCliente!==null&&o.decisaoCliente!==undefined)
    return ["aprovado","reprovado"].includes(o.decisaoCliente?.valor)?"respondido":"decisao_a_conferir";
  if(o.status!=="orcamento_enviado"||orcamentoProtegido(o))return "historico";
  const ate=validoAte(o,agora),d=diasAte(ate,agora);
  return d===null?"validade_a_conferir":d<0?"vencido":"aguardando";
}
/* Classificação operacional comum a painel, lista e recado: validade
   isolada não torna uma proposta incompleta apta para resposta. */
function situacaoOrcamentoOperacional(o,agora=new Date()){
  if(o?.status!=="orcamento_enviado")return "";
  const e=estadoRespostaOrcamento(o,agora);
  return orcamentoConferido(o.orcamento)&&["aguardando","vencido"].includes(e)?e:"conferir";
}
function orcamentoVencido(o){return situacaoOrcamentoOperacional(o)==="vencido";}
function orcamentoPodeEditar(o){return ehAberto(o)&&!ETAPAS.aEntregar.includes(o.status)&&!orcamentoProtegido(o)&&estadoRespostaOrcamento(o)!=="decisao_a_conferir";}
function diasEsperandoResposta(o,agora=new Date()){
  if(!["vencido","aguardando"].includes(situacaoOrcamentoOperacional(o,agora)))return null;
  const d=diasAte(dataEnvioOrcamento(o.orcamento.enviadoEm,agora),agora);return d===null?null:-d;
}

function diasNoStatus(o){
  const h = (Array.isArray(o.historico)?o.historico:[]).filter(x => x?.status === o.status);
  const ult = h[h.length - 1];
  const iso = ult && ult.quando ? ult.quando : "";
  if(!iso) return null;
  const d = diasAte(iso);
  return d === null || d>0 ? null : -d;
}

function dataFalada(iso){
  const t = diaCivilValido(iso)?dataCurta(iso):"";
  return t ? t.slice(0,5) : "";
}

function recadoCliente(o){
  const s = status(o.status) || {};
  let t = s.cli || "";

  const recolha = o.agenda && o.agenda.recolhaPrevista;
  const entrega = o.agenda && o.agenda.entregaPrevista;

  if(o.status === "recolha_agendada"){
    t = diaCivilValido(recolha)?"Passamos para buscar dia " + dataFalada(recolha) + ".":"Recolha agendada; data a conferir.";
  }
  if(o.status === "entrega_agendada"){
    t = diaCivilValido(entrega)?"Levamos de volta dia " + dataFalada(entrega) + ".":"Entrega agendada; data a conferir.";
  }
  if(o.status === "aberto" && diaCivilValido(recolha)){
    t = "Recebemos o seu pedido. Passamos para buscar dia " + dataFalada(recolha) + ".";
  }
  if(o.status==="orcamento_enviado"){
    if(!orcamentoConferido(o.orcamento))return "O orçamento precisa de conferência antes de responder.";
    const estado=estadoRespostaOrcamento(o),prazo=inteiroPrazo(o.orcamento.prazoDias);
    if(estado==="validade_a_conferir"||estado==="decisao_a_conferir")return "O orçamento precisa de conferência antes de responder.";
    if(estado==="respondido"||estado==="historico")return "O registro do orçamento já tem resposta ou situação anterior. Confira o atendimento.";
    if(typeof o.orcamento.total!=="number"||!Number.isFinite(o.orcamento.total)||o.orcamento.total<0)return "Os valores do orçamento precisam de conferência.";
    t="O orçamento ficou em "+reais(o.orcamento.total)+".";
    if(estado==="vencido")return t+" O prazo de resposta venceu.";
    if(prazo!==null&&prazo>0&&somaDias(hojeISO(),prazo))t+=" Fica pronto em "+prazo+" dia"+(prazo===1?"":"s")+" depois que você aprovar.";
    t+=" Responda até "+dataFalada(validoAte(o))+".";
  }
  if(o.status==="orcamento_aprovado"){
    if(o.decisaoCliente?.valor==="aprovado"&&!orcamentoConferido(o.orcamento))return "Aprovação registrada; valores do orçamento precisam de conferência.";
    if(o.decisaoCliente?.valor!=="aprovado")return "O atendimento está com situação de orçamento aprovado. A confirmação do cliente precisa ser conferida.";
    const prazo=inteiroPrazo(o.orcamento?.prazoDias);
    if(prazo!==null&&prazo>0&&somaDias(hojeISO(),prazo))t="Aprovado. Prazo registrado: "+prazo+" dia"+(prazo===1?"":"s")+".";
  }
  if(o.status === "concluido"){
    t = diaCivilValido(entrega) ? "Está pronta. Levamos de volta dia " + dataFalada(entrega) + "."
                : "Está pronta. Vamos combinar a entrega.";
  }
  return t;
}

function proximoPassoCliente(o){
  if(o.status==="orcamento_enviado"){
    const estado=situacaoOrcamentoOperacional(o);
    if(estado==="vencido")return "Este orçamento venceu. Peça um novo para seguir.";
    if(estado==="aguardando")return "Você precisa aprovar ou recusar para eu seguir.";
    if(estado==="conferir")return "Confira o orçamento e a validade antes de responder.";
  }
  return "";
}

const AGENDA_FUSO   = "America/Sao_Paulo";
const DATA_SC_FORMATADOR=new Intl.DateTimeFormat("en-CA",{timeZone:AGENDA_FUSO,year:"numeric",month:"2-digit",day:"2-digit"});

const AGENDA_HORAS  = 2;

function janelaAgenda(data,hora,duracaoMin=AGENDA_HORAS*60){
  const dia=typeof data==="string"?data:"",hm=typeof hora==="string"?hora:"",duracao=inteiroPrazo(duracaoMin);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(dia)||dataCivil(dia)!==dia||!/^\d{2}:\d{2}$/.test(hm)||duracao===null||duracao<1||duracao>1440)return null;
  const [h,m]=hm.split(":").map(Number);
  if(h>23||m>59)return null;
  const fim=new Date(dia+"T"+hm+":00Z");fim.setUTCMinutes(fim.getUTCMinutes()+duracao);
  if(!Number.isFinite(fim.valueOf())||!/^\d{4}-/.test(fim.toISOString()))return null;
  return {inicio:dia+"T"+hm+":00",fim:fim.toISOString().slice(0,19)};
}

function linkAgenda(dados){
  const janela=janelaAgenda(dados.data,dados.hora,dados.duracaoMin);
  if(!janela) return "";
  const cru = s => String(s).replace(/[-:]/g, "");
  return "https://calendar.google.com/calendar/render?action=TEMPLATE" +
    "&text="     + encodeURIComponent(dados.titulo || "") +
    "&dates="    + cru(janela.inicio) + "/" + cru(janela.fim) +
    "&details="  + encodeURIComponent(dados.descricao || "") +
    "&location=" + encodeURIComponent(dados.local || "") +
    "&ctz="      + encodeURIComponent(AGENDA_FUSO);
}

function soLetras(s){
  return (s||"").toLowerCase().replace(/[^0-9a-záàâãéêíóôõúüçñ]/gi, "");
}

function arrumarFrase(t){
  t = (t||"").trim();
  if(!t) return "";
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return /[.!?]$/.test(t) ? t : t + ".";
}

function reais(v){
  return (Number(v) || 0).toLocaleString("pt-BR", {style:"currency", currency:"BRL"});
}

function paraNumero(v){
  const s = String(v == null ? "" : v).trim().replace(/[^\d.,-]/g, "");
  if(!s) return 0;
  if(s.includes(",")) return Number(s.replace(/\./g, "").replace(",", ".")) || 0;
  return Number(s) || 0;
}

/* Entrada financeira explícita: vazio não é zero. */
function decimalCadastro(v,casas){
  if(typeof v!=="string" && typeof v!=="number") return null;
  const txt=String(v).trim();
  if(!txt) return null;
  const simples=new RegExp("^\\d+(?:[.,]\\d{1,"+casas+"})?$");
  const grupo=new RegExp("^\\d{1,3}(?:\\.\\d{3})+,\\d{1,"+casas+"}$");
  const normal=grupo.test(txt)?txt.replace(/\./g,"").replace(",","."):simples.test(txt)?txt.replace(",","."):null;
  if(normal===null) return null;
  const n=Number(normal);
  return Number.isFinite(n) && Number.isSafeInteger(Math.round(n*10**casas))?n:null;
}
function centavosLinha(i){
  if(!i) return null;
  const qtd=decimalCadastro(i.qtd,3),valor=decimalCadastro(i.valorUnit,2);
  if(qtd===null || qtd<=0 || valor===null) return null;
  const cent=(BigInt(Math.round(qtd*1000))*BigInt(Math.round(valor*100))+500n)/1000n;
  return cent<=BigInt(Number.MAX_SAFE_INTEGER)?Number(cent):null;
}
function calcularOrcamento(itens){
  const erros=[],limpos=[];let pecas=0,servico=0;
  for(const [idx,i] of (Array.isArray(itens)?itens:[]).entries()){
    const desc=i && typeof i.descricao==="string"?i.descricao.trim():"";
    const cent=centavosLinha(i);
    if(!desc || !["peca","servico"].includes(i.tipo) || cent===null){
      erros.push("Linha "+(idx+1)+": informe descrição, quantidade positiva (até 3 decimais) e valor não negativo (até 2 decimais).");continue;
    }
    if(i.tipo==="peca") pecas+=cent;else servico+=cent;
    limpos.push({tipo:i.tipo,pecaId:i.pecaId||null,descricao:desc,qtd:decimalCadastro(i.qtd,3),valorUnit:decimalCadastro(i.valorUnit,2)});
  }
  if(!limpos.length && !erros.length) erros.push("O orçamento está vazio.");
  if(!Number.isSafeInteger(pecas) || !Number.isSafeInteger(servico) || !Number.isSafeInteger(pecas+servico))
    erros.push("Total fora do limite de precisão.");
  return {valido:!erros.length,erros,itens:limpos,totalPecas:pecas/100,totalServico:servico/100,total:(pecas+servico)/100};
}
function orcamentoProtegido(o){
  return !!(o && (o.status==="orcamento_aprovado" ||
    o.decisaoCliente?.valor==="aprovado" ||
    (Array.isArray(o.historico) && o.historico.some(x=>x?.status==="orcamento_aprovado"))));
}
function orcamentoConferido(orc){
  if(!orc) return false;
  const soma=calcularOrcamento(orc.itens);
  const bate=(a,b)=>typeof a==="number" && Number.isFinite(a) && Math.abs(a-b)<0.0000001;
  return soma.valido && bate(orc.totalPecas,soma.totalPecas) && bate(orc.totalServico,soma.totalServico) && bate(orc.total,soma.total);
}
function somarOrcamento(itens){
  const soma = t => (itens || []).filter(i => i.tipo === t)
    .reduce((n, i) => n + (Number(i.qtd)||0) * (Number(i.valorUnit)||0), 0);
  const pecas = soma("peca"), servico = soma("servico");
  return {totalPecas: pecas, totalServico: servico, total: pecas + servico};
}

function diaDaOrdem(o){
  return dataCivil(o.dataAtendimento||o.abertoEm);
}

function limparNome(s){
  // Limita bytes UTF-8 sem partir caracteres; extensão e tipo ficam fora.
  const slug=String(s||"documento").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu,"-").replace(/^-+|-+$/g,"");
  const cod=new TextEncoder();let nome="",bytes=0;
  for(const ch of slug){const n=cod.encode(ch).length;if(bytes+n>96)break;nome+=ch;bytes+=n;}
  return nome.replace(/-+$/g,"")||"documento";
}

/* Datas de formulários são civis de Santa Catarina. Instantes de
   histórico usam offset explícito ou Timestamp, nunca o fuso do aparelho.
   Data inválida não ganha dia, horário ou deslocamento por inferência. */
function diaCivilValido(v){
  if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return "";
  const d=new Date(v+"T00:00:00Z");
  return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===v?v:"";
}
function instanteRegistrado(v){
  try{
    if(v&&typeof v.toDate==="function")v=v.toDate();
    if(v instanceof Date)return Number.isFinite(v.valueOf())?v:null;
    if(typeof v!=="string")return null;
    const m=v.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/);
    if(!m||!diaCivilValido(m[1])||+m[2]>23||+m[3]>59||+m[4]>59)return null;
    const d=new Date(v);return Number.isFinite(d.valueOf())?d:null;
  }catch(_){return null;}
}
function dataCivil(valor){
  if(typeof valor==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(valor))return diaCivilValido(valor);
  const d=instanteRegistrado(valor);
  return d?hojeAgenda(d):"";
}
/* Convenção de ordenação apenas para nascimentos históricos cuja fonte
   informa o dia sem hora. O horário não é exibido como atendimento. */
function instanteOrdenacaoDiaSC(dia){
  if(!diaCivilValido(dia))return null;
  const alvo=Date.parse(dia+"T12:00:00Z"),fmt=new Intl.DateTimeFormat("en-CA",{timeZone:AGENDA_FUSO,
    year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
  let ms=alvo;
  for(let i=0;i<4;i++){
    const p=Object.fromEntries(fmt.formatToParts(new Date(ms)).map(x=>[x.type,x.value]));
    const visto=Date.parse(p.year+"-"+p.month+"-"+p.day+"T"+p.hour+":"+p.minute+":"+p.second+"Z");
    if(!Number.isFinite(visto))return null;
    if(visto===alvo)return new Date(ms);
    ms+=alvo-visto;
  }
  return null;
}
function dataAgendaCurta(v){return diaCivilValido(v)?dataCurta(v):"data a conferir";}

function hojeISO(){ return dataCivil(new Date()); }

function diasAte(iso, referencia = new Date()){
  const alvo = dataCivil(iso), hoje = dataCivil(referencia);
  if(!alvo || !hoje) return null;
  return (Date.parse(alvo + "T00:00:00Z") - Date.parse(hoje + "T00:00:00Z")) / 86400000;
}

function dataAgendaPendente(o){
  const a = o.agenda || {};
  if(ETAPAS.aBuscar.includes(o.status)) return a.recolhaPrevista || "";
  if(ETAPAS.aEntregar.includes(o.status)) return a.entregaPrevista || "";
  return "";
}
/* O roteiro é civil de Santa Catarina, mesmo se o navegador estiver
   em outro fuso. Não deduz data nem horário de timestamp legado. */
function hojeAgenda(instante=new Date()){
  try{
    const partes=DATA_SC_FORMATADOR.formatToParts(instante);
    const p=Object.fromEntries(partes.map(x=>[x.type,x.value]));
    return diaCivilValido(p.year+"-"+p.month+"-"+p.day);
  }catch(_){return "";}
}
function agendaPendenteClassificada(o,referencia=hojeAgenda()){
  const acao=ETAPAS.aBuscar.includes(o?.status)?"recolha":ETAPAS.aEntregar.includes(o?.status)?"entrega":"";
  if(!acao)return {acao:"",data:"",original:null,janela:situacaoAConferir(o)?"conferir":"oficina",dias:null};
  const original=o.agenda?.[acao==="recolha"?"recolhaPrevista":"entregaPrevista"];
  if(original===null||original===undefined||original==="")return {acao,data:"",original,janela:"semData",dias:null};
  const data=typeof original==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(original)?dataCivil(original):"";
  if(!data||!referencia)return {acao,data:"",original,janela:"dataInvalida",dias:null};
  const dias=diasAte(data,referencia);
  return {acao,data,original,dias,janela:dias===null?"dataInvalida":dias<0?"atrasados":dias===0?"hoje":dias<=7?"proximos":"alem"};
}

/* Busca textual conservativa: compara termos, mantém os zeros e não
   confunde identificadores com associações de cadastro. */
const normalBusca = v => String(v == null ? "" : v).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const termosBusca = v => normalBusca(v).split(/\s+/).filter(Boolean);
/* Pendências de cadastro, não diagnóstico. Ausente e explicitamente
   desconhecido são diferentes; nenhum valor é inferido da série. */
/* Etiqueta exata, sem remover zeros, acentos ou pontuação. O cliente
   só verifica registros da sua própria empresa, mesmo se tiver cache antigo. */
function resolverEtiqueta(lista,empresa,codigo,admin){
  const key=v=>String(v==null?"":v).trim().toLowerCase();
  if(!empresa || !key(codigo)) return {tipo:"incompleto"};
  const visiveis=lista.filter(c=>admin || c.clienteId===empresa);
  const exatas=visiveis.filter(c=>key(c.codigo)===key(codigo));
  const proprias=exatas.filter(c=>c.clienteId===empresa);
  if(proprias.length>1) return {tipo:"ambigua"};
  if(proprias.length===1) return proprias[0].desativada===true?{tipo:"desativada"}:{tipo:"existente",id:proprias[0].id};
  if(exatas.length) return {tipo:"divergente"};
  if(visiveis.some(c=>Array.isArray(c.componentes) &&
    c.componentes.some(x=>x && key(x.serie)===key(codigo))))
    return {tipo:"serie"};
  return {tipo:"nova"};
}
function estadoInformacao(v){
  const n=normalBusca(v);
  if(!n) return "ausente";
  if(["nao sei","nao informado","nao informada","desconhecido","desconhecida","a conferir","a confirmar","sem dados","sem informacao","-","—","?"].includes(n)) return "desconhecido";
  return "informado";
}
function pendenciasFicha(c){
  const lista=[];
  if(c.provisorio) lista.push({chave:"provisoria",rot:"Cadastro provisório"});
  for(const [chave,rot,v] of [
    ["identificacao","Etiqueta",c.codigo],["identificacao","Marca",c.marca],
    ["identificacao","Modelo",c.modelo],["compressor","Modelo no resumo do compressor",c.compressorModelo],
    ["gas","Gás no resumo do compressor",c.compressorGas]
  ]){
    const estado=estadoInformacao(v);
    if(estado!=="informado") lista.push({chave,rot:rot+(estado==="ausente"?" não informado":" a confirmar"),estado});
  }
  if(!(Array.isArray(c.componentes) && c.componentes.some(x=>x && estadoInformacao(x.tipo)==="informado")))
    lista.push({chave:"componentes",rot:"Sem componente identificado na ficha atual"});
  if(!(c.fotoId || c.thumb || (Array.isArray(c.fotos) && c.fotos.some(Boolean))))
    lista.push({chave:"foto",rot:"Sem referência de foto"});
  return lista;
}

function combinaBusca(consulta,campos){
  const alvos=campos.map(normalBusca);
  return termosBusca(consulta).every(t=>alvos.some(x=>x.includes(t)));
}

/* CSV de consulta local, com delimitador habitual no Brasil.
   Texto começando por sinal de fórmula ou controle é neutralizado;
   o arquivo não inclui documento, telefone, endereço, fotos ou valores. */
function celulaCsv(v){
  const bruto=String(v == null ? "" : v);
  const limpo=bruto.replace(/[\u0000-\u001F\u007F-\u009F]/g," ");
  // Conferir também DEPOIS de remover controles: o primeiro caractere
  // visível pode ser fórmula, ainda que antes houvesse U+0001.
  const formula=/^[\s\uFEFF\u200B-\u200F\u202A-\u202E\u2060-\u206F]*[=+\-@＝＋－＠−]/;
  const perigoso=formula.test(bruto)||formula.test(limpo)||/^[\t\r\n]/.test(bruto);
  return '"' + (perigoso ? "'" : "") + limpo.replace(/"/g,'""') + '"';
}

function csvSemana(linhas,modo="minimo"){
  const conf=modo==="conferencia";
  const cab=conf?["OS","Etiqueta","Cliente","Situação","Etapa","Data prevista","Status original","Janela do roteiro","Data original a conferir","Orçamento","Identificação da OS","Referência interna se número a conferir"]:
    ["OS","Etiqueta","Situação","Etapa","Data prevista","Janela do roteiro","Orçamento","Identificação da OS"];
  const campos=x=>conf?[x.numero,x.etiqueta,x.cliente,x.situacao,x.etapa,x.data,x.statusOriginal,x.janela,x.dataOriginal,x.orcamento,x.identificacao,x.referencia]:
    [x.numero,x.etiqueta,x.situacao,x.etapa,x.data,x.janela,x.orcamento,x.identificacao];
  return "\uFEFF"+[cab,...linhas.map(campos)].map(l=>l.map(celulaCsv).join(";")).join("\r\n")+"\r\n";
}

/* Checklist de inventário, uma linha por ficha; as colunas de pendências
   descrevem o cadastro, não diagnóstico nem inspeção realizada. Dados
   sensíveis não são serializados, mesmo se o objeto trouxer outros campos. */
function csvChecklistFichas(linhas,{clientes=false,series=false}={}){
  const cab=["Etiqueta / patrimônio cadastrado","Situação cadastral","Identificação a conferir",
    "Campos não informados","Campos marcados como desconhecidos","Outras pendências do cadastro","Quantidade de séries de componentes registradas"];
  if(clientes)cab.push("Cliente cadastrado","Referência interna da ficha");
  if(series)cab.push("Séries dos componentes atuais (não são patrimônio)");
  cab.push("Conferido em campo (preencher)","Observação da conferência (preencher)");
  const campos=x=>{
    const p=x.pendencias||[],r=[x.etiqueta,x.situacao,x.identificacao,
      p.filter(y=>y.estado==="ausente").map(y=>y.rot).join(" | "),
      p.filter(y=>y.estado==="desconhecido").map(y=>y.rot).join(" | "),
      p.filter(y=>!y.estado).map(y=>y.rot).join(" | "),x.quantidadeSeries];
    if(clientes)r.push(x.cliente,x.referencia);
    if(series)r.push(x.series);
    return [...r,"",""];
  };
  return "\uFEFF"+[cab,...linhas.map(campos)].map(l=>l.map(celulaCsv).join(";")).join("\r\n")+"\r\n";
}

/* Em Node vira módulo, para os testes; no navegador esta parte não roda
   e tudo continua global, como o resto do aplicativo espera. */
if(typeof module !== "undefined" && module.exports){
  module.exports = {
    ETAPAS,
    whatsDo,
    esc,
    soDigitos,
    cnpjFormatado,
    cnpjValido,
    cpfFormatado,
    cpfValido,
    soWhats,
    ordenar,
    componenteVazio,
    componentePreenchido,
    resumoComponente,
    acharPorTipo,
    chaveComponente,resumoRegistroComponente,compararComponentes,mudancasComponentes,
    STATUS,
    ABERTOS,
    status,
    ehAberto,ehEncerrado,situacaoAConferir,statusOriginalTexto,
    FLUXO_PADRAO,
    proximoStatusSugerido,
    numeroLaudo,
    numeroOS,
    dataCurta,
    somaDias,inteiroPrazo,dataEnvioOrcamento,estadoRespostaOrcamento,situacaoOrcamentoOperacional,orcamentoPodeEditar,
    validoAte,
    orcamentoVencido,
    diasEsperandoResposta,
    diasNoStatus,
    dataFalada,
    recadoCliente,
    proximoPassoCliente,
    AGENDA_FUSO,
    AGENDA_HORAS,
    janelaAgenda,
    linkAgenda,
    soLetras,
    arrumarFrase,
    reais,
    paraNumero,
    somarOrcamento,
    decimalCadastro,centavosLinha,calcularOrcamento,orcamentoProtegido,orcamentoConferido,
    diaDaOrdem,
    limparNome,
    hojeISO,
    dataCivil,diaCivilValido,instanteRegistrado,instanteOrdenacaoDiaSC,dataAgendaCurta,
    dataAgendaPendente,hojeAgenda,agendaPendenteClassificada,
    normalBusca,
    termosBusca,
    combinaBusca,
    estadoInformacao,
    pendenciasFicha,
    resolverEtiqueta,
    celulaCsv,
    csvSemana,
    csvChecklistFichas,
    diasAte
  };
}
