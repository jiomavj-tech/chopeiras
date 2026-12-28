/* ═══════════════════════════════════════════════════════════════════
   SERVICOS

   Serviços executados na máquina, e o ditado por voz

   Script clássico, não módulo: o aplicativo tem 147 handlers escritos
   no próprio HTML (onclick="salvarCliente()"), e módulo tem escopo
   próprio — todos parariam de funcionar de uma vez. A ordem de
   carregamento está no index.html.
   ═══════════════════════════════════════════════════════════════════ */

/* ═══════════════════ SERVIÇOS EXECUTADOS ═══════════════════
   O que foi feito na máquina neste chamado. Nem todo serviço é troca de
   peça: limpeza, ajuste do pressostato, carga de gás e regulagem são a
   maior parte do trabalho e também precisam ficar registados.

   Quando o serviço É uma troca, ele atualiza a ficha da chopeira de
   uma vez — a peça nova entra como atual e a antiga vai para o
   histórico de trocas. Assim não há duas listas a divergir.          */

const SERVICOS_TIPOS = [
  "Limpeza",
  "Higienização",
  "Ajuste do pressostato",
  "Regulagem de temperatura / pressão",
  "Carga de gás",
  "Troca de peça",
  "Solda / reparo",
  "Teste / diagnóstico",
  "Lubrificação",
  "Outro"
];

function montarServico(){
  if(!EU.admin || lerEnvioFicha())return toast("Confira a edição anterior antes de registrar outro serviço.","err");
  editando.modo="servico";
  editando.servico={tipo:"",detalhe:"",comp:componenteVazio(),alvo:null,confirmada:false};
  verOrdem();
}
function maquinaDoServico(o){return CHOPEIRAS.find(x=>x.id===o.chopeiraId && x.clienteId===o.clienteId)||null;}
function mudarTipoServico(v){
  if(editando.servico.gravando)return;
  editando.servico.tipo=v;editando.servico.alvo=null;editando.servico.confirmada=false;verOrdem();
}
function mudarServico(campo,v){if(!editando.servico.gravando)editando.servico[campo]=v;}
function mudarCompServico(campo,v){
  const s=editando.servico;if(s.gravando)return;
  s.comp[campo]=v;s.confirmada=false;
  if($("confTrocaServico"))$("confTrocaServico").checked=false;
  if(campo==="tipo")s.alvo=null;
}
function escolherAlvoServico(v){
  const s=editando.servico;if(s.gravando)return;
  s.alvo=null;s.confirmada=false;
  const c=maquinaDoServico(editando.dados);
  if(v==="novo" && c)s.alvo={modo:"acrescentar"};
  else if(v!=="" && c && /^\d+$/.test(v)){
    const i=Number(v),x=c.componentes?.[i];
    if(x && x.tipo===s.comp.tipo)s.alvo={modo:"substituir",indice:i,registro:JSON.stringify(canonImportacao(x))};
  }
  verOrdem();
}
function opcoesComponenteServico(c,tipo){
  return (Array.isArray(c?.componentes)?c.componentes:[]).map((registro,indice)=>({registro,indice})).filter(x=>x.registro?.tipo===tipo);
}

function formServico(){
  const s = editando.servico;
  const ehTroca = s.tipo === "Troca de peça";
  const c=maquinaDoServico(editando.dados),opcoes=opcoesComponenteServico(c,s.comp.tipo);
  const tipos=[...new Set([...TIPOS_COMPONENTE,...(Array.isArray(c?.componentes)?c.componentes.map(x=>x?.tipo).filter(Boolean):[])])];

  return '<h3>Registrar serviço</h3>' +
    '<label for="srv_tipo">O que foi feito</label>' +
    '<select id="srv_tipo" onchange="mudarTipoServico(this.value)">' +
      '<option value="">— escolha —</option>' +
      SERVICOS_TIPOS.map(t => '<option value="' + esc(t) + '"' +
        (s.tipo === t ? " selected" : "") + '>' + esc(t) + '</option>').join("") +
    '</select>' +

    (ehTroca ?
      '<label for="srv_comp">Qual componente</label>' +
      '<select id="srv_comp" onchange="mudarCompServico(\'tipo\',this.value);verOrdem()">' +
        '<option value="">— escolha —</option>' +
        tipos.map(t => '<option value="' + esc(t) + '"' +
          (s.comp.tipo === t ? " selected" : "") + '>' + esc(t) + '</option>').join("") +
      '</select>' +
      (!c?'<div class="alert red">A OS não possui vínculo válido com equipamento desta empresa. Confira antes de registrar a troca.</div>':'')+
      (c && s.comp.tipo?'<label for="alvoServico">Registro anterior a substituir</label><select id="alvoServico" onchange="escolherAlvoServico(this.value)">'+
        '<option value="">— escolha explicitamente —</option>'+
        opcoes.map(({registro,indice})=>'<option value="'+indice+'"'+(s.alvo?.modo==="substituir" && s.alvo.indice===indice?' selected':'')+'>'+
          'Linha '+(indice+1)+' · '+esc(resumoRegistroComponente(registro))+'</option>').join("")+
        '<option value="novo"'+(s.alvo?.modo==="acrescentar"?' selected':'')+'>Anterior não identificada: acrescentar sem retirar registro</option></select>'+
        '<div class="esc">Só a linha selecionada será substituída. Linhas com dados iguais não identificam fisicamente uma peça.</div>':'')+
      '<div class="lin">' +
        '<div><label>Marca (peça nova)</label><input aria-label="Marca da peça nova" value="' + esc(s.comp.marca) +
          '" oninput="mudarCompServico(\'marca\',this.value)"></div>' +
        '<div><label>Modelo</label><input aria-label="Modelo da peça nova" value="' + esc(s.comp.modelo) +
          '" oninput="mudarCompServico(\'modelo\',this.value)"></div>' +
      '</div>' +
      '<div class="lin">' +
        '<div><label>Número de série</label><input aria-label="Número de série da peça nova" value="' + esc(s.comp.serie) +
          '" oninput="mudarCompServico(\'serie\',this.value)"></div>' +
        '<div><label>Especificação</label><input aria-label="Especificação da peça nova" value="' + esc(s.comp.spec) +
          '" oninput="mudarCompServico(\'spec\',this.value)"></div>' +
      '</div>'
    : '') +

    '<label for="srv_detalhe">Detalhe' + (ehTroca ? " (opcional)" : "") + '</label>' +
    '<textarea id="srv_detalhe" oninput="mudarServico(\'detalhe\',this.value)" placeholder="' +
      esc(ehTroca ? "Motivo da troca, o que a peça velha apresentava…"
                  : "Pressostato ajustado para cortar a 0,9 bar…") + '">' +
      esc(s.detalhe) + '</textarea>' +

    (ehTroca?'<label style="display:flex;align-items:flex-start;gap:8px"><input id="confTrocaServico" type="checkbox" style="width:auto;margin-top:3px" onchange="editando.servico.confirmada=this.checked"'+(s.confirmada?' checked':'')+'>Confirmo que a troca foi realizada e conferi o registro selecionado (ou a ausência de identificação).</label>':'') +
    '<div class="btns">' +
      '<button class="btn pri" id="btServico" onclick="salvarServico()">Registrar</button>' +
      '<button class="btn" onclick="editando.modo=null;verOrdem()">Cancelar</button>' +
    '</div>' +
    '<div class="esc">' +
      (ehTroca ? 'A troca declarada também fica na ficha. Os demais componentes e o histórico original permanecem preservados.'
               : 'Fica no chamado e o cliente vê o que foi feito.') +
    '</div>';
}

