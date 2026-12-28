/* ═══════════════════════════════════════════════════════════════════
   CLIENTES

   Empresas e pessoas: cadastro, e-mails liberados, convite

   Script clássico, não módulo: o aplicativo tem 147 handlers escritos
   no próprio HTML (onclick="salvarCliente()"), e módulo tem escopo
   próprio — todos parariam de funcionar de uma vez. A ordem de
   carregamento está no index.html.
   ═══════════════════════════════════════════════════════════════════ */

/* ═══════════════════ CLIENTES (admin) ═══════════════════ */
/* ═══════════════════ CONVIDAR O CLIENTE ═══════════════════
   O aplicativo não tinha como ser passado adiante: o Giba tinha de
   copiar o endereço à mão e explicar tudo de cabeça, toda vez.

   O texto pede as duas coisas sem as quais o acesso não pode ser
   liberado — o documento e o e-mail com que a pessoa vai entrar — e
   diz porquê, para não parecer burocracia.                          */

function enderecoDoApp(){
  return location.origin + location.pathname.replace(/index\.html$/, "");
}

function textoConvite(c){
  const nome = c ? (c.contato || "") : "";
  return (nome ? "Oi, " + nome + "! " : "Oi! ") +
    "Aqui é o Giba, das chopeiras.\n\n" +
    "Fiz um aplicativo para você acompanhar o serviço da sua chopeira: " +
    "pedir para buscar, ver o orçamento, aprovar e acompanhar até a entrega. " +
    "Não precisa instalar nada.\n\n" +
    enderecoDoApp() + "\n\n" +
    "Para liberar o seu acesso, me manda:\n" +
    "1) CNPJ da empresa (ou CPF, se for em seu nome)\n" +
    "2) o e-mail que você vai usar para entrar\n\n" +
    "Precisa ser um e-mail do Google (gmail), porque é por ele que o " +
    "aplicativo reconhece você. Assim que mandar, eu libero e já dá para usar.";
}

/* Partilhar abre o menu do telemóvel (WhatsApp, mensagem, e-mail).
   Onde não houver, copia — e onde nem isso houver, mostra o texto para
   copiar à mão, que é sempre melhor do que um botão que não faz nada. */
async function convidarCliente(clienteId){
  const c = clienteId ? CLIENTES.find(x => x.id === clienteId) : null;
  const texto = textoConvite(c);

  /* Com o WhatsApp do cliente no cadastro, vai direto para a conversa
     dele — é um toque a menos e não erra o contacto. */
  const numero = whatsDo(c);
  if(numero){
    window.open("https://wa.me/" + numero + "?text=" + encodeURIComponent(texto), "_blank");
    return;
  }

  if(navigator.share){
    try{ await navigator.share({title:"Chopeiras — Giba Soluções", text:texto}); return; }
    catch(e){ if(e && e.name === "AbortError") return; }
  }
  try{
    await navigator.clipboard.writeText(texto);
    toast("Convite copiado. É só colar no WhatsApp.", "ok");
    return;
  }catch(e){ /* sem área de transferência: mostra para copiar à mão */ }

  mostrarConvite(texto);
}

function mostrarConvite(texto){
  $("tela").innerHTML =
    '<div class="card">' +
      '<h2>Convite para o cliente</h2>' +
      '<div class="muted">Copie este texto e mande para ele.</div>' +
      '<textarea aria-label="Texto do convite para copiar" id="txtConvite" style="min-height:230px">' + esc(texto) + '</textarea>' +
      '<div class="btns">' +
        '<button class="btn pri" onclick="copiarConvite()">Copiar</button>' +
        '<button class="btn" onclick="irPara(\'clientes\')">Voltar</button>' +
      '</div>' +
    '</div>';
}

function copiarConvite(){
  const t = $("txtConvite");
  t.select(); t.setSelectionRange(0, 99999);
  try{
    document.execCommand("copy");
    toast("Copiado.", "ok");
  }catch(e){
    toast("Selecione o texto e copie à mão.", "err");
  }
}

function corpoClientes(){
  const busca = (window.__buscaCli || "").toLowerCase();
  const filtro=window.__filtroClientes||"todos";
  const lista = CLIENTES.filter(c=>{
    if(filtro==="ativos"&&c.arquivadaAdmin===true || filtro==="arquivados"&&c.arquivadaAdmin!==true)return false;
    if(!busca) return true;
    const anteriores=Array.isArray(c.historicoIdentificacao)?c.historicoIdentificacao.flatMap(h=>[h?.antes?.cpf,h?.antes?.cnpj,h?.antes?.nome,h?.antes?.razaoSocial]):[];
    return [c.nomeFantasia, c.razaoSocial, c.cnpj, c.cpf, c.cidade,...anteriores]
      .map(x => x || "").join(" ").toLowerCase().includes(busca);
  });

  return '<div class="esc" role="status">'+lista.length+' de '+CLIENTES.length+' cadastros</div>'+ (lista.length ? lista.map(cartaoCliente).join("") :
    '<div class="vazio">' + (CLIENTES.length ? "Nada encontrado." :
      "Nenhuma empresa cadastrada ainda. Comece pela primeira.") + '</div>');
}

