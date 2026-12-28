/* Auditoria NEGATIVA não publicada. Cada mutação fica em uma cópia
   temporária isolada do checkout; nenhuma mutação é enviada à produção.
   Sem dados reais: reaproveita os testes mock e DEMO existentes. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process'),crypto=require('node:crypto');
const raiz=path.join(__dirname,'..');
const casos=[
 {nome:'cache-irma',arquivo:'sw.js',de:'filter(k=>proprio(k)&&k!==CACHE)',para:'filter(k=>k!==CACHE)',suite:'5-cache.js',prova:/includes\('outro-app-v1'\)/},
 {nome:'cache-integridade',arquivo:'sw.js',de:'return digest===hash;',para:'return true;',suite:'5-cache.js',prova:/instalação parcial não finalizou|includes\(cacheNovo\)/},
 {nome:'id-documental',arquivo:'base.js',de:'{...d.data(),id:d.id}',para:'{id:d.id,...d.data()}',todas:true,suite:'46-snapshots.js',prova:/Expected values to be strictly deep-equal/},
 {nome:'escopo-empresa',arquivo:'base.js',de:'.filter(d=>d.clienteId===clienteId)',para:'.filter(()=>true)',todas:true,suite:'46-snapshots.js',prova:/Expected values to be strictly deep-equal/},
 {nome:'transacao-versao-lida',arquivo:'integracoes.js',de:'||versaoLeituraOrdem(atual)!==versao',para:'',suite:'54-leitura-confirmada.js',prova:/A nova atualização não foi vista/},
 {nome:'csv-formulas',arquivo:'nucleo.js',de:'const perigoso=formula.test(bruto)||formula.test(limpo)||/^[\\t\\r\\n]/.test(bruto);',para:'const perigoso=false;',suite:null,prova:/neutraliza fórmula|neutraliza controle/},
 {nome:'csv-privacidade',arquivo:'nucleo.js',de:'const conf=modo==="conferencia";',para:'const conf=true;',suite:null,prova:/CSV mínimo exclui campos administrativos/},
];
const orig=new Map([...new Set(casos.map(x=>x.arquivo))].map(p=>[p,crypto.createHash('sha256').update(fs.readFileSync(path.join(raiz,p))).digest('hex')]));
function executar(caso,mutar){
 const pasta=fs.mkdtempSync(path.join(os.tmpdir(),'chopeiras-mutation-v75-'));
 try{
  for(const nome of fs.readdirSync(raiz)){
   if(['.git','node_modules'].includes(nome))continue;
   fs.cpSync(path.join(raiz,nome),path.join(pasta,nome),{recursive:true});
  }
  if(mutar){
    const p=path.join(pasta,caso.arquivo),antes=fs.readFileSync(p,'utf8');
    assert(antes.includes(caso.de),caso.nome+' alvo não encontrado');
    if(!caso.todas)assert.equal(antes.split(caso.de).length,2,caso.nome+' alvo ambíguo');
    const depois=caso.todas?antes.replaceAll(caso.de,caso.para):antes.replace(caso.de,caso.para);
    assert.notEqual(antes,depois);fs.writeFileSync(p,depois);
    // Não fingir defeito só porque os hashes ficaram velhos; manifesto deve
    // continuar coerente com a cópia mutada, inclusive nos testes de SW.
    const g=spawnSync(process.execPath,['ferramentas/gerar-release.mjs'],{cwd:pasta,encoding:'utf8'});
    assert.equal(g.status,0,g.stderr);
    assert.equal(spawnSync(process.execPath,['ferramentas/gerar-release.mjs','--check'],{cwd:pasta}).status,0);
  }
  const runner=path.join(pasta,'testes','rodar.js'),r=fs.readFileSync(runner,'utf8');
  const novo=r.replace(/for \(const suite of \[[\s\S]*?\]\) \{/, 'for (const suite of '+JSON.stringify(caso.suite?[caso.suite]:[]) + ') {');
  assert.notEqual(novo,r);fs.writeFileSync(runner,novo);
  const run=spawnSync(process.execPath,['testes/rodar.js'],{cwd:pasta,encoding:'utf8',env:{...process.env,PLAYWRIGHT:require.resolve(process.env.PLAYWRIGHT||'playwright'),PORTA:'0'},timeout:180000,maxBuffer:3*1024*1024});
  const log=(run.stdout||'')+'\n'+(run.stderr||'');
  assert(!run.error,caso.nome+' erro de infraestrutura '+run.error);
  if(!mutar){assert.equal(run.status,0,caso.nome+' controle falhou\n'+log.slice(-2500));console.log('CONTROLE OK',caso.nome);return;}
  // Falha precisa corresponder à expectativa específica, não timeout
  // genérico, sintaxe quebrada ou navegador não instalado.
  if(run.status===0){console.log('MUTANTE SOBREVIVEU',caso.nome);return false;}
  assert(caso.prova.test(log),caso.nome+' falha não é a prova esperada\n'+log.slice(-3000));
  assert(!/browserType.launch:|SyntaxError:|Cannot find module/.test(log),caso.nome+' falha de infraestrutura');
  console.log('MUTANTE DETECTADO',caso.nome,log.split('\n').find(x=>caso.prova.test(x)).slice(0,220));
  return true;
 }finally{fs.rmSync(pasta,{recursive:true,force:true});}
}
let detectados=0;
for(const caso of casos){executar(caso,false);if(executar(caso,true))detectados++;}
for(const [p,h] of orig)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(raiz,p))).digest('hex'),h,'checkout original intacto '+p);
console.log('AUDITORIA NEGATIVA',detectados+'/'+casos.length,'detectados; fonte original intacta');
assert.equal(detectados,casos.length,'mutantes sobreviventes exigem revisão de guardas');