async function salvarServico(){
  if(!EU.admin || editando?.modo!=="servico" || editando.servico.gravando || conferindoEnvioFicha)return;
  const tela=editando,o=tela.dados,s=tela.servico,conta=chaveCarga(),chave=chaveEnvioFicha();
  const vigente=()=>editando===tela && chaveCarga()===conta;
  if(lerEnvioFicha(chave))return toast("Confira a edição anterior antes de registrar novamente.","err");
  if(!navigator.onLine && !window.__demoLoja)return toast("Sem internet. Preserve o formulário até voltar a conexão.","err");
  if(!s.tipo)return toast("Escolha o que foi feito.","err");
  const ehTroca=s.tipo==="Troca de peça",c=maquinaDoServico(o);
  const nova=ehTroca?Object.fromEntries(CAMPOS_COMPONENTE.map(([k])=>[k,String(s.comp[k]??"").trim()])):null;
  if(ehTroca && (!c || !nova.tipo))return toast("Confira o vínculo da máquina e o componente.","err");
  if(ehTroca && (!s.alvo || !s.confirmada))return toast("Escolha o registro anterior e confirme a troca realizada.","err");
  if(ehTroca && ![nova.marca,nova.modelo,nova.serie,nova.spec,s.detalhe.trim()].some(Boolean))
    return toast("Registre algum dado da peça nova ou descreva o serviço, sem inventar informações.","err");
  if(!ehTroca && !s.detalhe.trim())return toast("Escreva o que foi feito.","err");
  if(o.servicos!=null && !Array.isArray(o.servicos))return toast("Histórico antigo precisa de conferência manual.","err");
  if(ehTroca && ((c.componentes!=null&&!Array.isArray(c.componentes))||(c.trocas!=null&&!Array.isArray(c.trocas))))
    return toast("Ficha antiga precisa de conferência manual. Nenhum registro foi substituído.","err");
  const componentes=ehTroca?(c.componentes||[]).slice():[],antigos=componentes.slice();
  let anterior=null;
  if(ehTroca && s.alvo.modo==="substituir"){
    const i=s.alvo.indice;anterior=componentes[i];
    if(!anterior || anterior.tipo!==nova.tipo || JSON.stringify(canonImportacao(anterior))!==s.alvo.registro)
      return toast("O registro selecionado mudou. Abra a ficha novamente.","err");
    componentes[i]=nova; // somente a linha explicitamente indicada
  }else if(ehTroca && s.alvo.modo==="acrescentar")componentes.push(nova);
  else if(ehTroca)return toast("Escolha um registro anterior válido.","err");
  const quando=new Date().toISOString(),quem=EU.nome||EU.email||"Giba";
  const registo={quando,quem,tipo:s.tipo,detalhe:s.detalhe.trim(),componente:nova};
  if(ehTroca)registo.substituicao={modo:s.alvo.modo,linha:anterior?s.alvo.indice:null,
    anterior:anterior||null,mesmosDados:!!anterior&&chaveComponente(anterior)===chaveComponente(nova)};
  const mudancaOS={servicos:(o.servicos||[]).concat([registo]),atualizadoEm:firebase.firestore.FieldValue.serverTimestamp()};
  let mudancaMaq=null;
  if(ehTroca){
    mudancaMaq={componentes,trocas:(c.trocas||[]).concat([{
      quando,quem,ordemId:o.id,tipo:nova.tipo,
      natureza:anterior?"Troca declarada do registro selecionado":"Troca declarada; registro anterior não identificado",
      antes:anterior?resumoRegistroComponente(anterior):"(anterior não identificada na ficha)",
      depois:resumoRegistroComponente(nova),
      componenteAntes:anterior||null,componenteDepois:nova
    }])};
    if(!c.fichaOriginal)mudancaMaq.fichaOriginal={quando,quem,itens:antigos.length?antigos:componentes};
  }
  const camposOS=["clienteId","chopeiraId","status","servicos"],camposMaq=["clienteId","codigo","componentes","fichaOriginal","trocas"];
  s.gravando=true;
  const controles=[...$("tela").querySelectorAll("input,textarea,select,button")].map(el=>({el,disabled:el.disabled}));
  controles.forEach(x=>x.el.disabled=true);
  let recibo=null;
  const erro=msg=>Object.assign(new Error(msg),{code:"invalid-argument"});
  try{
    const refOS=db.collection("ordens").doc(o.id),refMaq=ehTroca?db.collection("chopeiras").doc(c.id):null;
    const provaOS=await provaImportacao(o,camposOS),provaMaq=ehTroca?await provaImportacao(c,camposMaq):null;
    const [os,maq]=await Promise.all([refOS.get({source:"server"}),refMaq?refMaq.get({source:"server"}):Promise.resolve(null)]);
    if(!vigente())return;
    const valido=x=>x?.exists && !(x.metadata&&(x.metadata.fromCache||x.metadata.hasPendingWrites));
    if(!valido(os) || await provaImportacao(os.data(),camposOS)!==provaOS)
      throw erro("A OS mudou no servidor. Confira novamente.");
    if(ehTroca && (!valido(maq)||await provaImportacao(maq.data(),camposMaq)!==provaMaq))
      throw erro("A ficha mudou no servidor. Selecione o registro novamente.");
    const campos=["servicos"],antes=await provaImportacao(os.data(),campos),
      depois=await provaImportacao({...os.data(),servicos:mudancaOS.servicos},campos);
    if(!vigente())return;
    recibo={colecao:"ordens",id:refOS.id,campos,antes,depois};
    if(!guardarEnvioFicha(chave,recibo)){recibo=null;throw erro("Não foi possível guardar o recibo. Nenhuma gravação iniciada.");}
    await db.runTransaction(async tx=>{
      const osAtual=await tx.get(refOS),maqAtual=refMaq?await tx.get(refMaq):null;
      if(!vigente() || !osAtual.exists || await provaImportacao(osAtual.data(),camposOS)!==provaOS)
        throw erro("A OS mudou durante o envio. Confira novamente.");
      if(ehTroca && (!maqAtual.exists || maqAtual.data().clienteId!==osAtual.data().clienteId ||
          osAtual.data().chopeiraId!==refMaq.id || await provaImportacao(maqAtual.data(),camposMaq)!==provaMaq))
        throw erro("A máquina ou ficha mudou durante o envio. Confira novamente.");
      if(!vigente())throw erro("Conta ou tela mudou durante o envio.");
      tx.update(refOS,mudancaOS);
      if(refMaq)tx.update(refMaq,mudancaMaq);
    },true);
    retirarEnvioFicha(chave,recibo.id);
    if(!vigente())return;
    await recarregar();
    if(vigente()){
      await abrirOrdem(o.id);
      toast(ehTroca?"Troca declarada confirmada; os demais registros foram preservados.":"Serviço confirmado.","ok");
    }
  }catch(err){
    if(recibo && ["permission-denied","invalid-argument","firestore/permission-denied","firestore/invalid-argument"].includes(err.code))
      retirarEnvioFicha(chave,recibo.id);
    if(vigente()){
      toast((lerEnvioFicha(chave)?"Serviço sem confirmação. Confira o recibo antes de repetir. ":"Não deu para registrar: ")+(err.message||err),"err");
      controles.forEach(x=>x.el.disabled=x.disabled);
      if($("reciboFicha"))$("reciboFicha").innerHTML=avisoEnvioFicha();
    }
  }finally{s.gravando=false;}
}

