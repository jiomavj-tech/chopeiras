/* ═══════════════════════════════════════════════════════════════════
   ACESSOS

   Quem entra no aplicativo, e o que o cliente vê da empresa

   Script clássico, não módulo: o aplicativo tem 147 handlers escritos
   no próprio HTML (onclick="salvarCliente()"), e módulo tem escopo
   próprio — todos parariam de funcionar de uma vez. A ordem de
   carregamento está no index.html.
   ═══════════════════════════════════════════════════════════════════ */

/* ═══════════════════ ACESSOS (admin) ═══════════════════ */
let ACESSOS_SEQ=0;
async function telaAcessos(){
  if(!EU.admin) return;
  const chave=chaveCarga(), seq=CARGA_SEQ, consulta=++ACESSOS_SEQ;
  const vigente=()=>EU.admin && chave===chaveCarga() && seq===CARGA_SEQ && consulta===ACESSOS_SEQ && VISTA==="acessos";
  let local=false;
  $("tela").innerHTML = '<div class="vazio">Carregando…</div>';
  try{
    const s = await db.collection("usuarios").orderBy("criadoEm","desc").get();
    if(!vigente()) return;
    USUARIOS = s.docs.map(d=>({...d.data(),uid:d.id}));
    local=!!(s.metadata?.fromCache||s.metadata?.hasPendingWrites);
  }catch(e){
    if(!vigente()) return;
    $("tela").innerHTML = '<div class="alert red">Não deu para carregar: '+esc(e.message||e)+'</div>';
    return;
  }
  const pend = USUARIOS.filter(u => !u.ativo && !ehAdminEmail(u.email));
  const lib  = USUARIOS.filter(u => u.ativo || ehAdminEmail(u.email));

  $("tela").innerHTML =
    '<div class="btns" style="margin:0 0 12px"><button class="btn" onclick="telaAcessos()">Atualizar</button></div>' +
    (local?'<div class="alert yel">Dados locais; fila e vínculos não confirmados. Atualize online antes de alterar acessos.</div>':'') +
    (pend.length
      ? '<h3>Esperando aprovação ('+pend.length+')</h3>' + pend.map(u=>cartaoUsuario(u,true,local)).join("")
      : (local?'<div class="esc">Nenhuma pendência disponível no cache.</div>':'<div class="alert grn">Ninguém na fila.</div>')) +
    '<h3>Com acesso liberado ('+lib.length+')</h3>' +
    (lib.length ? lib.map(u=>cartaoUsuario(u,false,local)).join("") : '<div class="vazio">Ninguém ainda.</div>') +
    cartaoAgenda();
}

function ehAdminEmail(e){ return !!(e && e.toLowerCase() === ADMIN_EMAIL.toLowerCase()); }

function cartaoUsuario(u, pendente,local=false){
  const admin = ehAdminEmail(u.email);
  const sel = '<select id="vinc_'+esc(u.uid)+'" data-id="'+esc(u.uid)+'" onchange="vincular(this.dataset.id)"'+(local?' disabled':'')+'>' +
    '<option value="">— sem empresa —</option>' +
    CLIENTES.map(c=>'<option value="'+esc(c.id)+'"'+(c.id===u.clienteId?" selected":"")+'>'+
      esc(c.nomeFantasia || c.razaoSocial)+'</option>').join("") + '</select>';
  return '<div class="reg'+(pendente?" pend":"")+'">' +
    '<div class="top"><div style="min-width:0">' +
      '<div class="nm">'+esc(u.nome || "sem nome")+'</div>' +
      '<div class="dt">'+esc(u.email)+'</div>' +
      '<div class="dt">'+(u.ultimoAcesso && u.ultimoAcesso.toDate ?
        "último acesso: " + u.ultimoAcesso.toDate().toLocaleString("pt-BR",{timeZone:AGENDA_FUSO}) : "")+'</div>' +
    '</div>' +
    '<div style="text-align:right">' +
      (admin ? '<span class="pill adm">Administrador</span>'
             : '<span class="pill '+(u.ativo?"ok":"pend")+'">'+(u.ativo?"liberado":"na fila")+'</span>') +
    '</div></div>' +
    (admin ? '' :
      '<label for="vinc_'+esc(u.uid)+'">Empresa</label>' + sel +
      '<div class="btns">' +
        (u.ativo
          ? '<button class="btn dg sm" data-id="'+esc(u.uid)+'" onclick="liberar(this.dataset.id,false)"'+(local?' disabled':'')+'>Bloquear</button>'
          : '<button class="btn pri sm" data-id="'+esc(u.uid)+'" onclick="liberar(this.dataset.id,true)"'+(local?' disabled':'')+'>Aprovar</button>') +
      '</div>' +
      (!u.clienteId ? '<div class="esc" style="color:var(--warn)">Sem empresa ligada, esta pessoa ' +
        'entra e não vê chopeira nenhuma.</div>' : '')) +
  '</div>';
}

