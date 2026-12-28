/* Testa as regras atuais sem alterá-las, exclusivamente no emulador demo. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,runTransaction,writeBatch}=require('firebase/firestore');
(async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-chopeiras-v48',firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
 try{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx=>{
    const d=ctx.firestore();
    await setDoc(doc(d,'usuarios','u1'),{ativo:true,clienteId:'c1',email:'cliente1@fixture.invalid'});
    await setDoc(doc(d,'usuarios','u2'),{ativo:true,clienteId:'c2',email:'cliente2@fixture.invalid'});
  });
  const login=(uid,email)=>env.authenticatedContext(uid,{email}).firestore();
  const admin=login('adm','gibasolucoes@gmail.com'),cli=login('u1','cliente1@fixture.invalid'),outro=login('u2','cliente2@fixture.invalid');
  const a=doc(admin,'chopeiras','equip-admin-fixture'),c=doc(cli,'chopeiras','equip-cli-fixture');
  const maquina={codigo:'0007',clienteId:'c1',provisorio:true,observacoes:'Fixture',thumb:null};
  await assertSucceeds(getDoc(a));
  await assertFails(getDoc(c)); // leitura de documento ausente pelo cliente não permitida
  await assertSucceeds(runTransaction(admin,async tx=>{assert.equal((await tx.get(a)).exists(),false);tx.set(a,maquina);}));
  await assertSucceeds(getDoc(doc(cli,'chopeiras',a.id)));
  await assertFails(getDoc(doc(outro,'chopeiras',a.id)));
  const os=(id)=>({numero:id,clienteId:'c1',chopeiraId:c.id,chopeiraCodigo:'0007',status:'aberto',problemaRelatado:'Fixture',fotos:['foto-'+id],thumb:null,historico:[],abertoPor:{uid:'u1'},naoLidoAdmin:true});
  const lote=(id,marca)=>{const b=writeBatch(cli);b.set(c,{...maquina,marca});
    b.set(doc(cli,'fotos','foto-'+id),{clienteId:'c1',dataUrl:'fixture'});
    b.set(doc(cli,'ordens',id),os(id));return b.commit();};
  await assertSucceeds(lote('os-1','Primeiro'));
  await assertFails(lote('os-2','Concorrente')); // set existente vira update negado
  assert.equal((await getDoc(doc(admin,'chopeiras',c.id))).data().marca,'Primeiro');
  assert.equal((await getDoc(doc(admin,'ordens','os-2'))).exists(),false);
  assert.equal((await getDoc(doc(admin,'fotos','foto-os-2'))).exists(),false);
  await assertFails(setDoc(doc(outro,'chopeiras','equip-errado'),maquina));
  console.log('Regras atuais: admin lê ausência, cliente não; cliente cria e lote concorrente é recusado integralmente, não sobrescreve ou gera OS/foto órfã.');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exit(1);});