/* O que já foi feito neste chamado — o cliente também vê. */
function blocoServicos(o){
  if(o.servicos!=null&&!Array.isArray(o.servicos))return '<h3>Serviços executados</h3><div class="alert yel">Histórico de serviços não estruturado. Registro preservado, quantidade e execução a conferir.</div>';
  const lista = o.servicos || [];
  if(!lista.length) return "";
  return '<h3>Serviços executados</h3>' +
    lista.slice().reverse().map(s => !s||typeof s!=="object"?'<div class="itemOrc esc">Registro de serviço incompleto; confira o original.</div>':
      '<div class="itemOrc">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline">' +
          '<b>' + esc(s.tipo) + '</b>' +
          '<span class="esc">' + esc(dataCurta(dataCivil(s.quando))) + '</span>' +
        '</div>' +
        (s.componente ? '<div style="margin-top:2px">' + esc(s.componente.tipo) + ': <b>' +
          esc(resumoComponente(s.componente)) + '</b></div>' : '') +
        (s.substituicao ? '<div class="esc">'+esc(s.substituicao.modo==="substituir"?"Registro anterior selecionado pelo técnico":"Anterior não identificada na ficha; nenhum registro retirado")+'</div>':'') +
        (s.detalhe ? '<div style="font-size:13px;margin-top:2px;white-space:pre-wrap">' +
          esc(s.detalhe) + '</div>' : '') +
      '</div>').join("");
}

