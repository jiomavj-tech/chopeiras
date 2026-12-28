/* Regras existentes: emulador demo exclusivamente, sem projeto real. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,updateDoc,deleteDoc,runTransaction}=require('firebase/firestore');
(async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-chopeiras-v59',firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
 try{
  await env.clearFirestore();
  const login=(uid,email)=>env.authenticatedContext(uid,{email}).firestore();
  const admin=login('admin-fic','gibasolucoes@gmail.com'),cli=login('u1','u1@fixture.invalid'),cli2=login('u2','u2@fixture.invalid'),
    blocked=login('u3','u3@fixture.invalid'),pend=login('u4','u4@fixture.invalid');
  const usuario=(email,clienteId,ativo,bloqueado=false)=>({email,clienteId,ativo,bloqueado,papel:'cliente'});
  await assertSucceeds(setDoc(doc(admin,'convites','u1@fixture.invalid'),{clienteId:'a'}));
  await assertSucceeds(setDoc(doc(admin,'convites','u3@fixture.invalid'),{clienteId:'a'}));
  await assertSucceeds(setDoc(doc(admin,'convites','u4@fixture.invalid'),{clienteId:'b'}));
  await env.withSecurityRulesDisabled(async c=>{
    const db=c.firestore();
    await setDoc(doc(db,'usuarios','u3'),usuario('u3@fixture.invalid',null,false,true));
    await setDoc(doc(db,'usuarios','u4'),usuario('u4@fixture.invalid',null,false));
    await setDoc(doc(db,'clientes','a'),{nome:'Fictício A'});await setDoc(doc(db,'clientes','b'),{nome:'Fictício B'});
  });
  await assertFails(getDoc(doc(cli,'convites','u4@fixture.invalid')));
  await assertFails(getDoc(doc(admin,'convites','u1@fixture.invalid')));
  await assertFails(deleteDoc(doc(cli,'convites','u1@fixture.invalid')));
  await assertFails(setDoc(doc(cli,'usuarios','u1'),usuario('u1@fixture.invalid','b',true)));
  await assertSucceeds(runTransaction(cli,async tx=>{
    const u=doc(cli,'usuarios','u1'),v=doc(cli,'convites','u1@fixture.invalid');
    assert.equal((await tx.get(u)).exists(),false);
    const convite=(await tx.get(v)).data();tx.set(u,usuario('u1@fixture.invalid',convite.clienteId,true));
  }));
  assert.equal((await getDoc(doc(cli,'usuarios','u1'))).data().clienteId,'a');
  await assertSucceeds(getDoc(doc(cli,'clientes','a')));await assertFails(getDoc(doc(cli,'clientes','b')));
  await assertSucceeds(runTransaction(cli2,async tx=>{
    const u=doc(cli2,'usuarios','u2');assert.equal((await tx.get(u)).exists(),false);
    assert.equal((await tx.get(doc(cli2,'convites','u2@fixture.invalid'))).exists(),false);
    tx.set(u,usuario('u2@fixture.invalid',null,false));
  }));
  await assertFails(getDoc(doc(cli2,'clientes','a')));
  await assertFails(updateDoc(doc(blocked,'usuarios','u3'),{ativo:true,clienteId:'a'}));
  await assertSucceeds(runTransaction(pend,async tx=>{
    const u=doc(pend,'usuarios','u4');assert.equal((await tx.get(u)).data().ativo,false);
    const cv=(await tx.get(doc(pend,'convites','u4@fixture.invalid'))).data();tx.update(u,{ativo:true,clienteId:cv.clienteId});
  }));
  await assertSucceeds(getDoc(doc(pend,'clientes','b')));await assertFails(getDoc(doc(pend,'clientes','a')));
  // A regra legada permite auto-revincular conta já ativa se houver
  // convite posterior. O app V59 não executa isso; a regra não mudou.
  await assertSucceeds(setDoc(doc(admin,'convites','u1@fixture.invalid'),{clienteId:'b'}));
  await assertSucceeds(updateDoc(doc(cli,'usuarios','u1'),{ativo:true,clienteId:'b'}));
  assert.equal((await getDoc(doc(cli,'usuarios','u1'))).data().clienteId,'b');
  console.log('Regras atuais: convite próprio e admissão transacional permitidos; convite não consumível, outra empresa e bloqueio negados; limite legado de auto-revínculo ativo reproduzido, não corrigido nas regras.');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exit(1);});