function filtrarClientes(v){
  window.__buscaCli = v;
  trocarLista("listaClientes", corpoClientes());
}

function filtrarArquivoClientes(v){
  if(!["todos","ativos","arquivados"].includes(v))return;
  window.__filtroClientes=v;trocarLista("listaClientes",corpoClientes());
}
function telaClientes(){
  if(editando && editando.tipo === "cliente") return formCliente();

  $("tela").innerHTML =
    '<div id="reciboFicha">'+avisoEnvioFicha()+'</div>' +
    '<div class="btns" style="margin:0 0 12px">' +
      '<button class="btn pri" onclick="novoCliente()">+ Nova empresa</button>' +
      '<button class="btn" onclick="convidarCliente()">Convidar cliente</button>' +
      '<button class="btn" onclick="atualizar()">Atualizar</button>' +
    '</div>' +
    '<div class="busca"><input placeholder="Buscar por nome, CNPJ, CPF ou cidade" value="'+esc(window.__buscaCli||"")+
      '" oninput="filtrarClientes(this.value)"></div>' +
    '<label for="filtroClientes">Organização administrativa</label><select id="filtroClientes" onchange="filtrarArquivoClientes(this.value)">'+
      [["todos","Todos os cadastros"],["ativos","Não arquivados"],["arquivados","Arquivados"]].map(([v,t])=>'<option value="'+v+'"'+(v===(window.__filtroClientes||"todos")?' selected':'')+'>'+t+'</option>').join("")+'</select>'+
    '<div class="esc">Arquivar organiza o cadastro, sem revogar acesso, convites ou atendimento.</div>'+
    '<div id="listaClientes">' + corpoClientes() + '</div>';
}

function cartaoCliente(c){
  const n = CHOPEIRAS.filter(x=>x.clienteId === c.id).length;
  const convidados = (c.emailsAutorizados || []).length;
  return '<div class="reg">' +
    '<div class="top"><div style="min-width:0">' +
      '<div class="nm">'+esc(c.nomeFantasia || c.razaoSocial || "sem nome")+'</div>' +
      '<div class="dt">'+esc(c.razaoSocial||"")+'</div>' +
      '<div class="dt mono">'+esc(cnpjFormatado(c.cnpj))+'</div>' +
      '<div class="dt">'+esc([c.cidade, c.uf].filter(Boolean).join(" · "))+'</div>' +
    '</div>' +
    '<div style="display:flex;flex-direction:column;gap:6px;flex:0 0 auto">' +
      '<button class="btn sm" data-id="'+esc(c.id)+'" onclick="editarCliente(this.dataset.id)">Abrir</button>' +
      '<button class="btn sm" data-id="'+esc(c.id)+'" onclick="convidarCliente(this.dataset.id)">Convidar</button>' +
    '</div></div>' +
    '<div style="margin-top:9px;display:flex;gap:6px;flex-wrap:wrap">' +
      '<span class="pill cold">'+n+' chopeira'+(n===1?"":"s")+'</span>' +
      '<span class="pill">'+convidados+' e-mail'+(convidados===1?"":"s")+' na lista de convites</span>' +
      (c.arquivadaAdmin===true?'<span class="pill pend">Arquivado administrativamente</span>':'') +
    '</div></div>';
}

function novoCliente(){
  editando = {tipo:"cliente", id:null, dados:{
    tipoPessoa:"juridica",
    cnpj:"", razaoSocial:"", nomeFantasia:"", endereco:"", cidade:"", uf:"",
    contato:"", telefone:"", whatsapp:"", emailsAutorizados:[], observacoes:""
  }};
  telaClientes();
}
function editarCliente(id){
  const c = CLIENTES.find(x=>x.id === id);
  if(!c || !EU.admin) return;
  editando = {tipo:"cliente", id:id, original:JSON.parse(JSON.stringify(c)), dados:JSON.parse(JSON.stringify(c))};
  telaClientes();
}