function verOrdem(){
  const o=editando?.dados;
  if(!ordemVisivel(o)){ $("tela").innerHTML='<div class="alert yel">Chamado indisponível nesta conta.</div>';return; }
  const s=status(o.status);
  const cho = CHOPEIRAS.find(c => c.id === o.chopeiraId && c.clienteId===o.clienteId);

  const linhaTempo = (Array.isArray(o.historico)?o.historico:[]).slice().reverse().map((h,i) => {
    if(!h||typeof h!=="object")return '<div class="esc">Registro de andamento incompleto; confira o original.</div>';
    const hs = status(h.status);
    return '<div class="passo' + (i===0 ? " agora" : "") + '">' +
      '<div class="bola"><i class="p-' + (hs.pill||"neutro") + '"></i></div>' +
      '<div class="txt"><div class="pt">' + esc(hs.rot) + '</div>' +
        (situacaoAConferir(h)?'<div class="esc">Status original: '+esc(statusOriginalTexto(h.status))+'</div>':'') +
        '<div class="pd">' + esc(quando(h.quando)) + (h.quem ? ' · ' + esc(h.quem) : '') + '</div>' +
        (h.nota ? '<div class="pn">' + esc(h.nota) + '</div>' : '') +
      '</div></div>';
  }).join("");

  const fotos=(Array.isArray(o.fotos)?o.fotos:[]).map((f,i)=>
    '<img id="of_'+i+'" class="foto" style="display:none" alt="Foto '+(i+1)+' do chamado">'+
    '<div class="esc" id="of_aviso_'+i+'" hidden>Foto '+(i+1)+' indisponível; referência preservada.</div>').join("");

  $("tela").innerHTML =
    '<div class="card">' +
      '<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">' +
        '<div style="min-width:0;overflow-wrap:anywhere"><div class="brand" style="letter-spacing:2px">' + esc(o.numero||"OS sem número") + '</div>' + avisoIdentidadeOS(o) +
        '<h2 class="mono" style="font-size:22px">' + esc(o.chopeiraCodigo) + '</h2>' +
        '<div class="muted">' + (cho ? esc([cho.marca, cho.modelo].filter(Boolean).join(" ") ||
          "ficha ainda por completar") : "chopeira não encontrada") +
          (EU.admin ? ' · ' + esc(nomeCliente(o.clienteId)) : '') + '</div></div>' +
        '<span class="pill ' + s.pill + '">' + esc(s.rot) + '</span>' +
      '</div>' +

      '<div id="reciboFicha">'+avisoEnvioFicha()+'</div>' +
      '<div id="avisoLeituraOS" class="alert yel" role="status"'+(editando.avisoLeitura?'':' hidden')+'>'+esc(editando.avisoLeitura||"")+'</div>' +
      (situacaoAConferir(o)?'<div class="alert yel">Situação a conferir. Status original: '+esc(statusOriginalTexto(o.status))+'. Nenhum encerramento ou reabertura foi inferido.</div>':'') +
      (cho && cho.provisorio ? '<div class="alert yel" style="margin-top:12px">' +
        '<b>Cadastro provisório.</b> Esta chopeira foi lançada pelo cliente ao abrir o chamado. ' +
        (EU.admin ? 'Complete a ficha na aba Chopeiras.' : 'O Giba completa a ficha na recolha.') +
        '</div>' : '') +

      '<h3>O que o cliente contou</h3>' +
      '<div style="white-space:pre-wrap">' + esc(o.problemaRelatado || "—") + '</div>' +
      (o.abertoPor && o.abertoPor.nome ? '<div class="esc">por ' + esc(o.abertoPor.nome) +
        ' · ' + esc(quando(o.dataAtendimento||o.abertoEm)) + '</div>' : '') +
      fotos +

      ((o.agenda && (o.agenda.recolhaPrevista || o.agenda.entregaPrevista)) ?
        '<h3>Agenda</h3><div style="display:flex;gap:6px;flex-wrap:wrap">' +
          (o.agenda.recolhaPrevista ? '<span class="pill cold">recolha ' +
            esc(dataAgendaCurta(o.agenda.recolhaPrevista)) + '</span>' : '') +
          (o.agenda.entregaPrevista ? '<span class="pill cold">entrega ' +
            esc(dataAgendaCurta(o.agenda.entregaPrevista)) + '</span>' : '') +
        '</div>' : '') +

      (recadoCliente(o) ? '<div class="alert blu"><b>' + esc(recadoCliente(o)) + '</b>' +
        (proximoPassoCliente(o) ? '<br>' + esc(proximoPassoCliente(o)) : '') + '</div>' : '') +

      blocoOrcamento(o) +
      blocoServicos(o) +
      blocoLaudo(o) +

      '<h3>Andamento</h3>'+(o.historico!=null&&!Array.isArray(o.historico)?'<div class="alert yel">Histórico não estruturado, preservado para conferência.</div>':'')+'<div class="linha">' + linhaTempo + '</div>' +

      (EU.admin
        ? (editando.modo === "orcamento" ? editorOrcamento()
          : editando.modo === "laudo"    ? formLaudo()
          : editando.modo === "servico"  ? formServico()
          : painelAdmin(o))
        : '') +

      '<div class="btns"><button class="btn" onclick="irPara(\'chamados\')">Voltar</button></div>' +
    '</div>';
  carregarFotosOrdem();
}

