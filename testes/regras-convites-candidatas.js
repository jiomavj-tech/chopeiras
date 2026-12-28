/* Emulador exclusivamente: projeto demo; nenhuma conta real. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,updateDoc,runTransaction}=require('firebase/firestore');
(async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-chopeiras-v40',firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
 try{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx=>{
    const d=ctx.firestore();
    for(const [id,clienteId] of [['dono@fixture.invalid','c2'],['pendente@fixture.invalid','c2'],['bloqueado@fixture.invalid','c2']]) await setDoc(doc(d,'convites',id),{clienteId});
    for(const [uid,email,ativo,bloqueado] of [['dono','dono@fixture.invalid',true,false],['pendente','pendente@fixture.invalid',false,false],['bloqueado','bloqueado@fixture.invalid',false,true]]) await setDoc(doc(d,'usuarios',uid),{email,ativo,bloqueado,clienteId:'c1',papel:'cliente'});
  });
  const ctx=(uid,email)=>env.authenticatedContext(uid,{email}).firestore();
  const admin=ctx('adm','gibasolucoes@gmail.com'),dono=ctx('dono','dono@fixture.invalid'),outro=ctx('outro','outro@fixture.invalid'),pend=ctx('pendente','pendente@fixture.invalid'),bloq=ctx('bloqueado','bloqueado@fixture.invalid');
  await assertSucceeds(getDoc(doc(admin,'convites','dono@fixture.invalid')));
  await assertSucceeds(getDoc(doc(dono,'convites','dono@fixture.invalid')));
  await assertFails(getDoc(doc(outro,'convites','dono@fixture.invalid')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'convites','dono@fixture.invalid')));
  await assertFails(updateDoc(doc(dono,'usuarios','dono'),{ativo:true,clienteId:'c2'}));
  await assertSucceeds(updateDoc(doc(pend,'usuarios','pendente'),{ativo:true,clienteId:'c2'}));
  await assertFails(updateDoc(doc(bloq,'usuarios','bloqueado'),{ativo:true,clienteId:'c2'}));
  await assertFails(setDoc(doc(dono,'convites','dono@fixture.invalid'),{clienteId:'c3'}));
  await assertSucceeds(runTransaction(admin,async tx=>{
    const i=doc(admin,'convites','dono@fixture.invalid'),u=doc(admin,'usuarios','dono');
    assert.equal((await tx.get(i)).data().clienteId,'c2');
    assert.equal((await tx.get(u)).data().clienteId,'c1');
    // Teste sintético de leitura+escrita autorizada; não implementa resolução de conflito.
    tx.update(u,{clienteId:'c2'});tx.set(i,{clienteId:'c2'});
  }));
  console.log('Regras candidatas: 9 verificações em emulador');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