let formularioClienteRenderizado=null;
function limparRascunhoCliente(){formularioClienteRenderizado=null;}
const MOTIVOS_IDENTIFICACAO=["Documento digitado incorretamente","Tipo cadastrado incorretamente","Documento antes não informado","Correção cadastral da mesma pessoa/empresa"];
function tipoCliente(c){return c?.tipoPessoa==="fisica"?"fisica":"juridica";}
function documentoCliente(c){return soDigitos(tipoCliente(c)==="fisica"?c?.cpf:c?.cnpj);}
function captarRascunhoCliente(){
  if(formularioClienteRenderizado!==editando||editando?.tipo!=="cliente"||!$("f_endereco"))return;
  const d=editando.dados;
  const campos={f_cpf:"cpf",f_nome:"nome",f_cnpj:"cnpj",f_razao:"razaoSocial",f_fantasia:"nomeFantasia",
    f_endereco:"endereco",f_cidade:"cidade",f_uf:"uf",f_contato:"contato",f_telefone:"telefone",f_whats:"whatsapp",f_obs:"observacoes"};
  for(const [id,k] of Object.entries(campos)){const el=$(id);if(el)d[k]=el.value;}
  if($("f_email_novo"))editando.emailRascunho=$("f_email_novo").value;
  if($("ident_motivo"))editando.motivoIdentificacao=$("ident_motivo").value;
}
function corrigirIdentificacaoCliente(){
  if(!EU.admin||editando?.tipo!=="cliente"||!editando.id||editando.gravando)return;
  captarRascunhoCliente();
  if(!confirm("Corrigir a identificação da mesma pessoa/empresa? Não use para transferir cadastro, equipamentos ou contas a outro titular. A identificação anterior ficará no histórico."))return;
  editando.corrigirIdentificacao=true;
  formCliente();
}
function alterarTipo(){
  const tipo = document.querySelector('input[name="tipo"]:checked').value;
  captarRascunhoCliente();
  if(editando.id&&!editando.corrigirIdentificacao){formCliente();return toast("Use Corrigir identificação para alterar CPF/CNPJ.","err");}
  editando.dados.tipoPessoa=tipo;formCliente();
}
function identidadeHistorica(c){
  return Object.fromEntries(["tipoPessoa","cpf","cnpj","nome","razaoSocial","nomeFantasia"].filter(k=>Object.prototype.hasOwnProperty.call(c,k)).map(k=>[k,c[k]]));
}
function documentoEmHistorico(c,k,v){
  return !!v&&Array.isArray(c?.historicoIdentificacao)&&c.historicoIdentificacao.some(h=>[h?.antes,h?.depois].some(x=>soDigitos(x?.[k])===v));
}

function checarCpf(){
  const el=$("f_cpf"),v=el.value,a=$("cpfAviso");
  el.removeAttribute("aria-invalid");
  const d = soDigitos(v);
  if(!d.length){ a.textContent = ""; a.style.color = ""; return; }
  if(d.length < 11){ a.textContent = "faltam " + (11-d.length) + " dígitos"; a.style.color = ""; return; }
  const ok = cpfValido(v);
  if(!ok)el.setAttribute("aria-invalid","true");
  a.textContent = ok ? "CPF confere" : "dígito verificador não bate — confira";
  a.style.color = ok ? "var(--ok)" : "var(--danger)";
}