function painelAdmin(o){
  const seguintes = STATUS.filter(s => s.id !== o.status);
  const proximoSugerido = proximoStatusSugerido(o.status);
  const temOrca = o.orcamento && Object.keys(o.orcamento).length > 1;
  const quantServ=Array.isArray(o.servicos)?o.servicos.filter(s=>s&&typeof s==="object"&&typeof s.tipo==="string"&&s.tipo.trim()).length:0;

  return '<h3>Serviço executado</h3>' +
    '<div class="btns" style="margin-top:0">' +
      '<button class="btn" onclick="montarServico()">+ Registrar serviço</button>' +
      (quantServ
        ? '<span class="muted" style="align-self:center">' + quantServ +
          ' registado' + (quantServ===1?"":"s") + '</span>'
        : '') +
    '</div>' +
    '<div class="esc">Limpeza, ajuste, carga de gás, troca de peça — o que foi feito na máquina.</div>' +

    '<h3>Orçamento</h3>' +
    '<div class="btns" style="margin-top:0">' +
      (orcamentoProtegido(o)?'<span class="esc">Orçamento aprovado, preservado.</span>':!orcamentoPodeEditar(o)?'<span class="esc">Confira a situação da OS antes de montar orçamento.</span>':'<button class="btn" onclick="montarOrcamento()">' +
        (temOrca ? "Editar orçamento" : "Montar o orçamento") + '</button>') +
      (temOrca ? '<span class="muted" style="align-self:center">' +
        'Total registrado: '+esc(valorOrcTexto(o.orcamento.total)) + (orcamentoConferido(o.orcamento)?"":" (a conferir)") + '</span>' : '') +
    '</div>' +

    '<h3>Mover o chamado</h3>' +
    '<label for="os_status">Novo status</label>' +
    '<select id="os_status">' +
      (situacaoAConferir(o)?'<option value="">— conferir antes de escolher —</option>':'') +
      (proximoSugerido ?
        '<option value="' + proximoSugerido + '" style="font-weight:bold;background:#6ba3ff">' +
          esc(status(proximoSugerido).rot) + ' (sugerido)' + '</option>' +
        '<optgroup label="Outros status:">' : '') +
      seguintes.map(s =>
        (s.id === proximoSugerido ? '' :
          '<option value="' + s.id + '">' + esc(s.rot) + '</option>')).join("") +
      (proximoSugerido ? '</optgroup>' : '') +
    '</select>' +
    '<label for="os_nota">Recado para o cliente (opcional)</label>' +
    '<input id="os_nota" placeholder="Compressor testado, o problema é o pressostato">' +
    '<div class="lin">' +
      '<div><label for="os_recolha">Recolha prevista</label><input type="date" id="os_recolha" value="' +
        esc((o.agenda&&o.agenda.recolhaPrevista)||"") + '"></div>' +
      '<div><label for="os_entrega">Entrega prevista</label><input type="date" id="os_entrega" value="' +
        esc((o.agenda&&o.agenda.entregaPrevista)||"") + '"></div>' +
    '</div>' +
    (ETAPAS.naEntrega.includes(o.status) ?
      '<div class="lin">' +
        '<div><label for="os_entrega_real">Data/hora entrega</label><input type="datetime-local" id="os_entrega_real" value="' +
          esc((o.entrega&&o.entrega.quando)||"") + '"></div>' +
        '<div><label for="os_entrega_local">Local entrega</label><input id="os_entrega_local" placeholder="Endereço de entrega" value="' +
          esc((o.entrega&&o.entrega.local)||"") + '"></div>' +
      '</div>' : '') +
    '<div class="btns">' +
      '<button class="btn pri" id="btMover" onclick="moverOrdem()">Registrar mudança</button>' +
      (situacaoAConferir(o)?'<span class="esc">Integrações pausadas até confirmar a situação.</span>':botaoWhats(o)) +
    '</div>' +
    (situacaoAConferir(o)?"":botoesAgendaManual(o)) +
    '<div class="esc">Registrar confirma o status no aplicativo. Agenda e WhatsApp só são acionados pelos botões, após a confirmação.</div>';
}

/* Integrações explícitas e somente com estado confirmado. Não usa
   valores ainda digitados no formulário de mudança. */
