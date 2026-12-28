const assert=require('node:assert/strict'),fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,runTransaction}=require('firebase/firestore');
(async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-chopeiras-v60',firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
 try{
  await env.clearFirestore();
  const login=(uid,email)=>env.authenticatedContext(uid,{email}).firestore();
  const admin=login('admin-fic','gibasolucoes@gmail.com'),cliente=login('cli','cli@fixture.invalid'),outro=login('outro','outro@fixture.invalid');
  await env.withSecurityRulesDisabled(async c=>{
    const d=c.firestore();
    await setDoc(doc(d,'usuarios','cli'),{ativo:true,clienteId:'c1',email:'cli@fixture.invalid'});
    await setDoc(doc(d,'usuarios','outro'),{ativo:true,clienteId:'c2',email:'outro@fixture.invalid'});
    await setDoc(doc(d,'ordens','os'),{clienteId:'c1',status:'em_manutencao',historico:[],chopeiraId:'h1'});
  });
  const orc={itens:[{tipo:'peca',descricao:'Fictício',qtd:1,valorUnit:12.34}],totalPecas:12.34,totalServico:0,total:12.34,validadeDias:15};
  await assertSucceeds(runTransaction(admin,async tx=>{
    const r=doc(admin,'ordens','os'),s=await tx.get(r);tx.update(r,{orcamento:orc,status:'orcamento_enviado',historico:s.data().historico.concat([{status:'orcamento_enviado'}])});
  }));
  await assertSucceeds(getDoc(doc(cliente,'ordens','os')));await assertFails(getDoc(doc(outro,'ordens','os')));
  const decisao={valor:'aprovado',porUid:'cli',por:'Fictício'};
  await assertFails(runTransaction(cliente,async tx=>{
    const r=doc(cliente,'ordens','os');await tx.get(r);tx.update(r,{orcamento:{...orc,total:0},status:'orcamento_aprovado',decisaoCliente:decisao,naoLidoAdmin:true});
  }));
  await assertSucceeds(runTransaction(cliente,async tx=>{
    const r=doc(cliente,'ordens','os'),s=await tx.get(r);
    tx.update(r,{status:'orcamento_aprovado',decisaoCliente:decisao,historico:s.data().historico.concat([{status:'orcamento_aprovado'}]),naoLidoAdmin:true,naoLidoCliente:false});
  }));
  const d=(await getDoc(doc(cliente,'ordens','os'))).data();assert.equal(d.orcamento.total,12.34);assert.equal(d.historico.length,2);
  await assertFails(runTransaction(cliente,async tx=>{
    const r=doc(cliente,'ordens','os');await tx.get(r);tx.update(r,{status:'orcamento_reprovado',decisaoCliente:{...decisao,valor:'reprovado'},naoLidoAdmin:true});
  }));
  console.log('Regras atuais, emulador: admin envia por transação, cliente consulta própria OS e responde sem alterar valores; outra empresa, alteração de preço e redecisão negadas.');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exit(1);});