function formCliente(){
  captarRascunhoCliente();
  const d = editando.dados,travaIdent=editando.id&&!editando.corrigirIdentificacao?' disabled':'';
  formularioClienteRenderizado=editando;
  const ehPessoaFisica = d.tipoPessoa === "fisica";
  $("tela").innerHTML =
    '<div class="card">' +
      '<h2>'+(editando.id ? "Editar cliente" : "Novo cliente")+'</h2>' +
      '<div id="reciboFicha">'+avisoEnvioFicha()+'</div>' +
      (d.arquivadaAdmin===true?'<div class="alert yel">Cadastro arquivado administrativamente. Acesso e atendimento não foram modificados.</div>':'') +
      '<div class="muted">Identifique se é pessoa jurídica (CNPJ) ou pessoa física (CPF).</div>' +

      '<h3>Tipo de Cliente</h3>' +
      (editando.id&&!editando.corrigirIdentificacao?'<div class="esc">Tipo e documento protegidos para preservar o vínculo da empresa.</div><button class="btn sm" onclick="corrigirIdentificacaoCliente()">Corrigir identificação</button>':'')+
      (editando.corrigirIdentificacao?'<div class="alert yel">Correção cadastral da mesma pessoa/empresa. Não transfere vínculo, contas ou convites.</div><label for="ident_motivo">Motivo da correção</label><select id="ident_motivo"><option value="">— escolha —</option>'+MOTIVOS_IDENTIFICACAO.map(m=>'<option value="'+esc(m)+'"'+(m===editando.motivoIdentificacao?' selected':'')+'>'+esc(m)+'</option>').join("")+'</select>':'')+
      (Array.isArray(d.historicoIdentificacao)&&d.historicoIdentificacao.length?'<details><summary>Identificações anteriores ('+d.historicoIdentificacao.length+')</summary>'+d.historicoIdentificacao.map(h=>'<div class="esc">'+esc(h.motivo||"Correção")+' · '+esc([h.antes?.nome||h.antes?.razaoSocial||h.antes?.nomeFantasia,h.antes?.cpf?"CPF "+cpfFormatado(h.antes.cpf):"",h.antes?.cnpj?"CNPJ "+cnpjFormatado(h.antes.cnpj):""].filter(Boolean).join(" · ")||"Documento não informado")+' · '+esc(h.quando||"")+'</div>').join("")+'</details>':'')+
      '<div class="lin" style="gap:20px">' +
        '<div><label><input type="radio" name="tipo" value="juridica" ' +
          ((!ehPessoaFisica) ? "checked" : "") + travaIdent + ' onchange="alterarTipo()"> Pessoa Jurídica (CNPJ)</label></div>' +
        '<div><label><input type="radio" name="tipo" value="fisica" ' +
          (ehPessoaFisica ? "checked" : "") + travaIdent + ' onchange="alterarTipo()"> Pessoa Física (CPF)</label></div>' +
      '</div>' +

      '<h3>Identificação</h3>' +
      (ehPessoaFisica ?
        '<label for="f_cpf">CPF</label>' +
        '<input id="f_cpf" aria-describedby="cpfAviso" inputmode="numeric" value="'+esc(cpfFormatado(d.cpf))+'"'+travaIdent+' ' +
          'oninput="this.value=cpfFormatado(this.value);checarCpf()">' +
        '<div class="esc" id="cpfAviso" role="status"></div>' +
        '<label for="f_nome">Nome completo</label><input id="f_nome" value="'+esc(d.nome)+'">'
      :
        '<label for="f_cnpj">CNPJ</label>' +
        '<input id="f_cnpj" aria-describedby="cnpjAviso" inputmode="numeric" value="'+esc(cnpjFormatado(d.cnpj))+'"'+travaIdent+' ' +
          'oninput="this.value=cnpjFormatado(this.value);checarCnpj()">' +
        '<div class="esc" id="cnpjAviso" role="status"></div>' +
        '<label for="f_razao">Razão social</label><input id="f_razao" value="'+esc(d.razaoSocial)+'">' +
        '<label for="f_fantasia">Nome fantasia</label><input id="f_fantasia" value="'+esc(d.nomeFantasia)+'">'
      ) +

      '<h3>Onde fica</h3>' +
      '<label for="f_endereco">Endereço</label><input id="f_endereco" value="'+esc(d.endereco)+'">' +
      '<div class="lin">' +
        '<div><label for="f_cidade">Cidade</label><input id="f_cidade" value="'+esc(d.cidade)+'"></div>' +
        '<div style="flex:0 0 90px"><label for="f_uf">UF</label><input id="f_uf" maxlength="2" ' +
          'style="text-transform:uppercase" value="'+esc(d.uf)+'"></div>' +
      '</div>' +

      '<h3>Contato</h3>' +
      '<label for="f_contato">Falar com</label><input id="f_contato" value="'+esc(d.contato)+'">' +
      '<div class="lin">' +
        '<div><label for="f_telefone">Telefone</label><input id="f_telefone" inputmode="tel" value="'+esc(d.telefone)+'"></div>' +
        '<div><label for="f_whats">WhatsApp</label><input id="f_whats" inputmode="tel" value="'+esc(d.whatsapp)+'"></div>' +
      '</div>' +
      '<div class="esc">O WhatsApp é por onde os avisos de status vão sair.</div>' +

      '<h3>Quem pode entrar no aplicativo</h3>' +
      '<div id="f_emails_lista" style="margin-bottom:15px"></div>' +
      '<div class="esc">Clique "Liberar" para cada e-mail que pode acessar esta empresa. Retirar o e-mail desta lista não bloqueia uma conta já ativa; use Acessos para isso.</div>' +

      '<h3>Observações</h3>' +
      '<textarea id="f_obs" aria-label="Observações do cadastro">'+esc(d.observacoes||"")+'</textarea>' +

      '<div class="btns">' +
        '<button class="btn pri" id="btSalvar" onclick="salvarCliente()">Salvar</button>' +
        '<button class="btn" onclick="irPara(\'clientes\')">Cancelar</button>' +
        (editando.id ? '<button class="btn" onclick="alterarArquivoCliente()">'+(d.arquivadaAdmin===true?'Desarquivar cadastro':'Arquivar cadastro')+'</button>' : '') +
      '</div>' +
    '</div>';
  if(ehPessoaFisica){
    checarCpf();
  } else {
    checarCnpj();
  }
  renderizarEmails();
}