function ordemParaIntegracao(id){
  if(!EU.admin || !acessoLiberadoNaTela() || lerEnvioFicha() || editando?.movendo || !navigator.onLine ||
    !CARGA.temDados || !["servidor","carregado"].includes(CARGA.estado)){
    toast("Confirme a alteração e atualize o cadastro antes de usar a integração.","err");return null;
  }
  const o=ordensDaConta().find(x=>x.id===id)||null;
  if(o&&situacaoAConferir(o)){toast("Confira a situação registrada antes de usar a integração.","err");return null;}
  return o;
}
function botoesAgendaManual(o){
  const a=avaliarAgendaDaOrdem(o);
  if(a.invalidos.length)return '<div class="alert yel">Agenda bloqueada: '+esc(a.invalidos.join(" "))+' Nenhum compromisso será alterado ou removido.</div>';
  if(!a.compromissos.length&&!a.removiveis.length)return "";
  return '<h3>Prévia da agenda Google</h3><div class="esc">Horários e duração são escolhas para esta integração, não confirmação do cliente nem atualização do cadastro. Confira a conta Google e conflitos existentes; o app não consulta todos os seus eventos.</div>'+
    a.compromissos.map(c=>'<div class="itemOrc"><b>'+esc(c.chave==="recolha"?"Recolha":"Entrega")+' — '+esc(formatoDataRelatorio(c.data))+'</b>'+
      '<div class="esc">'+esc(c.origem)+'</div>'+
      '<div class="lin"><div><label>Horário '+(c.hora?"registrado":"a escolher")+'</label><input id="agHora_'+c.chave+'" data-dia="'+esc(c.data)+'" type="time" value="'+esc(c.hora)+'" '+(c.hora?'readonly':'')+'></div>'+
      '<div><label>Duração (minutos)</label><input id="agDur_'+c.chave+'" inputmode="numeric" placeholder="'+c.duracaoSugerida+'"></div></div>'+
      '<div class="esc">Sugestão anterior: '+esc(c.hora||c.horaSugerida)+' / '+c.duracaoSugerida+' min. Use sugestões apenas se desejar.</div>'+
      (agendaConfigurada()?'<label><input type="checkbox" id="agRecriar_'+c.chave+'" data-evento="'+esc(o.eventos?.[c.chave]||"")+'"> Autorizar recriação se evento vinculado não existir ou estiver cancelado (confira a conta).</label>':
        '<button class="btn sm" data-id="'+esc(o.id)+'" data-chave="'+esc(c.chave)+'" onclick="abrirAgendaManual(this.dataset.id,this.dataset.chave)">Abrir no Google Agenda</button>')+'</div>').join("")+
    (a.compromissos.length?'<button class="btn sm" onclick="usarSugestoesAgenda()">Usar sugestões de horário/duração</button>':'')+
    (agendaConfigurada()?a.removiveis.map(k=>'<label><input type="checkbox" id="agRemover_'+k+'" data-evento="'+esc(o.eventos?.[k]||"")+'"> Remover explicitamente evento/vínculo de '+esc(k)+' sem data registrada</label>').join("")+
      '<div class="btns"><button class="btn sm" data-id="'+esc(o.id)+'" onclick="sincronizarAgendaConfirmada(this.dataset.id)">Sincronizar agenda Google</button></div>':
      a.removiveis.length?'<div class="esc">Evento vinculado sem data: confira na agenda. Nenhuma remoção automática.</div>':"");
}
function usarSugestoesAgenda(){
  const o=editando?.dados;if(!EU.admin||!ordemVisivel(o))return;
  for(const c of compromissosDaOrdem(o)){
    if($("agHora_"+c.chave)&&!$("agHora_"+c.chave).value)$("agHora_"+c.chave).value=c.hora||c.horaSugerida;
    if($("agDur_"+c.chave)&&!$("agDur_"+c.chave).value)$("agDur_"+c.chave).value=String(c.duracaoSugerida);
  }
}
function lerPlanoAgendaTela(o){
  if(editando?.tipo!=="verOrdem"||editando.id!==o.id)return null;
  const a=avaliarAgendaDaOrdem(o);
  return {itens:a.compromissos.map(c=>({chave:c.chave,data:$("agHora_"+c.chave)?.dataset.dia||"",hora:$("agHora_"+c.chave)?.value||"",duracaoMin:$("agDur_"+c.chave)?.value||""})),
    remover:a.removiveis.filter(k=>$("agRemover_"+k)?.checked&&$("agRemover_"+k).dataset.evento===String(o.eventos?.[k]||"")),
    recriar:a.compromissos.filter(c=>$("agRecriar_"+c.chave)?.checked&&$("agRecriar_"+c.chave).dataset.evento===String(o.eventos?.[c.chave]||"")).map(c=>c.chave)};
}
function abrirAgendaManual(id,chave){
  const o=ordemParaIntegracao(id);if(!o)return;
  const a=avaliarAgendaDaOrdem(o);if(a.invalidos.length)return toast("Confira as datas da OS.","err");
  const c=a.compromissos.find(x=>x.chave===chave),escolha=lerPlanoAgendaTela(o)?.itens.find(x=>x.chave===chave);
  if(!c||!escolha)return;
  const duracao=inteiroPrazo(escolha.duracaoMin),janela=janelaAgenda(escolha.data,escolha.hora,duracao);
  if(duracao===null||!janela||escolha.data!==c.data||c.hora&&c.hora!==escolha.hora)return toast("Escolha horário e duração válidos.","err");
  const plano=lerPlanoAgendaTela(o);
  if(plano.itens.every(x=>x.hora&&x.duracaoMin)&&validarPlanoAgenda(o,plano).erro)return toast(validarPlanoAgenda(o,plano).erro,"err");
  if(!confirm("Abrir proposta no Google Agenda: "+c.data+" "+escolha.hora+" por "+duracao+" min? Confira a conta e eventuais conflitos antes de salvar."))return;
  const link=linkAgenda({...c,hora:escolha.hora,duracaoMin:duracao});
  if(link)window.open(link,"_blank","noopener");
}
function botaoWhats(o){
  const c=CLIENTES.find(x=>x.id===o.clienteId),numero=whatsDo(c);
  if(!numero)return '<button class="btn" disabled title="Sem WhatsApp no cadastro">Sem WhatsApp</button>';
  return '<button class="btn" data-id="'+esc(o.id)+'" onclick="avisarWhats(this.dataset.id)">Avisar no WhatsApp</button>';
}
function textoAvisoWhats(o,c){
  const h=Array.isArray(o.historico)?o.historico:[],ultima=h[h.length-1]||{};
  const passo=proximoPassoCliente(o);
  return (c.contato ? "Oi, " + c.contato + "! " : "Oi! ") +
    "Sobre a sua chopeira " + (o.chopeiraCodigo || "") + ":\n\n" +
    recadoCliente(o) + (ultima.nota ? "\n" + ultima.nota : "") +
    (passo ? "\n\n" + passo : "") + "\n\nQualquer dúvida é só chamar.";
}
async function avisarWhats(id){
  const contexto=contextoMensagem(),o=ordemParaIntegracao(id);
  if(!o||!contexto()||VISTA!=="chamados"||editando?.id!==id)return;
  const c=CLIENTES.find(x=>x.id===o.clienteId),numero=whatsDo(c);
  if(!numero)return toast("Número de contato não informado ou inválido. Confira o cadastro.","err");
  const texto=textoAvisoWhats(o,c),empresa=o.clienteId,maquina=o.chopeiraId,estado=o.status;
  try{
    const [atual,snap]=await Promise.all([confirmarContatoMensagem(c),db.collection("ordens").doc(id).get({source:"server"})]);
    if(!contexto())return;
    const ordem=snap.exists?{...snap.data(),id:snap.id}:null;
    if(!ordem||ordem.id!==id||snap.metadata?.fromCache||snap.metadata?.hasPendingWrites||
      ordem.clienteId!==empresa||ordem.chopeiraId!==maquina||ordem.status!==estado||textoAvisoWhats(ordem,atual)!==texto)
      throw new Error("O chamado mudou no servidor. Atualize e confira o texto; nenhuma mensagem foi aberta.");
    const assinatura=JSON.stringify(dadosContatoMensagem(atual));
    const vigente=()=>{
      if(!contexto()||editando?.id!==id||lerEnvioFicha()||editando.movendo||!navigator.onLine||
        !["servidor","carregado"].includes(CARGA.estado))return false;
      const os=ordensDaConta().find(x=>x.id===id),cli=CLIENTES.find(x=>x.id===empresa);
      return !!os&&!!cli&&os.clienteId===empresa&&os.chopeiraId===maquina&&os.status===estado&&
        JSON.stringify(dadosContatoMensagem(cli))===assinatura&&textoAvisoWhats(os,cli)===texto;
    };
    previaMensagem({titulo:"Aviso do chamado",destinatario:dadosContatoMensagem(atual).nome,numero,texto,vigente,
      origem:"Contato e situação conferidos no servidor. "+origemNumeroMensagem(atual)});
  }catch(e){if(contexto())toast(e.message||"Não foi possível conferir a mensagem.","err");}
}

