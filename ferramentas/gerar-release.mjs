/* Gera manifesto de SHA-256 da release; não depende da rede ou dados de clientes. */
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
const raiz=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const ler=p=>fs.readFileSync(path.join(raiz,p));
const sha=b=>createHash("sha256").update(b).digest("hex");
const arquivos=["index.html","style.css","nucleo.js","arranque.js","base.js","clientes.js","chopeiras.js","importar.js","acessos.js","chamados.js","integracoes.js","servicos.js","orcamento.js","documentos.js","demo.js","manifest.webmanifest","pecas-compressores.json","icone-192.png","icone-512.png","icone-mascara.png","vendor/firebase-10.14.1/firebase-app-compat.js","vendor/firebase-10.14.1/firebase-auth-compat.js","vendor/firebase-10.14.1/firebase-firestore-compat.js","vendor/firebase-10.14.1/LICENSE.txt"];
const sw=ler("sw.js").toString("utf8"),versao=sw.match(/const VERSAO = '(chopeiras-v\d+)'/)?.[1];
if(!versao)throw new Error("VERSAO inválida");
const n=versao.slice("chopeiras-v".length),htmlOriginal=ler("index.html").toString("utf8");
const html=htmlOriginal.replace(/(<meta name="giba-release" content=")\d+(")/,(m,a,b)=>a+n+b)
  .replace(/(id="versaoApp">versão )\d+(<)/,(m,a,b)=>a+n+b)
  .replace(/((?:src|href)="\.\/)([^"?]+)(?:\?v=\d+)?"/g,(m,pre,p)=>arquivos.includes(p)?pre+p+"?v="+n+'"':m);
const manifesto={version:versao,assets:Object.fromEntries(arquivos.map(p=>[p,sha(p==="index.html"?Buffer.from(html):ler(p))]))};
const json=JSON.stringify(manifesto,null,2)+"\n",hash=sha(json);
const novo=sw.replace(/const MANIFESTO = \{[\s\S]*?\};\nconst MANIFESTO_SHA256 = '[a-f0-9]*';/,"const MANIFESTO = "+json.trim()+";\nconst MANIFESTO_SHA256 = '"+hash+"';");
if(!novo.includes(hash))throw new Error("Bloco de manifesto inválido.");
const check=process.argv.includes("--check");
for(const [p,conteudo] of [["index.html",html],["sw.js",novo],["release-manifest.json",json]]){
  if(check){if(!fs.existsSync(path.join(raiz,p))||ler(p).toString("utf8")!==conteudo)throw new Error(p+" desatualizado. Rode node ferramentas/gerar-release.mjs.");}
  else fs.writeFileSync(path.join(raiz,p),conteudo);
}
console.log(versao+" — "+arquivos.length+" arquivos com SHA-256: "+hash);