function checarCnpj(){
  const el=$("f_cnpj"),v=el.value,a=$("cnpjAviso");
  el.removeAttribute("aria-invalid");
  const d = soDigitos(v);
  if(!d.length){ a.textContent = ""; a.style.color = ""; return; }
  if(d.length < 14){ a.textContent = "faltam " + (14-d.length) + " dígitos"; a.style.color = ""; return; }
  const ok = cnpjValido(v);
  if(!ok)el.setAttribute("aria-invalid","true");
  a.textContent = ok ? "CNPJ confere" : "dígito verificador não bate — confira";
  a.style.color = ok ? "var(--ok)" : "var(--danger)";
}

function renderizarEmails(){
  const lista = (editando.dados.emailsAutorizados || []).map(e => e.toLowerCase());
  editando.dados.emailsAutorizados = lista;

  let html = '<div style="margin-bottom:15px">';
  html += '<label for="f_email_novo">Adicionar e-mail</label>';
  html += '<div class="lin" style="margin-bottom:10px">';
  html += '<div><input id="f_email_novo" type="email" placeholder="fulano@empresa.com.br" value="'+esc(editando.emailRascunho||"")+'" oninput="editando.emailRascunho=this.value" onkeypress="if(event.key===\'Enter\'){liberarEmail();event.preventDefault()}"></div>';
  html += '<div style="flex:0 0 auto"><button class="btn pri" onclick="liberarEmail()" style="width:100%">Liberar</button></div>';
  html += '</div>';

  if(lista.length > 0){
    html += '<label style="margin-top:12px">E-mails liberados</label>';
    html += lista.map((e, i) =>
      '<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;background:var(--panel2);border-radius:8px;padding:10px;border:1px solid #5FBF7A66">' +
        '<span style="color:var(--ok)">✓</span>' +
        '<div style="flex:1">'+esc(e)+'</div>' +
        '<button class="btn sm" aria-label="Retirar e-mail '+esc(e)+' da lista" onclick="removerEmail('+i+')" style="flex:0 0 auto;background:#E0655533;border-color:#E0655566;color:var(--danger)">✕</button>' +
      '</div>'
    ).join("");
  }
  html += '</div>';

  $("f_emails_lista").innerHTML = html;
}

function emailConvite(v){return String(v||"").trim().toLowerCase();}
function emailConviteValido(v){return /^[^\s/@]+@[^\s/@.]+(?:\.[^\s/@.]+)+$/.test(v) && !ehAdminEmail(v);}
function conflitoConvite(email,id,clientes,usuarios,uid){
  const e=emailConvite(email);
  return clientes.some(c=>c.id!==id&&(c.emailsAutorizados||[]).some(x=>emailConvite(x)===e)) ||
    usuarios.some(u=>u.uid!==uid&&emailConvite(u.email)===e&&u.clienteId&&u.clienteId!==id);
}
async function cadastrosConviteServidor(){
  const [cs,us]=await Promise.all([
    db.collection("clientes").get({source:"server"}),
    db.collection("usuarios").get({source:"server"})
  ]);
  if([cs,us].some(s=>s.metadata&&(s.metadata.fromCache||s.metadata.hasPendingWrites)))throw new Error("Cadastros não confirmados no servidor.");
  return {clientes:cs.docs.map(d=>({...d.data(),id:d.id})),usuarios:us.docs.map(d=>({...d.data(),uid:d.id}))};
}
function liberarEmail(){
  const input = $("f_email_novo");
  const email = input.value.trim().toLowerCase();

  if(!email){
    return toast("Digite um e-mail", "err");
  }
  if(!emailConviteValido(email)){
    return toast("E-mail inválido", "err");
  }

  if(!editando.dados.emailsAutorizados) editando.dados.emailsAutorizados = [];
  if(editando.dados.emailsAutorizados.includes(email)){
    return toast("Este e-mail já foi liberado", "err");
  }

  if(conflitoConvite(email,editando.id,CLIENTES,[],null)) return toast("E-mail já cadastrado em outra empresa. Confira em Acessos.","err");
  editando.dados.emailsAutorizados.push(email);
  input.value = "";editando.emailRascunho="";
  renderizarEmails();
  toast("E-mail adicionado! Clique 'Salvar' para confirmar.", "ok");
}

function removerEmail(i){
  if(!confirm("Retirar este e-mail da lista de convites? Isso não bloqueia uma conta já ativa. Para revogar o acesso use Acessos → Bloquear.")) return;
  editando.dados.emailsAutorizados.splice(i, 1);
  renderizarEmails();
}