let ACESSO_EM_CURSO=false;
async function liberar(uid, valor){
  const u = USUARIOS.find(x=>x.uid === uid);
  if(!EU.admin||!u||ehAdminEmail(u.email)||ACESSO_EM_CURSO) return;
  if(valor && u && !u.clienteId && !confirm(
      "Esta pessoa ainda não está ligada a nenhuma empresa e vai entrar sem ver nada. Aprovar assim mesmo?")){
    return;
  }
  const chave=chaveCarga();
  ACESSO_EM_CURSO=true;
  try{
    if(!navigator.onLine) throw new Error("Conecte-se para conferir o cadastro.");
    const {clientes,usuarios}=await cadastrosConviteServidor();
    if(!EU.admin||chave!==chaveCarga()) return;
    const atual=usuarios.find(x=>x.uid===uid);
    if(!atual||emailConvite(atual.email)!==emailConvite(u.email)||atual.clienteId!==u.clienteId||atual.ativo!==u.ativo||!!atual.bloqueado!==!!u.bloqueado)
      throw new Error("O acesso mudou. Atualize e confira antes de continuar.");
    if(conflitoConvite(u.email,u.clienteId,clientes,usuarios,uid)) throw new Error("E-mail associado a outra empresa. Confira antes de alterar.");
    /* Confirma usuário e convite juntos. Não lê convite alheio:
       a regra vigente não autoriza essa consulta ao administrador.
       A prechecagem em cadastros não prova ausência de convite legado. */
    const ref=db.collection("usuarios").doc(uid), email=emailConvite(u.email);
    await db.runTransaction(async tx=>{
      const s=await tx.get(ref), d=s.data();
      if(!s.exists||!d||emailConvite(d.email)!==email||d.clienteId!==u.clienteId||d.ativo!==u.ativo||!!d.bloqueado!==!!u.bloqueado)
        throw new Error("O acesso mudou. Atualize e confira.");
      tx.update(ref,{ativo:!!valor,bloqueado:!valor});
      if(email){
        const cv=db.collection("convites").doc(email);
        if(!valor)tx.delete(cv);
        else if(u.clienteId)tx.set(cv,{clienteId:u.clienteId,criadoEm:firebase.firestore.FieldValue.serverTimestamp()});
      }
    },true);
    if(EU.admin&&chave===chaveCarga()){toast(valor?"Acesso confirmado pelo servidor.":"Bloqueio confirmado pelo servidor.","ok");telaAcessos();}
  }catch(e){ if(EU.admin&&chave===chaveCarga()) toast("Não deu: " + (e.message||e), "err"); }finally{ACESSO_EM_CURSO=false;}
}