async function moverOrdem(){
  if(!EU.admin || editando?.tipo!=="verOrdem" || editando.movendo || conferindoEnvioFicha)return;
  if(sincronizandoAgendaManual)return toast("Aguarde a sincronização da agenda antes de alterar o status.","err");
  const tela=editando,o=tela.dados,conta=chaveCarga(),chave=chaveEnvioFicha();
  const vigente=()=>editando===tela && chaveCarga()===conta;
  if(lerEnvioFicha(chave))return toast("Confira a alteração anterior antes de repetir.","err");
  if(!navigator.onLine && !window.__demoLoja)return toast("Sem internet. Preserve o formulário até voltar a conexão.","err");
  const novo=$("os_status").value,nota=$("os_nota").value.trim();
  if(!STATUS.some(x=>x.id===novo))return toast("Escolha um status válido.","err");
  if(situacaoAConferir(o)&&!confirm("A situação original não foi reconhecida. Confirmar explicitamente o novo status "+status(novo).rot+"? O valor anterior será preservado no histórico."))return;
  if(novo==="orcamento_enviado"&&!(o.orcamento?.itens||[]).length)return toast("Monte o orçamento antes de mandar para o cliente.","err");
  if(novo==="orcamento_enviado"&&(!orcamentoPodeEditar(o)||estadoRespostaOrcamento({...o,status:"orcamento_enviado"})!=="aguardando"))
    return toast("Envie uma proposta válida pelo editor de orçamento após conferir a situação da OS.","err");
  if(["orcamento_enviado","orcamento_aprovado"].includes(novo)&&!orcamentoConferido(o.orcamento))
    return toast("Confira os itens e totais do orçamento antes de registrar este status.","err");
  if(["orcamento_enviado","orcamento_reprovado"].includes(novo)&&orcamentoProtegido(o))
    return toast("O orçamento aprovado fica preservado.","err");
  if(o.historico!=null && !Array.isArray(o.historico))return toast("Histórico antigo precisa de conferência manual.","err");
  const agenda={recolhaPrevista:$("os_recolha").value||"",entregaPrevista:$("os_entrega").value||""};
  const registro={status:novo,quando:new Date().toISOString(),quem:EU.nome||"Giba",nota,
    ...(situacaoAConferir(o)?(o.status===undefined?{statusAnteriorAusente:true}:{statusAnterior:o.status}):{})};
  const mudanca={status:novo,agenda,historico:(o.historico||[]).concat([registro]),
    naoLidoCliente:true,atualizadoEm:firebase.firestore.FieldValue.serverTimestamp()};
  if(ETAPAS.naEntrega.includes(novo)){
    const q=$("os_entrega_real"),l=$("os_entrega_local");
    if(q?.value)mudanca.entrega={quando:q.value,local:l?.value||""};
  }
  if(ETAPAS.fechando.includes(novo)&&(!Array.isArray(o.servicos)||!o.servicos.some(s=>s&&typeof s==="object"&&typeof s.tipo==="string"&&s.tipo.trim())) &&
    !confirm("Nenhum serviço registado neste chamado. Seguir assim mesmo?"))return;
  const campos=["status","agenda","historico","entrega"].filter(k=>k!=="entrega"||mudanca.entrega);
  const conferencia=["clienteId","chopeiraId","status","agenda","entrega","historico","orcamento","decisaoCliente","servicos"];
  tela.movendo=true;
  const controles=[...$("tela").querySelectorAll("input,textarea,select,button")].map(el=>({el,disabled:el.disabled}));
  controles.forEach(x=>x.el.disabled=true);
  let recibo=null;
  const erro=msg=>Object.assign(new Error(msg),{code:"invalid-argument"});
  try{
    const ref=db.collection("ordens").doc(o.id),base=await provaImportacao(o,conferencia);
    const snap=await ref.get({source:"server"});
    if(!vigente())return;
    if(!snap.exists || (snap.metadata&&(snap.metadata.fromCache||snap.metadata.hasPendingWrites)) ||
      await provaImportacao(snap.data(),conferencia)!==base)throw erro("A OS mudou no servidor. Atualize antes de registrar.");
    const atual=snap.data(),antes=await provaImportacao(atual,campos),depois=await provaImportacao({...atual,...mudanca},campos);
    if(!vigente())return;
    recibo={colecao:"ordens",id:ref.id,campos,antes,depois};
    if(!guardarEnvioFicha(chave,recibo)){recibo=null;throw erro("Não foi possível guardar o recibo. Nenhuma gravação iniciada.");}
    await db.runTransaction(async tx=>{
      const s=await tx.get(ref);
      if(!vigente() || !s.exists || await provaImportacao(s.data(),conferencia)!==base)
        throw erro("A OS mudou durante a gravação. Confira novamente.");
      if(!vigente())throw erro("Conta ou tela mudou.");
      tx.update(ref,mudanca);
    },true);
    retirarEnvioFicha(chave,recibo.id);
    if(!vigente())return;
    // Nenhuma integração é chamada por esta operação; os botões são ações
    // separadas do usuário, sobre o estado já confirmado.
    const {atualizadoEm,...local}=mudanca;Object.assign(o,local);
    await recarregar();
    if(vigente()){await abrirOrdem(o.id);toast("Status confirmado. Use os botões para agenda ou WhatsApp.","ok");}
  }catch(err){
    if(recibo&&["permission-denied","invalid-argument","firestore/permission-denied","firestore/invalid-argument"].includes(err.code))
      retirarEnvioFicha(chave,recibo.id);
    if(vigente()){
      toast((lerEnvioFicha(chave)?"Status sem confirmação. Confira o recibo antes de repetir. ":"Não deu para registrar: ")+(err.message||err),"err");
      controles.forEach(x=>x.el.disabled=x.disabled);
      if($("reciboFicha"))$("reciboFicha").innerHTML=avisoEnvioFicha();
    }
  }finally{tela.movendo=false;}
}