async function salvarCliente(){
  if(!EU.admin||editando?.tipo!=="cliente"||editando.gravando||conferindoEnvioFicha)return;
  if(lerEnvioFicha())return toast("Confira a alteração anterior antes de salvar.","err");
  captarRascunhoCliente();
  const ehPessoaFisica = document.querySelector('input[name="tipo"]:checked').value === "fisica";
  const original=editando.original;
  const destinoTipo=ehPessoaFisica?"fisica":"juridica",campoDoc=ehPessoaFisica?"cpf":"cnpj";
  const destinoDoc=soDigitos(ehPessoaFisica?$("f_cpf").value:$("f_cnpj").value);
  const docExibidoOriginal=soDigitos(tipoCliente(original)==="fisica"?cpfFormatado(original?.cpf):cnpjFormatado(original?.cnpj));
  const modoCorrecao=!!(editando.id&&editando.corrigirIdentificacao);
  const mudouIdentificacao=!!(editando.id&&(tipoCliente(original)!==destinoTipo||destinoDoc!==(modoCorrecao?documentoCliente(original):docExibidoOriginal)));
  if(mudouIdentificacao&&!modoCorrecao)return toast("Identificação protegida. Use Corrigir identificação.","err");
  if(mudouIdentificacao&&(!destinoDoc||!MOTIVOS_IDENTIFICACAO.includes(editando.motivoIdentificacao)))return toast("Informe documento válido e motivo da correção.","err");
  const preservarDoc=!!(editando.id&&!mudouIdentificacao);
  const dados = {
    tipoPessoa: ehPessoaFisica ? "fisica" : "juridica",
    endereco: $("f_endereco").value.trim(),
    cidade: $("f_cidade").value.trim(),
    uf: $("f_uf").value.trim().toUpperCase(),
    contato: $("f_contato").value.trim(),
    telefone: $("f_telefone").value.trim(),
    whatsapp: $("f_whats").value.trim(),
    emailsAutorizados: [...new Set((editando.dados.emailsAutorizados || []).map(emailConvite))],
    observacoes: $("f_obs").value.trim()
  };

  if(ehPessoaFisica){
    const cpf = soDigitos($("f_cpf").value);
    const nome = $("f_nome").value.trim();

    if(!nome){
      return toast("Falta o nome da pessoa.", "err");
    }
    if(!preservarDoc&&cpf && !cpfValido(cpf)){
      return toast("O CPF não confere. Corrija ou deixe em branco.", "err");
    }

    dados.cpf = preservarDoc?(original?.cpf??""):cpf;
    dados.nome = nome;
    dados.nomeFantasia = nome;

    const repetido = CLIENTES.find(c => c.cpf && c.cpf === cpf && c.id !== editando.id);
    if(repetido){
      return toast("Este CPF já está cadastrado.", "err");
    }
  } else {
    dados.cnpj = soDigitos($("f_cnpj").value);
    dados.razaoSocial = $("f_razao").value.trim();
    dados.nomeFantasia = $("f_fantasia").value.trim();

    if(!dados.razaoSocial && !dados.nomeFantasia){
      return toast("Falta o nome da empresa.", "err");
    }
    if(!preservarDoc&&dados.cnpj && !cnpjValido(dados.cnpj)){
      return toast("O CNPJ não confere. Corrija ou deixe em branco.", "err");
    }

    if(preservarDoc)dados.cnpj=original?.cnpj??"";
    const repetidoCnpj = CLIENTES.find(c => c.cnpj && c.cnpj === dados.cnpj && c.id !== editando.id);
    if(repetidoCnpj){
      return toast("Esta empresa já está em " +
        (repetidoCnpj.nomeFantasia || repetidoCnpj.razaoSocial) + ".", "err");
    }
  }

  if(preservarDoc){
    if(!Object.prototype.hasOwnProperty.call(original||{},"tipoPessoa"))delete dados.tipoPessoa;
    if(!Object.prototype.hasOwnProperty.call(original||{},campoDoc))delete dados[campoDoc];
  }
  const formulario=editando,conta=chaveCarga(),chave=chaveEnvioFicha(),banco=db;
  const vigente=()=>EU.admin&&chaveCarga()===conta&&editando===formulario;
  if(!navigator.onLine&&!window.__demoLoja)return toast("Conecte-se como administrador para conferir o cadastro antes de salvar.","err");
  formulario.gravando=true;
  const controles=[...$("tela").querySelectorAll("input,textarea,select,button")].map(el=>({el,disabled:el.disabled}));controles.forEach(x=>x.el.disabled=true);
  let recibo=null;
  const erro=msg=>Object.assign(new Error(msg),{code:"invalid-argument"});
  try{
    const {clientes,usuarios}=await cadastrosConviteServidor();
    if(!vigente())return;
    const atual=formulario.id?clientes.find(c=>c.id===formulario.id):null;
    const conferencia=[...new Set([...Object.keys(dados),"tipoPessoa","cpf","cnpj","razaoSocial","nome","arquivadaAdmin","historicoIdentificacao"])];
    if(formulario.id&&(!atual||!formulario.original||await provaImportacao(atual,conferencia)!==await provaImportacao(formulario.original,conferencia)))
      throw erro("O cadastro mudou desde que foi aberto. Atualize e confira antes de salvar.");
    if(clientes.some(c=>c.id!==formulario.id&&((destinoDoc&&campoDoc==="cpf"&&(soDigitos(c.cpf)===destinoDoc||documentoEmHistorico(c,"cpf",destinoDoc)))||
        (destinoDoc&&campoDoc==="cnpj"&&(soDigitos(c.cnpj)===destinoDoc||documentoEmHistorico(c,"cnpj",destinoDoc))))))
      throw erro("Documento já cadastrado ou preservado no histórico de outra empresa. Confira sem transferir vínculos.");
    const antigos=[...new Set((atual?.emailsAutorizados||[]).map(emailConvite))];
    const novos=dados.emailsAutorizados.filter(e=>!antigos.includes(e)),retirados=antigos.filter(e=>!dados.emailsAutorizados.includes(e));
    if(mudouIdentificacao){
      if(novos.length||retirados.length)throw erro("Corrija a identificação separadamente das alterações de convites. Contas e vínculos devem permanecer iguais.");
      if(atual.historicoIdentificacao!=null&&!Array.isArray(atual.historicoIdentificacao))throw erro("Histórico de identificação legado inválido. Confira manualmente.");
      if(!confirm("Confirmar correção da identificação da mesma pessoa/empresa de "+(docExibidoOriginal||"não informado")+" para "+destinoDoc+"? A identificação anterior será preservada e nenhum vínculo será transferido."))return;
      if(tipoCliente(atual)!==destinoTipo){
        if(ehPessoaFisica){dados.cnpj="";dados.razaoSocial="";}
        else{dados.cpf="";dados.nome="";}
      }
      dados.historicoIdentificacao=[...(atual.historicoIdentificacao||[]),{quando:new Date().toISOString(),motivo:formulario.motivoIdentificacao,antes:identidadeHistorica(atual),depois:identidadeHistorica({...atual,...dados})}];
    }
    const campos=Object.keys(dados).sort();
    if(novos.some(e=>!emailConviteValido(e)))throw erro("E-mail inválido ou reservado ao administrador.");
    if(retirados.some(e=>!emailConviteValido(e)))throw erro("E-mail legado inválido ou reservado; confira antes de retirar.");
    if([...novos,...retirados].some(e=>conflitoConvite(e,formulario.id,clientes,usuarios,null)))
      throw erro("E-mail vinculado a outra empresa. Confira em Acessos antes de salvar.");
    if(novos.length+retirados.length>400)throw erro("Há muitas alterações de convites. Faça mudanças menores.");
    // Não regravar convites existentes nem tentar reparar registros legados
    // invisíveis às regras atuais. A verificação de clientes/usuários não
    // comprova a titularidade de um convite que o admin não pode ler.
    if((novos.length||retirados.length)&&!confirm("Confirmar a alteração de "+novos.length+" inclusão(ões) e "+retirados.length+" retirada(s) na lista de convites? Contas já ativas não são bloqueadas. A conferência de cadastros não prova titularidade de convites antigos."))return;
    const ref=banco.collection("clientes").doc(formulario.id||undefined);
    const antes=await provaImportacao(atual,campos),depois=await provaImportacao({...atual,...dados},campos),base=await provaImportacao(atual,conferencia);
    if(!vigente())return;
    if(antes===depois&&!novos.length&&!retirados.length){toast("Nenhuma alteração no cadastro.","ok");return;}
    recibo={colecao:"clientes",id:ref.id,campos,antes,depois};
    if(!guardarEnvioFicha(chave,recibo)){recibo=null;throw erro("Não foi possível guardar o recibo. Nenhuma gravação iniciada.");}
    await banco.runTransaction(async tx=>{
      const snap=await tx.get(ref);
      if(!vigente()||await provaImportacao(snap.exists?snap.data():null,conferencia)!==base)throw erro("O cadastro mudou durante o envio. Atualize e confira.");
      if(!vigente())throw erro("A conta ou cadastro mudou durante o envio.");
      if(snap.exists)tx.update(ref,dados);
      else tx.set(ref,{...dados,criadoEm:firebase.firestore.FieldValue.serverTimestamp()});
      novos.forEach(email=>tx.set(banco.collection("convites").doc(email),{clienteId:ref.id,criadoEm:firebase.firestore.FieldValue.serverTimestamp()}));
      retirados.forEach(email=>tx.delete(banco.collection("convites").doc(email)));
    },true);
    retirarEnvioFicha(chave,recibo.id);
    if(!vigente())return;
    await recarregar();
    if(vigente()){irPara("clientes");toast("Cadastro e alteração de convites confirmados pelo servidor.","ok");}
  }catch(err){
    if(recibo&&["permission-denied","invalid-argument","firestore/permission-denied","firestore/invalid-argument"].includes(err.code))retirarEnvioFicha(chave,recibo.id);
    if(vigente()){toast((lerEnvioFicha(chave)?"Gravação sem confirmação. Confira o recibo antes de repetir. ":"Não deu para salvar: ")+(err.message||err),"err");if($("reciboFicha"))$("reciboFicha").innerHTML=avisoEnvioFicha();}
  }finally{formulario.gravando=false;if(vigente())controles.forEach(x=>x.el.disabled=x.disabled);}
}