async function vincular(uid){
  const seletor=$("vinc_"+uid);
  if(!seletor)return;
  const v = seletor.value || null;
  const u = USUARIOS.find(x => x.uid === uid);
  if(!EU.admin||!u||ehAdminEmail(u.email)||ACESSO_EM_CURSO){if(seletor&&u)seletor.value=u.clienteId||"";return;}
  if(v=== (u.clienteId||null)) return;
  if(u.clienteId&&!confirm("Alterar a empresa vinculada a esta conta? A conta deixará de ver os registros da empresa anterior. Confira o novo vínculo.")){seletor.value=u.clienteId||"";return;}
  const chave=chaveCarga();
  ACESSO_EM_CURSO=true;
  try{
    if(!navigator.onLine) throw new Error("Conecte-se para conferir o cadastro.");
    const {clientes,usuarios}=await cadastrosConviteServidor();
    if(!EU.admin||chave!==chaveCarga()) return;
    const atual=usuarios.find(x=>x.uid===uid);
    if(!atual||emailConvite(atual.email)!==emailConvite(u.email)||atual.clienteId!==u.clienteId||atual.ativo!==u.ativo||!!atual.bloqueado!==!!u.bloqueado)
      throw new Error("O acesso mudou. Atualize e confira antes de continuar.");
    if(v&&!clientes.some(c=>c.id===v)) throw new Error("Empresa não encontrada no servidor.");
    if(conflitoConvite(u.email,v,clientes,usuarios,uid)) throw new Error("E-mail associado a outra empresa. Confira antes de alterar.");
    const ref=db.collection("usuarios").doc(uid), email=emailConvite(u.email);
    await db.runTransaction(async tx=>{
      const s=await tx.get(ref),d=s.data();
      if(!s.exists||!d||emailConvite(d.email)!==email||d.clienteId!==u.clienteId||d.ativo!==u.ativo||!!d.bloqueado!==!!u.bloqueado)
        throw new Error("O acesso mudou. Atualize e confira.");
      tx.update(ref,{clienteId:v});
      if(email){
        const cv=db.collection("convites").doc(email);
        if(v)tx.set(cv,{clienteId:v,criadoEm:firebase.firestore.FieldValue.serverTimestamp()});
        else tx.delete(cv);
      }
    },true);
    if(EU.admin&&chave===chaveCarga()){toast("Vínculo confirmado pelo servidor.","ok");telaAcessos();}
  }catch(e){ if(EU.admin&&chave===chaveCarga()){if(seletor.isConnected)seletor.value=u.clienteId||"";toast("Não deu: " + (e.message||e), "err");} }finally{ACESSO_EM_CURSO=false;}
}

/* ═══════════════════ MINHA EMPRESA (cliente) ═══════════════════ */
function telaEmpresa(){
  const c = CLIENTES[0];
  if(!c){
    $("tela").innerHTML = '<div class="alert yel"><b>Seu acesso ainda não está ligado a uma empresa.</b> ' +
      'Fale com o Giba.</div>';
    return;
  }
  const linha = (r,v) => v ? '<tr><td class="muted" style="padding:6px 10px 6px 0;white-space:nowrap">'+
    esc(r)+'</td><td style="padding:6px 0;font-weight:700">'+esc(v)+'</td></tr>' : '';
  const n = CHOPEIRAS.length;
  $("tela").innerHTML =
    '<div class="card">' +
      '<h2>'+esc(c.nomeFantasia || c.razaoSocial)+'</h2>' +
      '<table style="width:100%;margin-top:8px">' +
        (c.tipoPessoa === "fisica" ?
          linha("Pessoa", "Física") +
          linha("CPF", cpfFormatado(c.cpf))
        :
          linha("Razão social", c.razaoSocial) +
          linha("CNPJ", cnpjFormatado(c.cnpj))
        ) +
        linha("Endereço", c.endereco) +
        linha("Cidade", [c.cidade, c.uf].filter(Boolean).join(" · ")) +
        linha("Contato", c.contato) +
        linha("Telefone", c.telefone) +
      '</table>' +
      '<div style="margin-top:12px"><span class="pill cold">'+n+' chopeira'+(n===1?"":"s")+
        ' cadastrada'+(n===1?"":"s")+'</span></div>' +
      '<div class="esc" style="margin-top:12px">Algum dado errado? Avise o Giba — o cadastro é ' +
        'mantido por ele para não haver duas versões da mesma empresa.</div>' +
    '</div>';
}