/* ═══════════════════════════════════════════════════════════════════
   DITADO

   Reaproveitado do app de Laudo, com as duas armadilhas já resolvidas
   lá: no celular a escuta termina sozinha depois de um silêncio (por
   isso religa), e o Android reentrega a MESMA fala cada vez maior
   ("está saindo" → "está saindo quente") — somar escrevia a frase
   quatro vezes. A frase nova que começa pela anterior substitui.
   ═══════════════════════════════════════════════════════════════════ */
let dit = {rec:null, ligado:false, alvo:null, fixo:"", aberta:"", lidos:0};


function ditarProblema(){
  if(dit.ligado){ pararDitado(); return; }
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!Rec){
    return toast("Este navegador não faz ditado. Use o microfone do teclado.", "err");
  }
  const alvo = $("ch_problema"), painel = $("ouvindo"), botao = $("btDitar");
  const rec = new Rec();
  rec.lang = "pt-BR"; rec.continuous = true; rec.interimResults = true;

  dit = {rec:rec, ligado:true, alvo:alvo, fixo:alvo.value || "", aberta:"", lidos:0};
  botao.setAttribute("aria-pressed","true");
  botao.textContent = "Parar";
  painel.hidden = false;
  painel.innerHTML = "<b>Ouvindo…</b> fale normalmente; toque em Parar quando acabar.";

  rec.onstart = () => { dit.lidos = 0; };
  rec.onresult = ev => {
    let parcial = "";
    for(let i = 0; i < ev.results.length; i++){
      const r = ev.results[i];
      if(!r.isFinal){ parcial += r[0].transcript; continue; }
      if(i >= dit.lidos){ receberFrase(r[0].transcript); dit.lidos = i + 1; }
      else if(i === dit.lidos - 1){ receberFrase(r[0].transcript); }
    }
    painel.innerHTML = parcial
      ? "<b>… </b>" + esc(parcial)
      : "<b>Ouvindo… </b>toque em Parar quando acabar.";
  };
  rec.onerror = ev => {
    if(ev.error === "no-speech" || ev.error === "aborted") return;
    toast(ev.error === "not-allowed" || ev.error === "service-not-allowed"
      ? "O navegador bloqueou o microfone. Libere nas permissões do site."
      : (ev.error === "network"
          ? "O ditado precisa de internet. Sem sinal, escreva no teclado."
          : "Ditado interrompido: " + ev.error), "err");
    pararDitado();
  };
  rec.onend = () => {
    if(dit.ligado && dit.rec === rec){
      dit.lidos = 0;
      try{ rec.start(); }catch(e){ pararDitado(); }
    }
  };
  try{ rec.start(); }
  catch(e){ toast("Não deu para ligar o microfone.", "err"); pararDitado(); }
}

function receberFrase(bruta){
  const nova = (bruta||"").trim();
  if(!nova) return;
  const anterior = soLetras(dit.aberta), chegou = soLetras(nova);
  if(anterior && chegou.indexOf(anterior) === 0){
    dit.aberta = nova;                        // a mesma fala, mais apurada
  }else{
    const fechada = arrumarFrase(dit.aberta);
    if(fechada) dit.fixo = dit.fixo ? (dit.fixo.replace(/\s+$/,"") + " " + fechada) : fechada;
    dit.aberta = nova;
  }
  escreverDitado();
}

function escreverDitado(){
  if(!dit.alvo) return;
  const partes = [];
  if(dit.fixo) partes.push(dit.fixo.replace(/\s+$/,""));
  const ultima = arrumarFrase(dit.aberta);
  if(ultima) partes.push(ultima);
  const novo = partes.join(" ");
  if(dit.alvo.value === novo) return;
  dit.alvo.value = novo;
  dit.alvo.scrollTop = dit.alvo.scrollHeight;
}

function pararDitado(){
  if(!dit.rec){ dit.ligado = false; return; }
  const rec = dit.rec;
  dit.ligado = false; dit.rec = null;
  try{ rec.onend = null; rec.stop(); }catch(e){}
  const b = $("btDitar"), p = $("ouvindo");
  if(b){ b.setAttribute("aria-pressed","false"); b.textContent = "Ditar"; }
  if(p) p.hidden = true;
  dit.alvo = null; dit.fixo = ""; dit.aberta = ""; dit.lidos = 0;
}