/* Arquivo exclusivamente administrativo, sem revogar credenciais,
   alterar convites ou esconder a empresa de quem tem acesso. */
async function alterarArquivoCliente(){
  if(!EU.admin||editando?.tipo!=="cliente"||!editando.id||editando.gravando||conferindoEnvioFicha||$("btSalvar")?.disabled)return;
  const ficha=editando,conta=chaveCarga(),chave=chaveEnvioFicha(),banco=db;
  const vigente=()=>EU.admin&&editando===ficha&&chaveCarga()===conta;
  if(lerEnvioFicha(chave))return toast("Confira a edição anterior antes de arquivar.","err");
  if(!navigator.onLine&&!window.__demoLoja)return toast("Sem internet. Preserve o cadastro até a conexão voltar.","err");
  const arquivar=ficha.dados.arquivadaAdmin!==true;
  if(!confirm(arquivar?"Arquivar este cadastro apenas para organização administrativa? Convites, contas, equipamentos e atendimentos continuarão disponíveis. Outros campos alterados no formulário não serão gravados por esta ação.":"Desarquivar este cadastro administrativo? Acesso e atendimento não serão alterados."))return;
  ficha.gravando=true;
  const controles=[...$("tela").querySelectorAll("input,textarea,select,button")].map(el=>({el,disabled:el.disabled}));controles.forEach(x=>x.el.disabled=true);
  let recibo=null;
  const erro=msg=>Object.assign(new Error(msg),{code:"invalid-argument"});
  try{
    const ref=banco.collection("clientes").doc(ficha.id),s=await ref.get({source:"server"});
    if(!vigente())return;
    if(!s.exists||s.metadata&&(s.metadata.fromCache||s.metadata.hasPendingWrites))throw erro("Cadastro não confirmado no servidor.");
    const atual=s.data(),campos=["arquivadaAdmin","historicoArquivoAdmin"],conferencia=["tipoPessoa","cpf","cnpj","nome","razaoSocial","nomeFantasia",...campos];
    const base=await provaImportacao(atual,conferencia);
    if(base!==await provaImportacao(ficha.dados,conferencia))throw erro("Identificação ou estado do cadastro mudou. Atualize antes de continuar.");
    if(atual.historicoArquivoAdmin!=null&&!Array.isArray(atual.historicoArquivoAdmin))throw erro("Histórico de arquivo precisa de conferência. Nenhum dado será alterado.");
    const mudanca={arquivadaAdmin:arquivar,historicoArquivoAdmin:[...(atual.historicoArquivoAdmin||[]),{arquivadaAdmin:arquivar,quando:new Date().toISOString(),quem:EU.uid}]};
    const antes=await provaImportacao(atual,campos),depois=await provaImportacao({...atual,...mudanca},campos);
    if(!vigente())return;
    recibo={colecao:"clientes",id:ref.id,campos,antes,depois};
    if(!guardarEnvioFicha(chave,recibo)){recibo=null;throw erro("Não foi possível guardar o recibo. Nenhuma alteração iniciada.");}
    await banco.runTransaction(async tx=>{
      const d=await tx.get(ref);
      if(!vigente()||!d.exists||await provaImportacao(d.data(),conferencia)!==base)throw erro("Identificação ou estado mudou durante o envio.");
      if(!vigente())throw erro("A conta ou cadastro mudou durante o envio.");
      tx.update(ref,mudanca);
    },true);
    retirarEnvioFicha(chave,recibo.id);
    if(!vigente())return;
    await recarregar();
    if(vigente()){irPara("clientes");toast(arquivar?"Cadastro arquivado. Acesso e histórico preservados.":"Cadastro desarquivado. Acesso preservado.","ok");}
  }catch(err){
    if(recibo&&["permission-denied","invalid-argument","firestore/permission-denied","firestore/invalid-argument"].includes(err.code))retirarEnvioFicha(chave,recibo.id);
    if(vigente()){toast((lerEnvioFicha(chave)?"Alteração sem confirmação. Confira o recibo. ":"Não deu: ")+(err.message||err),"err");if($("reciboFicha"))$("reciboFicha").innerHTML=avisoEnvioFicha();}
  }finally{ficha.gravando=false;if(vigente())controles.forEach(x=>x.el.disabled=x.disabled);}
}
function apagarCliente(){return toast("Exclusão física indisponível para preservar vínculos. Use Arquivar cadastro; para bloquear uma conta, use Acessos.","err");}
