/* ═══════════════════════════════════════════════════════════════════
   DOCUMENTOS

   Os papéis: motor de PDF, laudo, relatório e avulsos

   Script clássico, não módulo: o aplicativo tem 147 handlers escritos
   no próprio HTML (onclick="salvarCliente()"), e módulo tem escopo
   próprio — todos parariam de funcionar de uma vez. A ordem de
   carregamento está no index.html.
   ═══════════════════════════════════════════════════════════════════ */

/* ═══════════════════════════════════════════════════════════════════
   GERADOR DE PDF

   Escrito à mão, sem biblioteca — portado do app de Laudo, onde já
   passou por campo. As fotos entram como JPEG cru (filtro DCTDecode),
   que é o formato que o PDF aceita sem conversão; é por isso que a
   foto é recomprimida em JPEG logo na captura.

   O texto usa Helvetica, das fontes que todo leitor de PDF já tem,
   com codificação WinAnsi — acento de português passa. A tabela de
   larguras abaixo existe para quebrar as linhas na medida certa: o
   PDF não quebra nada sozinho, cada linha é posta por coordenada.
   ═══════════════════════════════════════════════════════════════════ */
const LARG_N = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,
  556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,
  667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,
  278,278,278,469,556,333,
  556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,
  334,260,334,584];
const LARG_B = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,
  556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,
  722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,
  333,278,333,584,556,333,
  556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,
  389,280,389,584];

/* Acentuados: cada um empresta a largura da letra base — a de "A com
   acento" e a de "A" são a mesma. O "?" marca os que não seguem essa
   regra e estão listados em EXTRAS. */
const BASES  = 'AAAAAA?CEEEEIIIIDNOOOOO?OUUUUYP?aaaaaa?ceeeeIIIIonooooo?ouuuuypy';
const EXTRAS = {
  0x85:[1000,1000], 0x91:[222,278], 0x92:[222,278], 0x93:[333,500], 0x94:[333,500],
  0x95:[350,350], 0x96:[556,556], 0x97:[1000,1000], 0xA0:[278,278], 0xA7:[556,556],
  0xA9:[737,737], 0xAA:[370,370], 0xAE:[737,737], 0xB0:[400,400], 0xB2:[333,333],
  0xB3:[333,333], 0xB5:[556,556], 0xB7:[278,278], 0xB9:[333,333], 0xBA:[365,365],
  0xC6:[1000,1000], 0xD7:[584,584], 0xDF:[611,611], 0xE6:[889,889], 0xF7:[584,584]
};

/* Sinais fora do WinAnsi. Uns têm código próprio na tabela do PDF (a
   aspa curva não é a aspa reta), outros só se resolvem por escrito —
   e num laudo de refrigeração há mais destes do que parece: µF, Ω, °C. */
const TRANSLITERA = {};
[[0x2018,0x91],[0x2019,0x92],[0x201C,0x93],[0x201D,0x94],
 [0x2013,0x96],[0x2014,0x97],[0x2026,0x85],[0x2022,0x95],
 [0x00A0,0x20],[0x2212,0x2D],[0x2032,0x27],[0x2033,0x22],
 [0x00B5,0xB5],[0x00B0,0xB0]
].forEach(p => { TRANSLITERA[String.fromCharCode(p[0])] = String.fromCharCode(p[1]); });
[[0x2192,'->'],[0x2190,'<-'],[0x2265,'>='],[0x2264,'<='],
 [0x00BD,'1/2'],[0x00BC,'1/4'],[0x2122,'(TM)'],[0x20AC,'EUR'],
 [0x03A9,'ohm'],[0x2126,'ohm'],[0x00B3,'3'],[0x00B2,'2']
].forEach(p => { TRANSLITERA[String.fromCharCode(p[0])] = p[1]; });

function paraWinAnsi(s){
  s = String(s == null ? "" : s).replace(/\r\n?/g, "\n");
  let saida = "";
  for(let i = 0; i < s.length; i++){
    const ch = s.charAt(i), cod = s.charCodeAt(i);
    if(cod === 10 || (cod >= 32 && cod <= 126)){ saida += ch; continue; }
    if(TRANSLITERA[ch] !== undefined){ saida += TRANSLITERA[ch]; continue; }
    /* 0x80–0x9F já são códigos WinAnsi de uma passagem anterior: o texto
       passa por aqui duas vezes, ao quebrar em linhas e ao escrever. */
    if(cod >= 0x80 && cod <= 0xFF){ saida += ch; continue; }
    saida += "?";
  }
  return saida;
}

function largCod(cod, negrito){
  if(cod >= 32 && cod <= 126) return (negrito ? LARG_B : LARG_N)[cod - 32];
  if(cod >= 192 && cod <= 255){
    const b = BASES.charAt(cod - 192);
    if(b !== "?") return (negrito ? LARG_B : LARG_N)[b.charCodeAt(0) - 32];
  }
  const e = EXTRAS[cod];
  return e ? e[negrito ? 1 : 0] : 556;
}
function largura(s, tam, negrito){
  let t = 0;
  for(let i = 0; i < s.length; i++) t += largCod(s.charCodeAt(i), negrito);
  return t * tam / 1000;
}

/* Quebra por palavra; palavra maior que a linha (um código, um modelo de
   compressor) é partida. */
function quebrar(s, larg, tam, negrito){
  const saida = [];
  paraWinAnsi(s).split("\n").forEach(bruta => {
    const palavras = bruta.split(/\s+/).filter(p => p.length);
    if(!palavras.length){ saida.push(""); return; }
    let linha = "";
    palavras.forEach(p => {
      while(largura(p, tam, negrito) > larg && p.length > 1){
        let corte = p.length;
        while(corte > 1 && largura(p.slice(0, corte), tam, negrito) > larg) corte--;
        if(linha){ saida.push(linha); linha = ""; }
        saida.push(p.slice(0, corte));
        p = p.slice(corte);
      }
      const tentativa = linha ? linha + " " + p : p;
      if(largura(tentativa, tam, negrito) <= larg) linha = tentativa;
      else { if(linha) saida.push(linha); linha = p; }
    });
    if(linha) saida.push(linha);
  });
  return saida;
}

function escPDF(s){
  let saida = "";
  for(let i = 0; i < s.length; i++){
    const c = s.charAt(i), cod = s.charCodeAt(i);
    if(c === "\\" || c === "(" || c === ")") saida += "\\" + c;
    else if(cod < 32 || cod > 126) saida += "\\" + ("00" + cod.toString(8)).slice(-3);
    else saida += c;
  }
  return saida;
}
function n2(v){ return String(Math.round(v * 100) / 100); }
function bytesLatin(s){
  const b = new Uint8Array(s.length);
  for(let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255;
  return b;
}
function bytesDeDataUrl(dataUrl){
  const bin = atob(String(dataUrl).split(",")[1] || "");
  const u8 = new Uint8Array(bin.length);
  for(let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
}
function medirImagem(dataUrl){
  return new Promise(ok => {
    const im = new Image();
    im.onload  = () => ok({w: im.naturalWidth, h: im.naturalHeight});
    im.onerror = () => ok(null);
    im.src = dataUrl;
  });
}

const PAG = {w:595.28, h:841.89, ml:46, mr:46, mt:48, mb:56};
const COR = {
  tinta:[0.078,0.110,0.200], fraca:[0.400,0.431,0.549], linha:[0.788,0.804,0.863],
  marca:[0.788,0.482,0.239], papel:[1,1,1],
  ok:[0.118,0.420,0.271], atencao:[0.659,0.314,0.059], critico:[0.608,0.106,0.133]
};

/* Duas passagens: primeiro o conteúdo, que vai criando páginas conforme
   o texto e as fotos ocupam a folha; só no fim se sabe o total, e aí o
   rodapé é escrito em todas. */
function montarLaudo(dados, imagens){
  /* Desenha com o mesmo folhaPDF dos outros documentos. Antes tinha os
     seus próprios ajudantes — 29 linhas iguais às de lá — e qualquer
     correção no motor do PDF tinha de ser feita duas vezes. */
  const f = folhaPDF("Laudo técnico · " + (dados.numeroLaudo || dados.numero) +
                     " · chopeira " + dados.chopeiraCodigo);

  /* ── capa ── */
  f.novaPagina();
  f.escrever(PAG.ml, f.y - 8, "GIBA SOLUÇÕES", 9, true, COR.marca);
  f.y -= 24;
  f.escrever(PAG.ml, f.y - 20, "Laudo técnico de manutenção", 21, true, COR.tinta);
  f.y -= 30;
  f.escrever(PAG.ml, f.y - 10,
           (dados.numeroLaudo ? dados.numeroLaudo + "  ·  " : "") + dados.numero +
           "  ·  chopeira " + dados.chopeiraCodigo + "  ·  " + dados.dataLaudo,
           10, false, COR.fraca);
  f.y -= 20;
  f.risco(PAG.ml, f.y, PAG.w - PAG.mr, f.y, COR.linha, 1);
  f.y -= 20;

  if(dados.legado)f.paragrafo("Reemissão de registro legado: contexto original não armazenado; dados disponíveis na geração.",PAG.ml,f.LU,9,false,COR.fraca,12);
  else f.paragrafo("Revisão "+dados.revisao+" · contexto registrado na emissão; referências de evidência conferidas.",PAG.ml,f.LU,9,false,COR.fraca,12);

  /* ── cliente e equipamento, lado a lado ── */
  const meia = (f.LU - 18) / 2;
  const yTopo = f.y;
  f.escrever(PAG.ml, f.y - 8, "CLIENTE", 8, true, COR.fraca);
  f.y -= 16;
  [dados.cliente.nome, dados.cliente.razao, dados.cliente.cnpj ? "CNPJ " + dados.cliente.cnpj : "",
   dados.cliente.endereco, dados.cliente.cidade].filter(Boolean).forEach(l => {
    f.paragrafo(l, PAG.ml, meia, 9.5, false, COR.tinta, 12.5);
  });
  const yEsq = f.y;

  f.y = yTopo;
  const xd = PAG.ml + meia + 18;
  f.escrever(xd, f.y - 8, "EQUIPAMENTO", 8, true, COR.fraca);
  f.y -= 16;
  [dados.equipamento.codigo, dados.equipamento.marcaModelo, dados.equipamento.tipo,
   dados.equipamento.compressor, dados.equipamento.gas].filter(Boolean).forEach(l => {
    f.paragrafo(l, xd, meia, 9.5, false, COR.tinta, 12.5);
  });
  f.y = Math.min(yEsq, f.y) - 10;
  f.risco(PAG.ml, f.y, PAG.w - PAG.mr, f.y, COR.linha, 0.7);
  f.y -= 6;

  /* ── o corpo ── */
  if(dados.problemaRelatado){
    f.titulo("Reclamação do cliente");
    f.paragrafo(dados.problemaRelatado, PAG.ml, f.LU, 10.5, false, COR.tinta, 14);
  }
  if(dados.problemaConstatado){
    f.titulo("Problema constatado");
    f.paragrafo(dados.problemaConstatado, PAG.ml, f.LU, 10.5, false, COR.tinta, 14);
  }

  if((dados.componentes || []).length){
    f.titulo("Ensaios realizados");
    dados.componentes.forEach(c => {
      f.garantir(46);
      f.y -= 4;
      f.escrever(PAG.ml, f.y - 10, c.nome, 10.5, true, COR.tinta);
      f.y -= 17;
      f.paragrafo(c.ensaios, PAG.ml + 10, f.LU - 10, 9.8, false, COR.tinta, 13);
      if(c.conclusao){
        const c1 = /condena|substitu|troca|defeit/i.test(c.conclusao) ? COR.critico : COR.ok;
        f.garantir(14);
        f.escrever(PAG.ml + 10, f.y - 9, "→ " + c.conclusao, 9.8, true, c1);
        f.y -= 16;
      }
      f.y -= 3;
    });
  }

  if(dados.servicoExecutado || (dados.servicos || []).length || dados.criterioPecas===2&&dados.servicosLegadoNaoEstruturado){
    f.titulo("Serviço executado");
    if(dados.servicoExecutado){
      f.paragrafo(dados.servicoExecutado, PAG.ml, f.LU, 10.5, false, COR.tinta, 14);
      if((dados.servicos || []).length) f.y -= 8;
    }
    if(dados.criterioPecas===2&&dados.servicosLegadoNaoEstruturado)f.paragrafo("Histórico de serviços legado não estruturado. Confira a OS original.",PAG.ml,f.LU,9.5,false,COR.fraca,12.5);
    /* O que foi registado na máquina, item a item, com data. É isto que
       responde "o que foi feito" quando o laudo é lido meses depois. */
    (dados.servicos || []).forEach(sv => {
      f.garantir(20);
      f.escrever(PAG.ml, f.y - 9, "•", 10, false, COR.fraca);
      if(dados.criterioPecas===2)f.paragrafo([sv.tipo,sv.quando].filter(Boolean).join(" · "),PAG.ml+12,f.LU-12,10,true,COR.tinta,14);
      else{
        f.escrever(PAG.ml + 12, f.y - 9, sv.tipo, 10, true, COR.tinta);
        f.escrever(PAG.w - PAG.mr - largura(paraWinAnsi(sv.quando), 8.5, false), f.y - 9,
                 sv.quando, 8.5, false, COR.fraca);
        f.y -= 14;
      }
      if(sv.peca)    f.paragrafo(sv.peca,    PAG.ml + 12, f.LU - 12, 9.5, false, COR.tinta, 12.5);
      if(sv.detalhe) f.paragrafo(sv.detalhe, PAG.ml + 12, f.LU - 12, 9.5, false, COR.fraca, 12.5);
      f.y -= 5;
    });
  }

  if(dados.criterioPecas===2){
    f.titulo("Peças declaradas substituídas nesta revisão");
    if(!dados.pecas?.length)f.paragrafo("Nenhuma peça foi declarada nesta revisão. Isto não comprova ausência de troca.",PAG.ml,f.LU,9.5,false,COR.fraca,12.5);
    (dados.pecas||[]).forEach(p=>{
      f.paragrafo(p.qtd+" × "+p.descricao+" · declaração confirmada pelo técnico ("+
        (p.origem==="orcado"?"referência do orçamento":p.origem==="anterior"?"referência da revisão anterior":"registro manual")+")",PAG.ml,f.LU,10,false,COR.tinta,13.5);
    });
    if(dados.aprovado){
      f.titulo("Orçamento aprovado — referência de valores");
      f.paragrafo("A aprovação do orçamento não comprova execução, substituição ou valor cobrado.",PAG.ml,f.LU,9.5,false,COR.fraca,12.5);
      (dados.pecasOrcadas||[]).forEach(p=>f.paragrafo(String(p.qtd??"Não informado")+" × "+String(p.descricao||"Peça sem descrição")+
        " · Valor orçado: "+(centavosLinha(p)===null?"Não informado":reais(centavosLinha(p)/100)),PAG.ml,f.LU,10,false,COR.tinta,13.5));
      if(dados.totais)f.paragrafo("Total do orçamento aprovado: "+dados.totais,PAG.ml,f.LU,10.5,true,COR.tinta,14);
    }
  }else if((dados.pecas || []).length){
    f.titulo("Peças substituídas");
    dados.pecas.forEach(p => {
      f.garantir(15);
      f.escrever(PAG.ml, f.y - 9, "•", 10, false, COR.fraca);
      const t = p.qtd ? p.qtd + " × " + p.descricao : p.descricao;
      f.paragrafo(t, PAG.ml + 12, f.LU - 12 - (p.valor ? 90 : 0), 10, false, COR.tinta, 13.5);
      if(p.valor){
        f.escrever(PAG.w - PAG.mr - largura(paraWinAnsi(p.valor), 10, true), f.y + 13.5 - 9,
                 p.valor, 10, true, COR.tinta);
      }
    });
    if(dados.totais){
      f.y -= 6;
      f.risco(PAG.ml, f.y, PAG.w - PAG.mr, f.y, COR.linha, 0.7);
      f.y -= 16;
      f.escrever(PAG.ml, f.y, "Total do serviço", 10, true, COR.tinta);
      f.escrever(PAG.w - PAG.mr - largura(paraWinAnsi(dados.totais), 11, true), f.y,
               dados.totais, 11, true, COR.marca);
      f.y -= 18;
    }
  }

  /* ── ficha técnica: o que a máquina tem, peça por peça ──
     Vai depois do serviço de propósito: primeiro o que foi feito,
     depois como a máquina ficou. */
  if(((dados.ficha || {}).itens || []).length){
    f.titulo("Ficha técnica do equipamento");
    if(dados.ficha.desde){
      f.paragrafo("Ficha original de " + dados.ficha.desde + ".", PAG.ml, f.LU, 9, false, COR.fraca, 12);
      f.y -= 4;
    }
    f.paragrafo("Comparação de registros; não comprova troca física.",PAG.ml,f.LU,8.5,false,COR.fraca,11.5);
    dados.ficha.itens.forEach(it => {
      f.garantir(24);
      f.escrever(PAG.ml, f.y - 9, it.tipo, 10, true, COR.tinta);
      const marca = paraWinAnsi(it.estado);
      f.escrever(PAG.w - PAG.mr - largura(marca, 8, true), f.y - 9, it.estado, 8, true,
               it.estado === "original" ? COR.fraca : COR.marca);
      f.y -= 13;
      if(it.resumo) f.paragrafo(it.resumo, PAG.ml + 12, f.LU - 12, 9.5, false, COR.tinta, 12.5);
      if(it.era)    f.paragrafo("era: " + it.era, PAG.ml + 12, f.LU - 12, 8.5, false, COR.fraca, 11.5);
      f.y -= 5;
    });
  }

  if(dados.recomendacoes){
    f.titulo("Recomendações");
    f.paragrafo(dados.recomendacoes, PAG.ml, f.LU, 10.5, false, COR.tinta, 14);
  }

  /* ── fotos ── */
  const fotos = (dados.fotos || []).map(id => imagens[id]).filter(Boolean);
  if(fotos.length || dados.fotosIndisponiveis){
    f.titulo("Registro fotográfico", fotos.length?200:35);
    if(dados.fotosIndisponiveis)f.paragrafo(dados.fotosIndisponiveis+" referência(s) não exibida(s): vínculo, acesso ou formato de imagem não confirmado.",PAG.ml,f.LU,9,false,COR.fraca,12);
    fotos.forEach(img => {
      const larg = Math.min(f.LU, 330);
      const alt = larg * img.h / img.w;
      f.garantir(alt + 14);
      f.cru("q " + n2(larg) + " 0 0 " + n2(alt) + " " + n2(PAG.ml) + " " +
               n2(f.y - alt) + " cm /" + img.nome + " Do Q");
      f.y -= alt + 14;
    });
  }

  /* ── assinaturas ── */
  f.garantir(96);
  f.y -= 24;
  f.risco(PAG.ml, f.y, PAG.w - PAG.mr, f.y, COR.linha, 0.7);
  f.y -= 34;
  const larguraAss = (f.LU - 30) / 2;
  f.risco(PAG.ml, f.y, PAG.ml + larguraAss, f.y, COR.tinta, 0.7);
  f.risco(PAG.ml + larguraAss + 30, f.y, PAG.w - PAG.mr, f.y, COR.tinta, 0.7);
  f.y -= 12;
  f.escrever(PAG.ml, f.y, dados.tecnico || "Técnico responsável", 9, false, COR.tinta);
  f.escrever(PAG.ml + larguraAss + 30, f.y, dados.cliente.nome || "Cliente", 9, false, COR.tinta);
  f.y -= 11;
  f.escrever(PAG.ml, f.y, "Técnico responsável", 8, false, COR.fraca);
  f.escrever(PAG.ml + larguraAss + 30, f.y, "Recebido por", 8, false, COR.fraca);

  f.rodape(dados.dataLaudo, "laudo");

  return f.paginas;
}

function escreverPDF(paginas, imagens, dados){
  const partes = [], offsets = {};
  let tam = 0, proximo = 1;

  const emitir = u8 => { partes.push(u8); tam += u8.length; };
  const alocar = () => proximo++;
  function objeto(num, corpo, fluxo){
    offsets[num] = tam;
    emitir(bytesLatin(num + " 0 obj\n" + corpo));
    if(fluxo){
      emitir(bytesLatin("\nstream\n"));
      emitir(fluxo);
      emitir(bytesLatin("\nendstream"));
    }
    emitir(bytesLatin("\nendobj\n"));
  }

  const nCatalogo = alocar(), nPaginas = alocar(), nF1 = alocar(), nF2 = alocar(), nInfo = alocar();
  const listaImg = Object.keys(imagens).map(k => imagens[k]);
  listaImg.forEach(img => { img.num = alocar(); });

  const nPag = [], nConteudo = [];
  paginas.forEach(() => { nPag.push(alocar()); nConteudo.push(alocar()); });

  emitir(bytesLatin("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n"));
  objeto(nCatalogo, "<< /Type /Catalog /Pages " + nPaginas + " 0 R >>");

  const recImg = listaImg.map(i => "/" + i.nome + " " + i.num + " 0 R").join(" ");
  objeto(nPaginas,
    "<< /Type /Pages /Count " + paginas.length +
    " /Kids [" + nPag.map(n => n + " 0 R").join(" ") + "]" +
    " /MediaBox [0 0 " + n2(PAG.w) + " " + n2(PAG.h) + "]" +
    " /Resources << /Font << /F1 " + nF1 + " 0 R /F2 " + nF2 + " 0 R >>" +
    (recImg ? " /XObject << " + recImg + " >>" : "") + " >> >>");

  objeto(nF1, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  objeto(nF2, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");

  const carimbo = "D:" + new Date().toISOString().slice(0,19).replace(/[-:T]/g,"") + "Z";
  objeto(nInfo,
    "<< /Title (" + escPDF(paraWinAnsi(dados.tituloPDF ||
      ("Laudo técnico " + (dados.numeroLaudo || dados.numero)))) + ")" +
    " /Author (" + escPDF(paraWinAnsi(dados.tecnico || "Giba Soluções")) + ")" +
    " /Creator (Chopeiras) /Producer (Chopeiras) /CreationDate (" + carimbo + ") >>");

  listaImg.forEach(img => {
    objeto(img.num,
      "<< /Type /XObject /Subtype /Image /Width " + img.w + " /Height " + img.h +
      " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
      img.bytes.length + " >>", img.bytes);
  });

  paginas.forEach((pgOps, i) => {
    const fluxo = bytesLatin(pgOps.join("\n"));
    objeto(nConteudo[i], "<< /Length " + fluxo.length + " >>", fluxo);
    objeto(nPag[i], "<< /Type /Page /Parent " + nPaginas + " 0 R /Contents " +
                    nConteudo[i] + " 0 R >>");
  });

  const inicioXref = tam, total = proximo;
  let xref = "xref\n0 " + total + "\n0000000000 65535 f \n";
  for(let n = 1; n < total; n++){
    xref += ("0000000000" + (offsets[n] || 0)).slice(-10) + " 00000 n \n";
  }
  xref += "trailer\n<< /Size " + total + " /Root " + nCatalogo + " 0 R /Info " + nInfo +
          " 0 R >>\nstartxref\n" + inicioXref + "\n%%EOF\n";
  emitir(bytesLatin(xref));

  return new Blob(partes, {type:"application/pdf"});
}

/* ═══════════════════════════════════════════════════════════════════
   LAUDO

   O texto dos ensaios não é inventado aqui: veio da tabela "Testando
   cada peça do diagrama" do app de compressores, escrita pelo Giba e
   marcada lá como CAMPO — critério de técnico, não do fabricante.

   Nenhum ensaio entra sozinho no laudo. O técnico escolhe o que de
   facto mediu, e o texto fica editável: um laudo que descreve um
   ensaio que não foi feito é pior do que laudo nenhum, porque é
   assinado por quem o entrega.
   ═══════════════════════════════════════════════════════════════════ */
const ENSAIOS = [
  {nome:"Protetor térmico", origem:"CAMPO", texto:
    "Continuidade entre os dois terminais no ohmímetro. Sem continuidade a frio, sem ter " +
    "disparado, o componente está condenado."},

  {nome:"Relé de partida magnético", origem:"CAMPO", texto:
    "Resistência da bobina no ohmímetro — poucos ohms, é enrolamento de fio grosso."},

  {nome:"Relé de partida voltimétrico", origem:"CAMPO", texto:
    "Escala 20 kΩ para testar a bobina, entre os terminais 5 e 2. Escala 200 Ω para testar o " +
    "contato, entre 2 e 1 — deve haver continuidade com o relé em repouso, ao contrário do " +
    "relé de corrente comum."},

  {nome:"Capacitor de partida", origem:"CAMPO", texto:
    "Capacitor descarregado antes de qualquer medição, com resistor de 150 kΩ 2 W entre os " +
    "terminais — nunca em curto direto. Medido no capacímetro e comparado com o valor " +
    "impresso no corpo."},

  {nome:"Capacitor permanente", origem:"CAMPO", texto:
    "Mesmo procedimento do capacitor de partida: descarregado antes, medido no capacímetro e " +
    "comparado com o valor impresso no corpo."},

  {nome:"Válvula solenoide", origem:"CAMPO", texto:
    "Resistência da bobina no ohmímetro. Conferida a tensão de alimentação e verificada a " +
    "atração magnética com a bobina energizada, encostando objeto ferroso no núcleo."},

  {nome:"Micromotor do ventilador", origem:"CAMPO", texto:
    "Eixo verificado quanto a giro livre, sem travamento. Resistência da bobina do motor e " +
    "tensão de alimentação medidas. Motor energizado diretamente para confirmar rotação."},

  {nome:"Pressostato de alta (cartucho)", origem:"CAMPO", texto:
    "Continuidade no ohmímetro entre os dois terminais, que deve fechar. Com manifold, " +
    "aplicada pressão para confirmar o desarme no ponto de ajuste."},

  {nome:"Pressostato de baixa (KP1)", origem:"CAMPO", texto:
    "Verificado o corte e o religamento pela pressão de sucção, com manifold, contra os " +
    "pontos de ajuste do equipamento."},

  {nome:"Compressor — checklist completo", origem:"CAMPO", texto:
    "Isolação para a carcaça verificada: nenhum terminal apresenta continuidade com a " +
    "carcaça. Medida a resistência entre as três combinações de terminais e identificados " +
    "comum, start e run pela resistência. Ligação direta com medição de corrente e teste de " +
    "compressão com manifold."},

  {nome:"Estanqueidade e carga", origem:"CAMPO", texto:
    "Sistema pressurizado e verificado quanto a vazamento. Vácuo aplicado antes da carga, e " +
    "carga de gás refrigerante conferida pelas pressões de trabalho."}
];

/* Aviso que anda junto do relé e do protetor: os testes são opostos, e
   trocar um pelo outro condena peça boa e aprova peça ruim. */
const AVISO_RELE = "Relé de corrente e protetor térmico têm testes opostos: em repouso e frio, " +
  "o contato do relé está aberto e o do protetor está fechado. Relé colado fechado mantém o " +
  "enrolamento de partida energizado e queima o compressor em poucos dias.";

function podeLaudo(o){
  return ["concluido", "entrega_agendada", "entregue", "orcamento_reprovado"].includes(o.status);
}

/* ── o que os dois lados veem, depois de emitido ── */
function revisaoLaudo(l){return Number.isSafeInteger(l?.revisao)&&l.revisao>0?l.revisao:1;}
function estadoVinculoLaudo(l,o){
  if(!l||!o)return "divergente";
  const ctx=l.contexto,novo=l.versaoVinculo===1;
  const presente=v=>typeof v==="string"&&v.trim().length>0;
  if(!ctx||typeof ctx!=="object"||Array.isArray(ctx))return novo||l.criterioPecas===2?"incompleto":"legado";
  if(!presente(o.id)||!presente(o.clienteId)||!presente(o.chopeiraId)||!presente(String(o.numero??"")))return "incompleto";
  if(!presente(ctx.clienteId)||!presente(ctx.chopeiraId)||!presente(ctx.numero))return "incompleto";
  if(ctx.clienteId!==o.clienteId||ctx.chopeiraId!==o.chopeiraId||ctx.numero!==String(o.numero))return "divergente";
  if(novo&&!presente(ctx.ordemId))return "incompleto";
  if(ctx.ordemId!==undefined&&ctx.ordemId!==o.id)return "divergente";
  if(!ctx.cliente||!ctx.equipamento||!ctx.ficha||!Array.isArray(ctx.ficha.itens)||!Array.isArray(ctx.servicos)||!Array.isArray(ctx.fotos)||
    (l.criterioPecas===2&&!Array.isArray(ctx.pecasOrcadas)))return "incompleto";
  // Histórico sem ID foi gravado por versões anteriores. Se o número
  // também identifica outra OS conhecida do mesmo vínculo, não inferir.
  if(!presente(ctx.ordemId)&&ordensDaConta().some(x=>x.id!==o.id&&x.clienteId===o.clienteId&&x.chopeiraId===o.chopeiraId&&String(x.numero??"")===ctx.numero))
    return "ambiguo";
  return "confirmado";
}
function laudoVinculado(l,o){return estadoVinculoLaudo(l,o)==="confirmado";}
function mensagemVinculoLaudo(l,o){
  const estado=estadoVinculoLaudo(l,o);
  return estado==="legado"?"Registro legado preservado. O contexto documental original não foi armazenado; não será reconstruído como PDF.":
    estado==="ambiguo"?"Número de OS coincide com outro registro neste vínculo. Laudo preservado; confira manualmente.":
    estado==="incompleto"?"Contexto documental incompleto. Laudo preservado; não será reconstruído.":
    "Laudo indisponível neste vínculo. Confira a empresa, equipamento e OS.";
}
function historicoLaudos(o){return Array.isArray(o.laudosAnteriores)?o.laudosAnteriores:[];}
function blocoHistoricoLaudo(o){
  const anteriores=historicoLaudos(o);
  if(!anteriores.length)return "";
  return '<h3>Revisões anteriores preservadas</h3>'+anteriores.map((l,i)=>{
    if(!laudoVinculado(l,o))return '<div class="esc">'+esc(mensagemVinculoLaudo(l,o))+'</div>';
    return '<details class="itemOrc"><summary>'+esc(l.numero||"Laudo anterior")+' · Revisão '+revisaoLaudo(l)+' · '+esc(quando(l.emitidoEm))+'</summary>'+
      (l.tecnico?'<div class="esc">Técnico: '+esc(l.tecnico)+'</div>':'')+
      (l.problemaConstatado?'<div><b>Problema constatado</b><div class="muted" style="white-space:pre-wrap">'+esc(l.problemaConstatado)+'</div></div>':'')+
      (Array.isArray(l.componentes)?l.componentes.filter(Boolean).map(x=>'<div><b>'+esc(x.nome)+'</b><div style="white-space:pre-wrap">'+esc(x.ensaios)+'</div><div>'+esc(x.conclusao)+'</div></div>').join(""):'')+
      (l.servicoExecutado?'<div><b>Serviço executado</b><div style="white-space:pre-wrap">'+esc(l.servicoExecutado)+'</div></div>':'')+
      (l.recomendacoes?'<div><b>Recomendações</b><div style="white-space:pre-wrap">'+esc(l.recomendacoes)+'</div></div>':'')+
      (Array.isArray(l.pecas)&&l.pecas.length?'<div><b>'+(l.criterioPecas===2?'Peças declaradas substituídas nesta revisão':'Peças registradas')+'</b><div>'+l.pecas.filter(Boolean).map(p=>esc(p.qtd)+' × '+esc(p.descricao)+(l.criterioPecas!==2&&l.contexto?.aprovado?' · '+esc(valorOrcTexto(p.valorUnit)):'')).join("<br>")+'</div></div>':'')+
      (l.contexto?'<div class="btns"><button class="btn sm" id="btPdfRev'+i+'" onclick="baixarLaudo('+i+')">Baixar PDF da revisão</button>'+
        '<button class="btn sm" id="btShareRev'+i+'" onclick="baixarLaudo('+i+',\'compartilhar\')">Compartilhar PDF da revisão</button></div>':
        '<div class="esc">Registro legado preservado. O contexto documental original não foi armazenado; não será reconstruído como PDF antigo.</div>')+'</details>';
  }).join("");
}
function blocoLaudo(o){
  const l = o.laudo;
  if(!l) return EU.admin && podeLaudo(o)
    ? '<h3>Laudo</h3><div class="btns" style="margin-top:0">' +
      '<button class="btn pri" onclick="montarLaudoForm()">Emitir o laudo</button></div>' +
      '<div class="esc">O laudo é o documento que fica com o cliente: o que foi constatado, ' +
      'o que foi ensaiado e o que foi trocado.</div>'
    : '';

  if(!laudoVinculado(l,o))return '<h3>Laudo</h3><div class="alert yel">'+esc(mensagemVinculoLaudo(l,o))+'</div>'+blocoHistoricoLaudo(o);
  const comp = (l.componentes || []).map(c =>
    '<div style="margin-bottom:10px">' +
      '<div style="font-weight:700">' + esc(c.nome) + '</div>' +
      '<div class="muted" style="white-space:pre-wrap">' + esc(c.ensaios) + '</div>' +
      (c.conclusao ? '<div style="font-weight:700;color:' +
        (/condena|substitu|troca|defeit/i.test(c.conclusao) ? 'var(--danger)' : 'var(--ok)') +
        '">→ ' + esc(c.conclusao) + '</div>' : '') +
    '</div>').join("");

  return '<h3>Laudo</h3>' +
    '<div class="alert grn" style="margin-top:0"><b>Laudo emitido</b> em ' +
      esc(quando(l.emitidoEm)) + (l.tecnico ? ' por ' + esc(l.tecnico) : '') + ' · Revisão '+revisaoLaudo(l)+'.</div>' +
    '<div class="esc">A revisão conserva seu contexto e referências de evidência.</div>' +
    (l.problemaConstatado ? '<div style="margin-top:10px"><b>Problema constatado</b>' +
      '<div class="muted" style="white-space:pre-wrap">' + esc(l.problemaConstatado) + '</div></div>' : '') +
    (comp ? '<div style="margin-top:12px"><b>Ensaios realizados</b><div style="margin-top:6px">' +
      comp + '</div></div>' : '') +
    (l.servicoExecutado ? '<div style="margin-top:6px"><b>Serviço executado</b>' +
      '<div class="muted" style="white-space:pre-wrap">' + esc(l.servicoExecutado) + '</div></div>' : '') +
    (l.recomendacoes ? '<div style="margin-top:10px"><b>Recomendações</b>' +
      '<div class="muted" style="white-space:pre-wrap">' + esc(l.recomendacoes) + '</div></div>' : '') +
    '<div class="btns">' +
      '<button class="btn pri" id="btPdf" onclick="baixarLaudo()">Baixar o PDF</button>' +
      '<button class="btn" id="btShare" onclick="baixarLaudo(null,\'compartilhar\')">Compartilhar PDF</button>' +
      (EU.admin ? '<button class="btn" onclick="montarLaudoForm()">Refazer como revisão</button>' : '') +
    '</div>'+blocoHistoricoLaudo(o);
}

/* ── o formulário, só do lado do Giba ── */
function montarLaudoForm(){
  const o=editando?.dados,l=o?.laudo;
  if(!EU.admin || !ordemVisivel(o) || lerEnvioFicha())return toast("Confira a alteração anterior antes de emitir laudo.","err");
  if((!l && !podeLaudo(o)) || (l && !laudoVinculado(l,o)))return toast("Confira a situação e vínculo da OS.","err");
  const pecasDoOrcamento=pecasOrcadasLaudo(o);
  editando.laudo = {
    problemaConstatado: l ? l.problemaConstatado : "",
    componentes: l ? JSON.parse(JSON.stringify(l.componentes || [])) : [],
    servicoExecutado: l ? l.servicoExecutado : "",
    recomendacoes: l ? l.recomendacoes : "",
    pecas:[],pecasOrcadas:pecasDoOrcamento,pecasAnteriores:JSON.parse(JSON.stringify(Array.isArray(l?.pecas)?l.pecas:[])),
    quantidadesPecas:{},manualDesc:"",manualQtd:"",
    tecnico: l ? l.tecnico : (EU.nome || "Giba Soluções")
  };
  editando.modo = "laudo";
  verOrdem();
}

function pecasOrcadasLaudo(o){
  if(o.decisaoCliente?.valor!=="aprovado"||!Array.isArray(o.orcamento?.itens))return [];
  return o.orcamento.itens.map((p,indice)=>({p,indice})).filter(x=>x.p?.tipo==="peca")
    .map(({p,indice})=>({indice,descricao:p.descricao??"",qtd:p.qtd??null,valorUnit:p.valorUnit??null,pecaId:p.pecaId??null}));
}
function campoQtdPecaLaudo(origem,i,v){
  const e=editando?.laudo;if(e&&!e.gravando)e.quantidadesPecas[origem+":"+i]=v;
}
function campoManualPecaLaudo(k,v){
  const e=editando?.laudo;if(e&&!e.gravando&&["manualDesc","manualQtd"].includes(k))e[k]=v;
}
function confirmarPecaLaudo(origem,i){
  const e=editando?.laudo;if(!e||e.gravando||!["orcado","anterior","manual"].includes(origem))return;
  const p=origem==="orcado"?e.pecasOrcadas[i]:origem==="anterior"?e.pecasAnteriores[i]:{descricao:e.manualDesc};
  const desc=String(p?.descricao||"").trim(),qtd=decimalCadastro(origem==="manual"?e.manualQtd:e.quantidadesPecas[origem+":"+i],3);
  if(!desc||qtd===null||qtd<=0)return toast("Informe descrição e quantidade realmente substituída (até três casas).","err");
  if(e.pecas.some(x=>normalBusca(x.descricao)===normalBusca(desc)))return toast("Peça já declarada. Confira a quantidade ou retire a linha anterior.","err");
  if(!confirm("Declarar que "+qtd+" × "+desc+" foi realmente substituída nesta OS? Isso não confirma valor cobrado nem muda o orçamento."))return;
  e.pecas.push({descricao:desc,qtd,origem,referencia:origem==="orcado"?p.indice:origem==="anterior"?i:null,confirmada:true});
  if(origem==="manual"){e.manualDesc="";e.manualQtd="";}
  else delete e.quantidadesPecas[origem+":"+i];
  verOrdem();
}
function formLaudo(){
  const e = editando.laudo;
  const usados = e.componentes.map(c => c.nome);

  const cartaoComp = (c, i) =>
    '<div class="itemOrc">' +
      '<div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline">' +
        '<b>' + esc(c.nome) + '</b>' +
        '<button class="btn dg sm" aria-label="Tirar ensaio '+(i+1)+'" onclick="tirarEnsaio(' + i + ')">×</button>' +
      '</div>' +
      '<label style="margin-top:8px">Ensaios (edite para o que você fez de verdade)</label>' +
      '<textarea aria-label="Ensaios do componente '+(i+1)+'" oninput="mudarEnsaio(' + i + ',\'ensaios\',this.value)" ' +
        'style="min-height:88px">' + esc(c.ensaios) + '</textarea>' +
      '<label>Conclusão</label>' +
      '<input aria-label="Conclusão do ensaio '+(i+1)+'" value="' + esc(c.conclusao || "") + '" list="conclusoes" ' +
        'placeholder="componente condenado, substituído" ' +
        'oninput="mudarEnsaio(' + i + ',\'conclusao\',this.value)">' +
    '</div>';

  return '<div style="border-top:1px solid var(--line);margin-top:16px;padding-top:4px">' +
    '<h3>'+(editando.dados.laudo?"Nova revisão do laudo":"Emitir o laudo")+'</h3>' +
    (editando.dados.laudo?'<div class="alert yel">A versão anterior será preservada. Corrija somente o que foi conferido; não substitua evidências históricas.</div>':'') +
    '<div class="alert blu" style="margin-top:0">Os textos de ensaio vêm da sua tabela de testes ' +
      'do app de compressores. <b>Escolha só o que você mediu</b>, e corrija o texto se o ' +
      'ensaio foi outro — quem assina é você.</div>' +

    '<label for="l_constatado">Problema constatado</label>' +
    '<textarea id="l_constatado" placeholder="Pressostato de baixa não fechava o contato, ' +
      'deixando o compressor sem partir." style="min-height:80px" oninput="mudarCampoLaudo(\'problemaConstatado\',this.value)">' +
      esc(e.problemaConstatado) + '</textarea>' +

    '<h3>Ensaios realizados</h3>' +
    (e.componentes.length ? e.componentes.map(cartaoComp).join("") :
      '<div class="esc">Nenhum ensaio no laudo ainda.</div>') +
    '<datalist id="conclusoes">' +
      ['componente aprovado no ensaio','componente condenado, substituído',
       'dentro do valor especificado','fora do valor especificado',
       'sem continuidade, condenado','substituído por peça nova'].map(c =>
        '<option value="' + esc(c) + '"></option>').join("") +
    '</datalist>' +
    '<label for="l_ensaio">Acrescentar ensaio</label>' +
    '<select id="l_ensaio" onchange="porEnsaio(this)">' +
      '<option value="">— escolha o componente —</option>' +
      ENSAIOS.map((s, i) => '<option value="' + i + '"' +
        (usados.includes(s.nome) ? " disabled" : "") + '>' + esc(s.nome) + '</option>').join("") +
      '<option value="livre">— outro, escrevo eu —</option>' +
    '</select>' +

    '<h3>Serviço executado</h3>' +
    '<textarea aria-label="Serviço executado" id="l_servico" placeholder="Substituído o pressostato de baixa, refeita a ' +
      'conexão elétrica e testado o ciclo completo." style="min-height:80px" oninput="mudarCampoLaudo(\'servicoExecutado\',this.value)">' +
      esc(e.servicoExecutado) + '</textarea>' +

    '<h3>Peças do orçamento aprovado</h3>' +
    '<div class="esc">Aprovação não comprova execução nem substituição. Os valores abaixo são apenas orçados.</div>'+
    (e.pecasOrcadas.length?e.pecasOrcadas.map((p,i)=>'<div class="itemOrc"><div>'+esc(p.qtd??"Não informado")+' × '+esc(p.descricao)+'</div><div class="dt">Valor orçado: '+esc(centavosLinha(p)===null?"Não informado":reais(centavosLinha(p)/100))+'</div><label for="qtdOrcada'+i+'">Quantidade realmente substituída</label><input id="qtdOrcada'+i+'" inputmode="decimal" value="'+esc(e.quantidadesPecas["orcado:"+i]||"")+'" oninput="campoQtdPecaLaudo(\'orcado\','+i+',this.value)"><button class="btn sm" onclick="confirmarPecaLaudo(\'orcado\','+i+')">Declarar substituição</button></div>').join(""):'<div class="esc">Nenhuma peça de orçamento aprovado.</div>')+
    (e.pecasAnteriores.length?'<h3>Referência da revisão anterior</h3><div class="esc">Registros preservados no laudo anterior; reconfirme somente o que foi verificado para esta revisão.</div>'+e.pecasAnteriores.map((p,i)=>'<div class="itemOrc"><div>'+esc(p?.qtd??"Não informado")+' × '+esc(p?.descricao||"")+'</div><label for="qtdAnterior'+i+'">Quantidade reconfirmada</label><input id="qtdAnterior'+i+'" inputmode="decimal" value="'+esc(e.quantidadesPecas["anterior:"+i]||"")+'" oninput="campoQtdPecaLaudo(\'anterior\','+i+',this.value)"><button class="btn sm" onclick="confirmarPecaLaudo(\'anterior\','+i+')">Reconfirmar substituição</button></div>').join(""):'')+
    '<h3>Peças declaradas substituídas nesta revisão</h3>'+
    (e.pecas.length?e.pecas.map((p,i)=>'<div class="itemOrc"><div>'+esc(p.qtd)+' × '+esc(p.descricao)+'</div><div class="dt">Declaração confirmada; sem valor cobrado atribuído.</div><button class="btn dg sm" onclick="tirarPecaLaudo('+i+')">Retirar declaração</button></div>').join(""):'<div class="esc">Nenhuma peça declarada nesta revisão. Não significa necessariamente que não houve troca.</div>')+
    '<label for="pecaManualLaudo">Peça substituída não listada (descrição)</label><input id="pecaManualLaudo" value="'+esc(e.manualDesc||"")+'" oninput="campoManualPecaLaudo(\'manualDesc\',this.value)">'+
    '<label for="qtdManualLaudo">Quantidade realmente substituída</label><input id="qtdManualLaudo" inputmode="decimal" value="'+esc(e.manualQtd||"")+'" oninput="campoManualPecaLaudo(\'manualQtd\',this.value)"><button class="btn sm" onclick="confirmarPecaLaudo(\'manual\',0)">Declarar peça manual</button>' +

    '<h3>Recomendações</h3>' +
    '<textarea aria-label="Recomendações" id="l_recomenda" placeholder="Recomendada a limpeza do condensador a cada ' +
      'três meses." oninput="mudarCampoLaudo(\'recomendacoes\',this.value)">' + esc(e.recomendacoes) + '</textarea>' +

    '<label for="l_tecnico">Assina o laudo</label>' +
    '<input id="l_tecnico" value="' + esc(e.tecnico) + '" oninput="mudarCampoLaudo(\'tecnico\',this.value)">' +

    '<div class="btns">' +
      '<button class="btn pri" id="btLaudo" onclick="salvarLaudo()">Salvar o laudo</button>' +
      '<button class="btn" onclick="editando.modo=null;verOrdem()">Cancelar</button>' +
    '</div>' +
  '</div>';
}

function mudarCampoLaudo(k,v){if(!editando.laudo.gravando)editando.laudo[k]=v;}
function porEnsaio(sel){
  if(editando.laudo.gravando)return;
  const v = sel.value;
  sel.value = "";
  if(!v) return;
  if(v === "livre"){
    const nome = prompt("Nome do componente ou do ensaio:");
    if(!nome || !nome.trim()) return;
    editando.laudo.componentes.push({nome:nome.trim(), ensaios:"", conclusao:""});
  } else {
    const s = ENSAIOS[Number(v)];
    if(!s) return;
    const releOuProtetor = /relé|protetor/i.test(s.nome);
    editando.laudo.componentes.push({
      nome: s.nome,
      ensaios: s.texto + (releOuProtetor ? "\n\n" + AVISO_RELE : ""),
      conclusao: ""
    });
  }
  verOrdem();
}
function mudarEnsaio(i, campo, valor){
  const c = editando.laudo.componentes[i];
  if(c && !editando.laudo.gravando) c[campo] = valor;      /* sem redesenhar: o cursor ficaria para trás */
}
function tirarEnsaio(i){if(editando.laudo.gravando)return;editando.laudo.componentes.splice(i,1);verOrdem();}
function tirarPecaLaudo(i){if(editando.laudo.gravando)return;editando.laudo.pecas.splice(i,1);verOrdem();}

function contextoLaudo(o,c,cho,fotoProvas=[],criterioNovo=false,ordemId=null){
  const comparacao=compararComponentes(cho.fichaOriginal?.itens,cho.componentes);
  const itens=comparacao.atuais.map(({novo:x,antes,estado})=>({
    tipo:String(x.tipo||""),resumo:resumoRegistroComponente(x),
    estado:!cho.fichaOriginal?"sem referência":estado==="igual"?"registro igual":estado==="revisado"?"dados revistos":"novo registro",
    era:estado==="revisado"?resumoRegistroComponente(antes):""
  }));
  comparacao.retirados.forEach(x=>itens.push({tipo:String(x.tipo||""),resumo:"",estado:"não consta",era:resumoRegistroComponente(x)}));
  const aprovado=o.decisaoCliente?.valor==="aprovado";
  return {
    clienteId:o.clienteId,chopeiraId:o.chopeiraId,numero:String(o.numero||""),chopeiraCodigo:String(o.chopeiraCodigo||""),
    ...(ordemId?{ordemId}:{}),
    cliente:{nome:String(c.nomeFantasia||c.razaoSocial||""),razao:c.razaoSocial&&c.nomeFantasia?String(c.razaoSocial):"",
      cnpj:c.cnpj?cnpjFormatado(c.cnpj):"",endereco:String(c.endereco||""),cidade:[c.cidade,c.uf].filter(Boolean).join(" · ")},
    equipamento:{codigo:"Chopeira "+(cho.codigo||o.chopeiraCodigo||""),marcaModelo:[cho.marca,cho.modelo].filter(Boolean).join(" "),
      tipo:cho.tipo?cho.tipo+(cho.torneiras?" · "+cho.torneiras+" torneiras":""):"",
      compressor:[cho.compressorMarca,cho.compressorModelo,cho.compressorHp].filter(Boolean).join(" "),
      gas:cho.compressorGas?"Gás "+cho.compressorGas:""},
    problemaRelatado:String(o.problemaRelatado||""),
    ficha:{desde:cho.fichaOriginal?dataCurta(dataCivil(cho.fichaOriginal.quando)):"",itens},
    servicos:(Array.isArray(o.servicos)?o.servicos:[]).map(x=>{
      if(!criterioNovo)return {quando:dataCurta(String(x.quando).slice(0,10)),tipo:String(x.tipo||""),detalhe:String(x.detalhe||""),peca:x.componente?String(x.componente.tipo||"")+": "+resumoComponente(x.componente):""};
      const confirmado=trocaDeclaradaRelatorio(x),dia=dataCivil(x?.quando);
      return {quando:dia?formatoDataRelatorio(dia):"",tipo:String(x?.tipo||"Serviço sem tipo informado"),detalhe:String(x?.detalhe||""),
        peca:x?.componente?(confirmado?"Troca declarada com confirmação registrada: ":"Componente documentado, sem confirmação estruturada de troca: ")+String(x.componente.tipo||"")+" — "+resumoRegistroComponente(x.componente)+
          (confirmado&&x.substituicao.anterior?"; anterior: "+String(x.substituicao.anterior.tipo||"")+" — "+resumoRegistroComponente(x.substituicao.anterior):"")+
          (confirmado&&x.substituicao.modo==="acrescentar"?"; registro anterior não identificado":"")+
          (confirmado&&x.substituicao.mesmosDados===true?"; dados anterior e posterior iguais":""):"",quandoOriginal:String(x?.quando??""),componente:x?.componente?JSON.parse(JSON.stringify(x.componente)):null,
        substituicao:x?.substituicao?JSON.parse(JSON.stringify(x.substituicao)):null};
    }),
    ...(criterioNovo?{pecasOrcadas:pecasOrcadasLaudo(o),servicosLegadoNaoEstruturado:o.servicos!=null&&!Array.isArray(o.servicos)}:{}),
    aprovado,totais:aprovado&&o.orcamento?valorOrcTexto(o.orcamento.total):"",
    fotos:Array.isArray(o.fotos)?o.fotos.slice():[],fotoProvas
  };
}
async function salvarLaudo(){
  if(!EU.admin || editando?.modo!=="laudo" || editando.laudo.gravando || conferindoEnvioFicha)return;
  const tela=editando,e=tela.laudo,o=tela.dados,conta=chaveCarga(),chave=chaveEnvioFicha();
  const vigente=()=>editando===tela && chaveCarga()===conta;
  if(lerEnvioFicha(chave))return toast("Confira a edição anterior antes de emitir o laudo.","err");
  if(!navigator.onLine && !window.__demoLoja)return toast("Sem internet. Preserve o formulário até voltar a conexão.","err");
  if((!o.laudo&&!podeLaudo(o)) || (o.laudo&&!laudoVinculado(o.laudo,o)))
    return toast("Confira a situação e vínculo desta OS.","err");
  if(o.laudosAnteriores!=null && !Array.isArray(o.laudosAnteriores))
    return toast("Histórico legado precisa de conferência manual. Não será substituído.","err");
  if(!o.id||!o.clienteId||!o.chopeiraId||!String(o.numero??"").trim())return toast("Confira a identificação, empresa e equipamento vinculados à OS.","err");
  const anteriores=historicoLaudos(o);
  const laudo={
    problemaConstatado:$("l_constatado").value.trim(),
    componentes:e.componentes.filter(c=>c.nome).map(c=>({nome:c.nome,ensaios:(c.ensaios||"").trim(),conclusao:(c.conclusao||"").trim()})),
    servicoExecutado:$("l_servico").value.trim(),recomendacoes:$("l_recomenda").value.trim(),
    pecas:JSON.parse(JSON.stringify(e.pecas||[])),criterioPecas:2,versaoVinculo:1,tecnico:$("l_tecnico").value.trim(),
    emitidoEm:new Date().toISOString(),numero:o.laudo?.numero||numeroLaudo(),
    revisao:o.laudo?anteriores.reduce((max,x)=>Math.max(max,revisaoLaudo(x)),revisaoLaudo(o.laudo))+1:1
  };
  if(laudo.pecas.some(p=>p.confirmada!==true||!String(p.descricao||"").trim()||decimalCadastro(p.qtd,3)===null||p.qtd<=0||!["orcado","anterior","manual"].includes(p.origem)))
    return toast("Confira explicitamente cada peça declarada antes de emitir.","err");
  if(!laudo.problemaConstatado&&!laudo.servicoExecutado)
    return toast("Um laudo sem problema constatado nem serviço executado não diz nada.","err");
  if(!laudo.tecnico)return toast("Informe quem assina o laudo.","err");
  if(o.laudo && !confirm("Emitir a nova revisão? A versão anterior e seu contexto serão preservados."))return;
  const camposOS=["clienteId","chopeiraId","status","numero","chopeiraCodigo","problemaRelatado","laudo","laudosAnteriores","orcamento","decisaoCliente","servicos","fotos"];
  const camposCli=["nomeFantasia","razaoSocial","cnpj","endereco","cidade","uf"];
  const camposMaq=["clienteId","codigo","marca","modelo","tipo","torneiras","compressorMarca","compressorModelo","compressorHp","compressorGas","componentes","fichaOriginal"];
  e.gravando=true;
  const controles=[...$("tela").querySelectorAll("input,textarea,select,button")].map(el=>({el,disabled:el.disabled}));
  controles.forEach(x=>x.el.disabled=true);
  let recibo=null;
  const erro=msg=>Object.assign(new Error(msg),{code:"invalid-argument"});
  const valido=s=>s?.exists && !(s.metadata&&(s.metadata.fromCache||s.metadata.hasPendingWrites));
  try{
    const ref=db.collection("ordens").doc(o.id),cli=db.collection("clientes").doc(o.clienteId),maq=db.collection("chopeiras").doc(o.chopeiraId);
    const baseOS=await provaImportacao(o,camposOS);
    const [s,c,m]=await Promise.all([ref.get({source:"server"}),cli.get({source:"server"}),maq.get({source:"server"})]);
    if(!vigente())return;
    if(!valido(s)||await provaImportacao(s.data(),camposOS)!==baseOS)throw erro("A OS mudou no servidor. Confira antes de emitir.");
    if(!valido(c)||!valido(m)||m.data().clienteId!==o.clienteId)throw erro("Vínculo de empresa/equipamento não confirmado.");
    const atual=s.data(),cliente=c.data(),maquina=m.data();
    const baseCli=await provaImportacao(cliente,camposCli),baseMaq=await provaImportacao(maquina,camposMaq);
    const fotoProvas=[];
    for(const id of (Array.isArray(atual.fotos)?atual.fotos:[])){
      if(!vigente())return;
      let sha=null;
      if(typeof id!=="string"||!id){fotoProvas.push({id:String(id??""),sha:null});continue;}
      try{
        const f=await db.collection("fotos").doc(id).get({source:"server"});
        if(!vigente())return;
        const url=valido(f)?urlFotoOrdem(f.data(),{...atual,id:ref.id}):null;
        if(url && /^data:image\/jpeg;base64,/i.test(url)){
          const bytes=bytesDeDataUrl(url);
          if(bytes[0]===0xff&&bytes[1]===0xd8&&await medirImagem(url))sha=await hashImportacao(url);
        }
      }catch(_){/* ausência explícita, não inventa evidência */}
      fotoProvas.push({id,sha});
    }
    laudo.contexto=contextoLaudo(atual,cliente,maquina,fotoProvas,true,ref.id);
    if(!laudoVinculado(laudo,o))throw erro("Contexto documental não confirmado.");
    if(!vigente())return;
    const mudanca={laudo,naoLidoCliente:true,atualizadoEm:firebase.firestore.FieldValue.serverTimestamp()};
    if(atual.laudo)mudanca.laudosAnteriores=historicoLaudos(atual).concat([atual.laudo]);
    // Margem conservadora: não descartamos revisão ou foto para caber na OS.
    if(new TextEncoder().encode(JSON.stringify({...atual,...mudanca})).length>800000)
      throw erro("O histórico está grande demais para nova revisão. Exporte e confira manualmente; nenhuma versão será apagada.");
    const campos=["laudo","laudosAnteriores"],antes=await provaImportacao(atual,campos),depois=await provaImportacao({...atual,...mudanca},campos);
    if(!vigente())return;
    recibo={colecao:"ordens",id:ref.id,campos,antes,depois};
    if(!guardarEnvioFicha(chave,recibo)){recibo=null;throw erro("Não foi possível guardar recibo; nenhuma gravação iniciada.");}
    await db.runTransaction(async tx=>{
      const osAtual=await tx.get(ref),cliAtual=await tx.get(cli),maqAtual=await tx.get(maq);
      if(!vigente()||!osAtual.exists||!cliAtual.exists||!maqAtual.exists ||
        await provaImportacao(osAtual.data(),camposOS)!==baseOS ||
        await provaImportacao(cliAtual.data(),camposCli)!==baseCli ||
        await provaImportacao(maqAtual.data(),camposMaq)!==baseMaq)
        throw erro("OS, cliente ou ficha mudou durante a emissão. Confira novamente.");
      for(const prova of fotoProvas.filter(x=>x.sha)){
        const f=await tx.get(db.collection("fotos").doc(prova.id));
        const url=f.exists?urlFotoOrdem(f.data(),{...osAtual.data(),id:ref.id}):null;
        if(!url||await hashImportacao(url)!==prova.sha)throw erro("Evidência fotográfica mudou durante a emissão.");
      }
      if(!vigente())throw erro("Conta ou tela mudou durante a emissão.");
      tx.update(ref,mudanca);
    },true);
    retirarEnvioFicha(chave,recibo.id);
    if(!vigente())return;
    await recarregar();
    if(vigente()){await abrirOrdem(o.id);toast(o.laudo?"Revisão emitida e confirmada. Versão anterior preservada.":"Laudo emitido e confirmado. O cliente pode baixar o PDF.","ok");}
  }catch(err){
    if(recibo&&["permission-denied","invalid-argument","firestore/permission-denied","firestore/invalid-argument"].includes(err.code))
      retirarEnvioFicha(chave,recibo.id);
    if(vigente()){
      toast((lerEnvioFicha(chave)?"Laudo sem confirmação. Confira o recibo antes de repetir. ":"Não deu para salvar: ")+(err.message||err),"err");
      controles.forEach(x=>x.el.disabled=x.disabled);
      if($("reciboFicha"))$("reciboFicha").innerHTML=avisoEnvioFicha();
    }
  }finally{e.gravando=false;}
}

/* ── o PDF ── */
async function baixarLaudo(indice=null,modo="baixar"){
  const ficha=editando,o=ficha?.dados,conta=chaveCarga(),empresa=o?.clienteId;
  const escolher=()=>indice===null?o?.laudo:historicoLaudos(o)[indice];
  const l=escolher();
  if(!l || !ordemVisivel(o))return;
  if(!laudoVinculado(l,o))return toast(mensagemVinculoLaudo(l,o),"err");
  const legado=false;
  const ctx=l.contexto,refsFoto=ctx.fotos.slice();
  const vigente=()=>acessoLiberadoNaTela()&&editando===ficha && ficha?.tipo==="verOrdem" && ficha.id===o.id && chaveCarga()===conta &&
    ordemVisivel(o) && o.clienteId===empresa && escolher()===l && laudoVinculado(l,o) &&
    (!legado||JSON.stringify(Array.isArray(o.fotos)?o.fotos:[])===JSON.stringify(refsFoto));
  if(!vigente())return;
  const ids=indice===null?["btPdf","btShare"]:["btPdfRev"+indice,"btShareRev"+indice];
  const botaoId=modo==="compartilhar"?ids[1]:ids[0],b=$(botaoId);
  if(ids.some(id=>$(id)?.disabled))return;
  const controles=ids.map(id=>({id,el:$(id),texto:$(id)?.textContent})).filter(x=>x.el);
  controles.forEach(x=>x.el.disabled=true);
  if(b)b.textContent="Montando…";
  try{
    const imagens={};let n=0,indisponiveis=0;
    for(const fid of refsFoto){
      if(!vigente())return;
      try{
        const prova=Array.isArray(ctx.fotoProvas)?ctx.fotoProvas.find(x=>x.id===fid):null;
        // Uma referência indisponível na emissão não vira evidência de
        // uma revisão anterior por aparecer mais tarde.
        if(!legado&&!prova?.sha){indisponiveis++;continue;}
        if(typeof fid!=="string"||!fid){indisponiveis++;continue;}
        const snap=await db.collection("fotos").doc(fid).get();
        if(!vigente())return;
        const url=snap.exists?urlFotoOrdem(snap.data(),o):null;
        if(!url||!/^data:image\/jpeg;base64,/i.test(url)){indisponiveis++;continue;}
        if(!legado&&await hashImportacao(url)!==prova.sha){indisponiveis++;continue;}
        if(!vigente())return;
        const dim=await medirImagem(url);
        if(!vigente())return;
        const bytes=bytesDeDataUrl(url);
        if(!dim||bytes[0]!==0xff||bytes[1]!==0xd8){indisponiveis++;continue;}
        n++;imagens[fid]={nome:"Im"+n,w:dim.w,h:dim.h,bytes};
      }catch(_){if(!vigente())return;indisponiveis++;}
    }
    const dados={...ctx,dataLaudo:quando(l.emitidoEm),numeroLaudo:l.numero||"",revisao:revisaoLaudo(l),legado,
      problemaConstatado:l.problemaConstatado,componentes:l.componentes,servicoExecutado:l.servicoExecutado,
      recomendacoes:l.recomendacoes,tecnico:l.tecnico,
      ...(l.criterioPecas===2?{criterioPecas:2}:{}),
      pecas:(Array.isArray(l.pecas)?l.pecas:[]).map(p=>l.criterioPecas===2?{descricao:p.descricao,qtd:p.qtd,origem:p.origem}:
        ({descricao:p.descricao,qtd:p.qtd,valor:ctx.aprovado?(centavosLinha(p)===null?"Não informado":reais(centavosLinha(p)/100)):""})),
      fotos:refsFoto,fotosIndisponiveis:indisponiveis};
    if(!vigente())return;
    const paginas=montarLaudo(dados,imagens),blob=escreverPDF(paginas,imagens,dados);
    const nome="laudo-"+limparNome(ctx.numero||o.numero)+
      (legado?"-legado-reemitido":"-r"+revisaoLaudo(l))+".pdf";
    if(!vigente())return;
    await entregarPDF(blob,nome,"Laudo "+ctx.numero,modo,vigente);
  }catch(err){if(vigente())toast("Não deu para gerar o PDF: "+(err.message||err),"err");}
  finally{for(const x of controles)if(vigente()&&$(x.id)===x.el){x.el.disabled=false;x.el.textContent=x.texto;}}
}


/* ═══════════════════════════════════════════════════════════════════
   SEMANA

   A fila de chamados responde "em que pé está cada um". Esta tela
   responde outra pergunta, que é a que faz sair de casa: o que buscar,
   o que está parado na bancada, e o que entregar.
   ═══════════════════════════════════════════════════════════════════ */
const GRUPOS = [
  {id:"buscar",  rot:"Buscar",     status: ETAPAS.aBuscar,
   data:"recolhaPrevista",
   vazio:"Nada para buscar."},
  {id:"oficina", rot:"Na oficina", status:["recebido","em_teste","em_manutencao",
                                           "aguardando_peca","orcamento_enviado",
                                           "orcamento_aprovado","orcamento_reprovado"],
   data:null,
   vazio:"A bancada está limpa."},
  {id:"entregar", rot:"Entregar",  status: ETAPAS.aEntregar,
   data:"entregaPrevista",
   vazio:"Nada pronto para entregar."}
];

/* ═══════════════════ RELATÓRIO DE MANUTENÇÃO ═══════════════════
   O histórico da máquina numa folha só: cada vez que ela veio, a data,
   o número do laudo e o que foi feito — com destaque para o que foi
   trocado. Não é o laudo; é o resumo de todos eles.

   Serve para o cliente responder sozinho "o que já fizeram nesta
   chopeira?" sem abrir laudo por laudo.                              */


function ordensDaChopeira(id){
  const c=CHOPEIRAS.find(x=>x.id===id && (EU.admin || (!!EU.clienteId && x.clienteId===EU.clienteId)));
  if(!c || !c.clienteId)return [];
  return ordensDaConta().filter(o=>o.chopeiraId===id && o.clienteId===c.clienteId)
    .slice()
    .sort((a,b)=>(diaRelatorioOrdem(a)||"9999-99-99").localeCompare(diaRelatorioOrdem(b)||"9999-99-99")||String(a.numero||"").localeCompare(String(b.numero||"")));
}

/* As folhas do relatório usam os mesmos primitivos do laudo, mas em
   caixa própria: o laudo é documento assinado e não se mexe nele. */
function folhaPDF(rodapeTexto){
  const LU = PAG.w - PAG.ml - PAG.mr;
  const paginas = [];
  let ops = null, y = 0;
  const cor = (c, traco) => n2(c[0]) + " " + n2(c[1]) + " " + n2(c[2]) + (traco ? " RG" : " rg");

  const f = {
    get LU(){ return LU; },
    get y(){ return y; },
    set y(v){ y = v; },
    paginas: paginas,
    escrever(x, base, txt, tam, negrito, c){
      txt = paraWinAnsi(txt);
      if(!txt) return;
      ops.push("BT " + cor(c || COR.tinta) + " /" + (negrito ? "F2" : "F1") + " " + n2(tam) +
               " Tf 1 0 0 1 " + n2(x) + " " + n2(base) + " Tm (" + escPDF(txt) + ") Tj ET");
    },
    caixa(x, yy, w, h, c){
      ops.push(cor(c) + " " + n2(x) + " " + n2(yy) + " " + n2(w) + " " + n2(h) + " re f");
    },
    risco(x1, y1, x2, y2, c, esp){
      ops.push(cor(c || COR.linha, true) + " " + n2(esp || 0.7) + " w " +
               n2(x1) + " " + n2(y1) + " m " + n2(x2) + " " + n2(y2) + " l S");
    },
    novaPagina(){
      ops = []; paginas.push(ops);
      y = PAG.h - PAG.mt;
      if(paginas.length > 1){
        f.escrever(PAG.ml, y - 7, rodapeTexto, 8, false, COR.fraca);
        f.risco(PAG.ml, y - 13, PAG.w - PAG.mr, y - 13, COR.linha, 0.7);
        y -= 26;
      }
    },
    garantir(h){ if(y - h < PAG.mb) f.novaPagina(); },
    paragrafo(txt, x, larg, tam, negrito, c, entre){
      entre = entre || tam * 1.38;
      quebrar(txt, larg, tam, negrito).forEach(l => {
        if(l === ""){ y -= entre * 0.5; return; }
        f.garantir(entre);
        f.escrever(x, y - tam * 0.86, l, tam, negrito, c);
        y -= entre;
      });
    },
    /* "arrasta" é quanto do que vem a seguir se quer manter junto do
       título: sem isto um título cai no fim da página e o conteúdo dele
       começa na seguinte, que é feio e confunde quem lê. */
    titulo(txt, arrasta){
      f.garantir(40 + Math.min(arrasta || 30, 300));
      y -= 6;
      f.escrever(PAG.ml, y - 13, txt, 13, true, COR.tinta);
      f.caixa(PAG.ml, y - 19, largura(paraWinAnsi(txt), 13, true), 3.5, COR.marca);
      y -= 30;
    },

    /* rótulo pequeno em cima, valor por baixo — a ficha do cliente e a
       do equipamento são feitas disto. */
    campo(rot, valor, x, larg){
      if(!valor) return;
      f.escrever(x, y - 7, rot.toUpperCase(), 7, true, COR.fraca);
      y -= 11;
      f.paragrafo(valor, x, larg, 10, false, COR.tinta, 13);
      y -= 4;
    },

    /* para o que não passa pelos ajudantes — desenhar imagem, por ora */
    cru(op){ ops.push(op); },
    rodape(dataEmissao, oQue){
      paginas.forEach((pg, i) => {
        const guarda = ops;
        ops = pg;
        f.risco(PAG.ml, PAG.mb - 14, PAG.w - PAG.mr, PAG.mb - 14, COR.linha, 0.7);
        f.escrever(PAG.ml, PAG.mb - 26,
          "Giba Soluções · " + (oQue || "relatório") + " emitido em " + dataEmissao,
          8, false, COR.fraca);
        const t = "Página " + (i + 1) + " de " + paginas.length;
        f.escrever(PAG.w - PAG.mr - largura(paraWinAnsi(t), 8, false), PAG.mb - 26,
          t, 8, false, COR.fraca);
        ops = guarda;
      });
    }
  };
  return f;
}

/* Nos novos relatórios, identificadores fora de WinAnsi ficam explícitos
   (não viram "?" indistinguível). O cadastro e as revisões antigas não mudam. */
function identificadorPDF(v){
  return Array.from(String(v??"")).map(ch=>{
    const cod=ch.codePointAt(0);
    return (cod>=32&&cod<=126&&ch!=="["&&ch!=="]")||cod>=0xA0&&cod<=0xFF?ch:"[U+"+cod.toString(16).toUpperCase().padStart(4,"0")+"]";
  }).join("");
}
function montarRelatorio(dados){
  const f = folhaPDF("Relatório de manutenção");
  f.novaPagina();

  f.escrever(PAG.ml, f.y - 8, "GIBA SOLUÇÕES", 9, true, COR.marca);
  f.y -= 24;
  f.escrever(PAG.ml, f.y - 20, "Relatório de manutenção", 21, true, COR.tinta);
  f.y -= 30;
  f.paragrafo("Chopeira "+identificadorPDF(dados.chopeiraCodigo)+(dados.equipamento?" · "+dados.equipamento:"")+" · "+dados.cliente,PAG.ml,f.LU,10,false,COR.fraca,14);
  f.y -= 6;
  f.risco(PAG.ml, f.y, PAG.w - PAG.mr, f.y, COR.linha, 1);
  f.y -= 22;

  /* o cabeçalho que responde à pergunta de uma olhada */
  f.paragrafo(dados.resumo,PAG.ml,f.LU,11,true,COR.tinta,15);
  if(dados.origemDados)f.paragrafo(dados.origemDados,PAG.ml,f.LU,9,false,COR.fraca,12);
  f.y -= 10;

  if(!dados.visitas.length){
    f.paragrafo("Não há chamados disponíveis para este equipamento nesta consulta.",
      PAG.ml, f.LU, 10.5, false, COR.fraca, 14);
  }

  dados.visitas.forEach((v, i) => {
    f.garantir(60);
    if(i) f.y -= 6;
    f.risco(PAG.ml, f.y + 6, PAG.w - PAG.mr, f.y + 6, COR.linha, 0.7);
    f.y -= 6;

    f.paragrafo(v.data,PAG.ml,f.LU,12,true,COR.marca,15);
    const ref=[v.numeroOS?"OS: "+identificadorPDF(v.numeroOS):"",v.numeroLaudo?"Laudo atual: "+identificadorPDF(v.numeroLaudo):"",v.anteriores?.length?"Revisões anteriores: "+v.anteriores.map(identificadorPDF).join(", "):""].filter(Boolean).join(" · ");
    if(ref)f.paragrafo(ref,PAG.ml,f.LU,8.5,false,COR.fraca,12);
    if(v.laudosLegados)f.paragrafo(v.laudosLegados+" registro(s) legado(s) de laudo sem contexto original comprovado. Numeração não exibida.",PAG.ml,f.LU,8.5,false,COR.fraca,12);
    if(v.laudosIndisponiveis)f.paragrafo(v.laudosIndisponiveis+" referência(s) de laudo com vínculo divergente, ambíguo ou incompleto. Numeração não exibida.",PAG.ml,f.LU,8.5,false,COR.fraca,12);
    f.paragrafo(v.situacao,PAG.ml,f.LU,10,true,COR.tinta,14);
    if(v.problema){
      f.paragrafo("Problema relatado: "+v.problema, PAG.ml, f.LU, 9.5, false, COR.fraca, 12.5);
      f.y -= 3;
    }

    /* primeiro o que foi trocado — é o que ele quer ver de relance */
    v.trocas.forEach(t => {
      f.garantir(16);
      f.caixa(PAG.ml + 1, f.y - 7.5, 4, 4, COR.marca);
      f.paragrafo(t, PAG.ml + 12, f.LU - 12, 10, true, COR.tinta, 13);
    });
    v.outros.forEach(t => {
      f.garantir(15);
      f.escrever(PAG.ml, f.y - 9, "•", 10, false, COR.fraca);
      f.paragrafo(t, PAG.ml + 12, f.LU - 12, 9.5, false, COR.tinta, 12.5);
    });
    if(!v.trocas.length && !v.outros.length){
      f.paragrafo("Sem serviço registrado nesta OS.",
        PAG.ml + 12, f.LU - 12, 9.5, false, COR.fraca, 12.5);
    }
    f.y -= 8;
  });

  f.rodape(dados.dataEmissao);
  return f.paginas;
}

function diaRelatorioOrdem(o){
  return o?diaDaOrdem(o):"";
}
function formatoDataRelatorio(dia){return dia?dia.slice(8,10)+"/"+dia.slice(5,7)+"/"+dia.slice(0,4):"Data não informada";}
function trocaDeclaradaRelatorio(s){
  const x=s?.substituicao,c=s?.componente;
  if(s?.tipo!=="Troca de peça"||!c||!String(c.tipo||"").trim()||!x)return false;
  if(x.modo==="substituir")return Number.isInteger(x.linha)&&x.linha>=0&&x.anterior&&x.anterior.tipo===c.tipo;
  return x.modo==="acrescentar"&&x.linha===null&&x.anterior===null;
}
function textoServicoRelatorio(s,confirmada){
  if(!s||typeof s!=="object")return "Registro de serviço incompleto. Confira a OS original.";
  const c=s.componente&&typeof s.componente==="object"?s.componente:null;
  const comp=x=>[x?.tipo,resumoRegistroComponente(x)].filter(Boolean).join(" — ");
  const dia=dataCivil(s.quando),texto=[];
  if(dia)texto.push(formatoDataRelatorio(dia));
  if(confirmada){
    texto.push(s.substituicao.modo==="substituir"?"Troca declarada, registro anterior selecionado":"Troca declarada, registro anterior não identificado");
    if(s.substituicao.anterior)texto.push("Anterior: "+comp(s.substituicao.anterior));
    texto.push("Componente registrado: "+comp(c));
    if(s.substituicao.mesmosDados===true)texto.push("Dados do registro anterior e posterior iguais.");
  }else{
    texto.push(String(s.tipo||"Serviço sem tipo informado"));
    if(c)texto.push("Componente documentado, sem confirmação estruturada de troca: "+comp(c));
  }
  if(s.detalhe)texto.push("Detalhe: "+String(s.detalhe));
  return texto.join(" · ");
}
function dadosRelatorioHistorico(cho,ordens,cliente,estadoCarga){
  // Defesa adicional: relatório não usa etiqueta solta nem mistura empresas.
  const validas=ordens.filter(o=>o.chopeiraId===cho.id&&o.clienteId===cho.clienteId);
  let trocasTotal=0,componentesSemConfirmacao=0;
  const visitas=validas.map(o=>{
    const trocas=[],outros=[];
    if(o.servicos!=null&&!Array.isArray(o.servicos))outros.push("Histórico de serviços não estruturado. Confira a OS original.");
    for(const s of Array.isArray(o.servicos)?o.servicos:[]){
      const confirmada=trocaDeclaradaRelatorio(s);
      if(confirmada){trocasTotal++;trocas.push(textoServicoRelatorio(s,true));}
      else{if(s?.componente)componentesSemConfirmacao++;outros.push(textoServicoRelatorio(s,false));}
    }
    const st=STATUS.find(x=>x.id===o.status);
    const dia=diaRelatorioOrdem(o);
    let laudosLegados=0,laudosIndisponiveis=0;
    const numeroConfirmado=l=>{
      if(!l)return "";
      const estado=estadoVinculoLaudo(l,o);
      if(estado==="confirmado"&&typeof l.numero==="string"&&l.numero.trim())return l.numero;
      if(estado==="legado")laudosLegados++;else laudosIndisponiveis++;
      return "";
    };
    const numeroLaudo=numeroConfirmado(o.laudo),anteriores=historicoLaudos(o).map(numeroConfirmado).filter(Boolean);
    if(o.laudosAnteriores!=null&&!Array.isArray(o.laudosAnteriores))laudosIndisponiveis++;
    return {dia,data:formatoDataRelatorio(dia),numeroOS:o.numero||"",numeroLaudo,anteriores,laudosLegados,laudosIndisponiveis,
      problema:String(o.problemaRelatado||"").trim(),trocas,outros,
      situacao:st?"Situação registrada: "+st.rot:"Situação registrada não confirmada — situação a conferir (status original: "+statusOriginalTexto(o.status)+")"};
  }).sort((a,b)=>(a.dia||"9999-99-99").localeCompare(b.dia||"9999-99-99")||String(a.numeroOS).localeCompare(String(b.numeroOS)));
  const datas=visitas.map(x=>x.data).filter((_,i)=>!!visitas[i].dia);
  const periodo=datas.length?(datas[0]===datas[datas.length-1]?datas[0]:datas[0]+" a "+datas[datas.length-1]):"";
  const resumo=visitas.length?[
    visitas.length+(visitas.length===1?" chamado registrado":" chamados registrados"),
    periodo?"Datas registradas: "+periodo:"",
    trocasTotal?trocasTotal+(trocasTotal===1?" troca declarada com confirmação registrada":" trocas declaradas com confirmação registrada"):"Nenhuma troca com confirmação registrada",
    componentesSemConfirmacao?componentesSemConfirmacao+" registro(s) de componente sem confirmação estruturada":""
  ].filter(Boolean).join(" · "):"Sem chamados disponíveis";
  return {chopeiraCodigo:cho.codigo||"sem número",equipamento:[cho.marca,cho.modelo].filter(Boolean).join(" "),cliente,
    dataEmissao:formatoDataRelatorio(hojeISO()),tecnico:EU.nome||"Giba Soluções",numero:"REL-"+(cho.codigo||""),
    tituloPDF:"Relatório de manutenção · chopeira "+(cho.codigo||""),resumo,visitas,trocasTotal,componentesSemConfirmacao,
    origemDados:estadoCarga==="servidor"?"Consulta aos dados do servidor.":estadoCarga==="carregado"?"Consulta aos dados disponíveis.":"Consulta aos dados disponíveis no aparelho; atualização do servidor não confirmada."};
}
async function baixarRelatorio(chopeiraId,modo="baixar"){
  const conta=chaveCarga(),ficha=editando;
  const vigente=()=>acessoLiberadoNaTela()&&chaveCarga()===conta && editando===ficha;
  const cho=CHOPEIRAS.find(x=>x.id===chopeiraId && (EU.admin || (!!EU.clienteId && x.clienteId===EU.clienteId)));
  if(!cho||!cho.clienteId)return toast("Chopeira não encontrada neste vínculo.", "err");
  const dados=dadosRelatorioHistorico(cho,ordensDaChopeira(chopeiraId),nomeCliente(cho.clienteId),CARGA.estado);
  try{
    const blob = escreverPDF(montarRelatorio(dados), [], dados);
    const nome = "relatorio-" +
      limparNome(cho.codigo || "chopeira") + ".pdf";
    if(!vigente())return;
    await entregarPDF(blob,nome,"Relatório "+dados.chopeiraCodigo,modo,vigente);
  }catch(e){
    if(vigente())toast("Não deu para gerar: " + (e.message || e), "err");
  }
}

/* ═══════════════════ DOCUMENTOS AVULSOS ═══════════════════
   Nem todo trabalho começa num chamado. Uma instalação, uma visita de
   avaliação, um contrato de manutenção — coisas que precisam de um
   papel na hora, para um cliente que às vezes ainda nem está
   cadastrado.

   Estes dois não ficam guardados: viram PDF e vão embora. Guardar
   exigiria uma coleção nova e regras novas no Firestore, e um orçamento
   de prospecto que nunca vai entrar no aplicativo não ganha nada com
   isso. O que vira serviço nasce como chamado, e aí sim fica gravado.  */

function telaDocumentos(){
  if(editando && editando.tipo === "orcAvulso")  return formOrcAvulso();
  if(editando && editando.tipo === "visita")     return formVisita();

  $("tela").innerHTML =
    '<div class="card">' +
      '<h2>Orçamento avulso</h2>' +
      '<div class="muted">Instalação, visita, contrato — qualquer trabalho que ainda não é um ' +
        'chamado. Sai em PDF e vai para o WhatsApp.</div>' +
      '<div class="btns"><button class="btn pri" onclick="novoOrcAvulso()">Montar orçamento</button></div>' +
    '</div>' +
    '<div class="card">' +
      '<h2>Relatório de visita</h2>' +
      '<div class="muted">O que você viu em cada equipamento numa ida ao cliente, com as duas ' +
        'linhas de assinatura.</div>' +
      '<div class="btns"><button class="btn pri" onclick="novaVisita()">Montar relatório</button></div>' +
    '</div>';
}

/* ── quem é o cliente, escolhido ou escrito ── */
function blocoQuemE(d){
  return '<h3>Para quem</h3>' +
    '<label for="av_cliente">Empresa cadastrada</label>' +
    '<select id="av_cliente" onchange="escolherClienteAvulso(this.value)">' +
      '<option value="">— não cadastrado / escrever à mão —</option>' +
      CLIENTES.map(c => '<option value="' + esc(c.id) + '"' +
        (d.clienteId === c.id ? " selected" : "") + '>' +
        esc(c.nomeFantasia || c.razaoSocial || "sem nome") + (c.arquivadaAdmin===true?" (arquivado)":"") + '</option>').join("") +
    '</select>' +
    '<div class="lin">' +
      '<div><label for="av_nome">Nome</label><input id="av_nome" value="' + esc(d.nome) +
        '" '+(d.clienteId?'readonly':'onchange="mudarNomeAvulso(this.value)"')+'></div>' +
      '<div><label for="av_tel">Telefone</label><input id="av_tel" value="' + esc(d.telefone) +
        '" '+(d.clienteId?'readonly':'oninput="editando.dados.telefone=this.value"')+'></div>' +
    '</div>' +
    '<label for="av_local">Local</label><input id="av_local" value="' + esc(d.local) +
      '" '+(d.clienteId?'readonly':'oninput="editando.dados.local=this.value"')+'>'+
    '<div class="esc">'+(d.clienteId?'Contato do cadastro; para outro destinatário, escolha-o antes de preencher o documento.':'Alterar o destinatário de um rascunho preenchido exige confirmação.')+'</div>';
}

function contatoAvulso(c){
  return {nome:String(c?.nomeFantasia||c?.razaoSocial||""),telefone:String(c?.whatsapp||c?.telefone||""),local:[c?.endereco,c?.cidade].filter(Boolean).join(" · ")};
}
function dadosAvulsoVazios(tipo){
  const base={clienteId:"",nome:"",telefone:"",local:"",observacoes:""};
  return tipo==="visita"?{...base,data:hojeISO(),itens:[{equipamento:"",detalhe:""}]}:
    {...base,titulo:"",itens:[{descricao:"",qtd:"1",valorUnit:""}],validadeDias:"15",prazoDias:""};
}
function avulsoPreenchido(tipo,d){
  const vazio=dadosAvulsoVazios(tipo);
  return JSON.stringify(d)!==JSON.stringify(vazio)&&(
    [d.clienteId,d.nome,d.telefone,d.local,d.observacoes,d.titulo,d.prazoDias].some(v=>String(v??"").trim())||
    (tipo==="visita"?d.data!==vazio.data||d.itens.some(i=>i.equipamentoId||i.equipamento||i.detalhe):
      d.validadeDias!==vazio.validadeDias||d.itens.some(i=>i.descricao||String(i.valorUnit??"")!==""||String(i.qtd??"")!=="1")));
}
function repintarAvulso(){editando.tipo==="visita"?formVisita():formOrcAvulso();}
function escolherClienteAvulso(id){
  if(!EU.admin||!["visita","orcAvulso"].includes(editando?.tipo))return;
  const tela=editando,d=tela.dados;
  if(id===d.clienteId)return;
  const c=id?CLIENTES.find(x=>x.id===id):null;
  if(id&&!c){repintarAvulso();return toast("Cadastro não disponível. Rascunho preservado.","err");}
  if(avulsoPreenchido(tela.tipo,d)&&!confirm("Trocar destinatário? O conteúdo e o contato do documento atual serão descartados. Cancelar mantém o rascunho como está.")){
    repintarAvulso();return;
  }
  tela.dados={...dadosAvulsoVazios(tela.tipo),clienteId:id,...contatoAvulso(c)};
  repintarAvulso();
}
function mudarNomeAvulso(nome){
  if(!EU.admin||!["visita","orcAvulso"].includes(editando?.tipo))return;
  const tela=editando,d=tela.dados;
  if(d.clienteId||nome===d.nome)return;
  if(String(d.nome||"").trim()&&avulsoPreenchido(tela.tipo,d)){
    if(!confirm("Alterar o nome do destinatário? Para evitar misturar clientes, o contato e conteúdo serão descartados. Cancelar mantém tudo.")){
      repintarAvulso();return;
    }
    tela.dados={...dadosAvulsoVazios(tela.tipo),nome};repintarAvulso();return;
  }
  d.nome=nome;
}
function destinatarioAvulsoValido(d){
  if(!EU.admin)return false;
  if(!d.clienteId)return true;
  const c=CLIENTES.find(x=>x.id===d.clienteId);
  if(!c||Object.entries(contatoAvulso(c)).some(([k,v])=>d[k]!==v)){
    toast("O contato do cadastro mudou ou não está disponível. Preserve o rascunho e confira o destinatário antes de gerar.","err");return false;
  }
  return true;
}

/* ═══════ orçamento avulso ═══════ */

function novoOrcAvulso(){
  editando = {tipo:"orcAvulso", dados:dadosAvulsoVazios("orcAvulso")};
  telaDocumentos();
}

function mudarItemAvulso(i, campo, v){
  editando.dados.itens[i][campo] = v;
  somaAvulsoViva();
}
function novoItemAvulso(){
  editando.dados.itens.push({descricao:"", qtd:"1", valorUnit:""});
  formOrcAvulso();
}
function tirarItemAvulso(i){
  editando.dados.itens.splice(i, 1);
  if(!editando.dados.itens.length) editando.dados.itens.push({descricao:"", qtd:"1", valorUnit:""});
  formOrcAvulso();
}
/* Mesmo núcleo do orçamento da OS; itens avulsos não têm grupo de
   peça/serviço e nunca tocam o cadastro nem preços de um chamado. */
function calcularAvulso(itens){
  return calcularOrcamento((Array.isArray(itens)?itens:[]).map(i=>({...i,tipo:"servico"})));
}
function somaAvulso(){
  const soma=calcularAvulso(editando.dados.itens);
  return soma.valido?soma.total:null;
}
function textoSomaAvulso(){
  const total=somaAvulso();
  return total===null?"Conferir itens":reais(total);
}
function somaAvulsoViva(){
  const el=$("somaAvulso"),aviso=$("avisoAvulso");
  if(el) el.textContent=textoSomaAvulso();
  if(aviso) aviso.textContent=calcularAvulso(editando.dados.itens).erros[0]||"";
}

function formOrcAvulso(){
  const d = editando.dados;
  $("tela").innerHTML =
    '<div class="card">' +
      '<h2>Orçamento avulso</h2>' +
      blocoQuemE(d) +

      '<h3>O trabalho</h3>' +
      '<label for="av_titulo">Do que se trata</label>' +
      '<input id="av_titulo" placeholder="Instalação de chopeira de 2 torneiras" value="' +
        esc(d.titulo) + '" oninput="editando.dados.titulo=this.value">' +

      '<h3>Itens</h3>' +
      d.itens.map((i, n) =>
        '<div class="itemOrc">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
            '<b style="font-size:12px;color:var(--copperhi)">' + (n+1) + '</b>' +
            '<button class="btn sm dg" onclick="tirarItemAvulso(' + n + ')">Tirar</button>' +
          '</div>' +
          '<label>Descrição</label>' +
          '<input aria-label="Descrição do item '+(n+1)+'" value="' + esc(i.descricao) +
            '" oninput="mudarItemAvulso(' + n + ',\'descricao\',this.value)">' +
          '<div class="lin">' +
            '<div style="flex:0 0 90px"><label>Qtd</label>' +
              '<input aria-label="Quantidade do item '+(n+1)+'" inputmode="decimal" value="' + esc(i.qtd) +
              '" oninput="mudarItemAvulso(' + n + ',\'qtd\',this.value)"></div>' +
            '<div><label>Valor unitário</label>' +
              '<input aria-label="Valor unitário do item '+(n+1)+'" inputmode="decimal" value="' + esc(i.valorUnit) +
              '" oninput="mudarItemAvulso(' + n + ',\'valorUnit\',this.value)"></div>' +
          '</div>' +
        '</div>').join("") +
      '<div class="btns"><button class="btn" onclick="novoItemAvulso()">+ Item</button></div>' +

      '<table style="width:100%;margin-top:12px">' +
        '<tr><td style="font-weight:800;padding-top:8px;border-top:1px solid var(--line)">Total</td>' +
        '<td id="somaAvulso" style="text-align:right;font-weight:800;font-size:17px;' +
          'color:var(--copperhi);padding-top:8px;border-top:1px solid var(--line)">' +
          esc(textoSomaAvulso()) + '</td></tr>' +
      '</table>' +
      '<div class="esc" id="avisoAvulso" role="status">'+esc(calcularAvulso(d.itens).erros[0]||"")+'</div>' +
      '<div class="esc">Valor zero é permitido quando digitado explicitamente. Confira cada linha antes de emitir.</div>' +

      '<div class="lin">' +
        '<div><label for="av_validade">Validade (dias)</label><input id="av_validade" inputmode="numeric" value="' +
          esc(d.validadeDias) + '" oninput="editando.dados.validadeDias=this.value"></div>' +
        '<div><label for="av_prazo">Fica pronto em (dias)</label><input id="av_prazo" inputmode="numeric" placeholder="5" value="' +
          esc(d.prazoDias) + '" oninput="editando.dados.prazoDias=this.value"></div>' +
      '</div>' +

      '<label for="av_obs">Observações</label>' +
      '<textarea id="av_obs" oninput="editando.dados.observacoes=this.value">' + esc(d.observacoes) + '</textarea>' +

      '<div class="btns">' +
        '<button class="btn pri" onclick="baixarOrcAvulso()">Gerar PDF (baixar)</button>' +
        '<button class="btn" onclick="baixarOrcAvulso(\'compartilhar\')">Compartilhar PDF</button>' +
        '<button class="btn" onclick="whatsOrcAvulso()">Mandar no WhatsApp</button>' +
        '<button class="btn" onclick="irPara(\'avulsos\')">Voltar</button>' +
      '</div>' +
      '<div class="esc">Este orçamento não fica guardado no aplicativo. O que virar serviço, ' +
        'abra como chamado — aí sim entra no histórico da máquina.</div>' +
    '</div>';
}

function validarAvulso(){
  const d=editando.dados;
  if(!destinatarioAvulsoValido(d))return null;
  if(!String(d.nome||"").trim()){toast("Falta o nome de quem recebe.","err");return null;}
  const soma=calcularAvulso(d.itens);
  if(!soma.valido){toast(soma.erros[0],"err");return null;}
  const validade=inteiroPrazo(d.validadeDias),prazo=inteiroPrazo(d.prazoDias,0);
  if(validade===null||validade<=0||prazo===null||!somaDias(hojeISO(),validade)||!somaDias(hojeISO(),prazo)){
    toast("Informe validade positiva e prazo em dias inteiros.","err");return null;
  }
  return {...soma,validadeDias:validade,prazoDias:prazo};
}

async function whatsOrcAvulso(){
  const contexto=contextoMensagem();
  if(!contexto()||editando?.tipo!=="orcAvulso")return;
  const d=editando.dados,conferido=validarAvulso();
  if(!conferido)return;
  const numero=soWhats(d.telefone);
  if(!numero)return toast("Telefone ausente ou inválido; confira o número informado.","err");
  const vigenteRascunho=vigenciaAvulso(d);
  try{
    if(d.clienteId){
      const c=CLIENTES.find(x=>x.id===d.clienteId),atual=await confirmarContatoMensagem(c);
      if(!contexto()||!vigenteRascunho())return;
      if(Object.entries(contatoAvulso(atual)).some(([k,v])=>d[k]!==v))
        throw Error("Destinatário mudou no servidor. Confira o contato antes de continuar.");
    }
    if(!contexto()||!vigenteRascunho())return;
    const texto="Oi! Aqui é o Giba, das chopeiras.\n\n"+
      (d.titulo?d.titulo+"\n\n":"")+
      "Ficou em "+reais(conferido.total)+"."+
      (conferido.prazoDias?" Fica pronto em "+conferido.prazoDias+" dia"+(conferido.prazoDias===1?"":"s")+" depois de aprovado.":"")+
      " O valor vale por "+conferido.validadeDias+" dias.\n\nÉ só me dizer se pode fazer.";
    previaMensagem({titulo:"Proposta de orçamento",destinatario:d.nome,numero,texto,
      vigente:()=>contexto()&&vigenteRascunho(),origem:d.clienteId?"Contato cadastrado conferido no servidor.":"Contato informado neste rascunho; confira o número."});
  }catch(e){if(contexto())toast(e.message||"Não foi possível conferir o contato.","err");}
}

async function baixarOrcAvulso(modo="baixar"){
  const d=editando.dados,conferido=validarAvulso();
  if(!conferido) return;
  const vigente=vigenciaAvulso(d);
  try{
    const paginas=montarAvulso({
      titulo:"Orçamento",subtitulo:d.titulo,cliente:d,itens:conferido.itens,total:conferido.total,
      validadeDias:conferido.validadeDias,prazoDias:conferido.prazoDias,
      observacoes:d.observacoes,dataEmissao:formatoDataRelatorio(hojeISO()),
      tecnico:EU.nome||"Giba Soluções"
    });
    await baixarPDF(paginas,{
      tituloPDF:"Orçamento — "+d.nome,tecnico:EU.nome||"Giba Soluções",
      dataEmissao:formatoDataRelatorio(hojeISO())
    },"orcamento-"+limparNome(d.nome)+".pdf",modo,vigente);
  }catch(e){if(vigente())toast("Não deu para gerar: "+(e.message||e),"err");}
}

/* ═══════ relatório de visita ═══════ */

function novaVisita(){
  editando = {tipo:"visita", dados:dadosAvulsoVazios("visita")};
  telaDocumentos();
}

function mudarItemVisita(i,campo,v){
  const item=editando.dados.itens[i];
  if(campo==="equipamento"&&item.equipamentoId)return;
  item[campo]=v;
}
function rotuloEquipamentoVisita(c){
  const texto=(c.codigo||"Sem etiqueta")+
    ([c.marca,c.modelo].filter(Boolean).length?" — "+[c.marca,c.modelo].filter(Boolean).join(" "):"");
  return texto+" · cadastro "+c.id;
}
function novoItemVisita(){
  editando.dados.itens.push({equipamento:"", detalhe:""});
  formVisita();
}
function tirarItemVisita(i){
  editando.dados.itens.splice(i, 1);
  if(!editando.dados.itens.length) editando.dados.itens.push({equipamento:"", detalhe:""});
  formVisita();
}

/* As chopeiras da empresa entram com um toque: escrever à mão o que já
   está cadastrado é erro à espera de acontecer. */
function trazerChopeirasDaVisita(){
  const d = editando.dados;
  if(!d.clienteId) return toast("Escolha a empresa primeiro.", "err");
  if(!destinatarioAvulsoValido(d))return;
  const chs=CHOPEIRAS.filter(c=>c.clienteId===d.clienteId&&c.desativada!==true&&c.id);
  if(!chs.length)return toast("Esta empresa não tem equipamento ativo cadastrado.","err");
  const jaTem=id=>d.itens.some(i=>i.equipamentoId===id);
  let n=0;
  chs.forEach(c=>{
    if(!jaTem(c.id)){d.itens.push({equipamento:rotuloEquipamentoVisita(c),detalhe:"",equipamentoId:c.id,clienteId:c.clienteId});n++;}
  });
  d.itens = d.itens.filter(i => i.equipamento || i.detalhe);
  if(!d.itens.length) d.itens.push({equipamento:"", detalhe:""});
  formVisita();
  toast(n ? n + " equipamento" + (n===1?"":"s") + " trazido" + (n===1?"":"s") + "."
          : "Já estavam todos na lista.", "ok");
}

function formVisita(){
  const d = editando.dados;
  $("tela").innerHTML =
    '<div class="card">' +
      '<h2>Relatório de visita</h2>' +
      blocoQuemE(d) +
      '<label for="av_data">Data da visita</label>' +
      '<input id="av_data" type="date" value="' + esc(d.data) + '" oninput="editando.dados.data=this.value">' +

      '<h3>O que foi visto</h3>' +
      (d.clienteId ? '<div class="btns" style="margin-top:0">' +
        '<button class="btn" onclick="trazerChopeirasDaVisita()">Trazer as chopeiras ativas desta empresa</button>' +
      '</div><div class="esc">Equipamentos desativados não entram automaticamente; registros anteriores permanecem no histórico.</div>' : '') +
      d.itens.map((i, n) =>
        '<div class="itemOrc">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
            '<b style="font-size:12px;color:var(--copperhi)">' + (n+1) + '</b>' +
            '<button class="btn sm dg" onclick="tirarItemVisita(' + n + ')">Tirar</button>' +
          '</div>' +
          '<label>Equipamento</label>' +
          '<input aria-label="Equipamento '+(n+1)+'" value="' + esc(i.equipamento) + '" placeholder="CH-014 — Beertec 2 torneiras" ' +
            (i.equipamentoId?'readonly':'oninput="mudarItemVisita(' + n + ',\'equipamento\',this.value)"')+'>' +
          '<label>O que foi visto</label>' +
          '<textarea aria-label="O que foi visto no equipamento '+(n+1)+'" oninput="mudarItemVisita(' + n + ',\'detalhe\',this.value)">' +
            esc(i.detalhe) + '</textarea>' +
        '</div>').join("") +
      '<div class="btns"><button class="btn" onclick="novoItemVisita()">+ Equipamento</button></div>' +

      '<label for="av_obs">Observações gerais</label>' +
      '<textarea id="av_obs" oninput="editando.dados.observacoes=this.value">' + esc(d.observacoes) + '</textarea>' +

      '<div class="btns">' +
        '<button class="btn pri" onclick="baixarVisita()">Gerar PDF (baixar)</button>' +
        '<button class="btn" onclick="baixarVisita(\'compartilhar\')">Compartilhar PDF</button>' +
        '<button class="btn" onclick="irPara(\'avulsos\')">Voltar</button>' +
      '</div>' +
    '</div>';
}

async function baixarVisita(modo="baixar"){
  const d=editando.dados;
  if(!destinatarioAvulsoValido(d))return;
  if(!d.nome.trim())return toast("Falta o nome de quem recebe.","err");
  const dia=typeof d.data==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d.data)?dataCivil(d.data):"";
  if(!dia||dia>hojeISO())return toast("Informe uma data de visita válida, não futura.","err");
  const itens=d.itens.filter(i=>i.equipamentoId||i.equipamento.trim()||i.detalhe.trim());
  if(!itens.length)return toast("Não há nada registado na visita.","err");
  if(itens.some(i=>i.equipamentoId&&(!d.clienteId||i.clienteId!==d.clienteId||
    !CHOPEIRAS.some(c=>c.id===i.equipamentoId&&c.clienteId===d.clienteId&&c.desativada!==true&&rotuloEquipamentoVisita(c)===i.equipamento))))
    return toast("Equipamento mudou ou não está mais ativo neste vínculo. Confira o registro antes de gerar; rascunho preservado.","err");
  const vigente=vigenciaAvulso(d);
  try{
    const paginas = montarAvulso({
      titulo: "Relatório de visita",
      subtitulo: "",
      cliente: d, visita: itens,
      dataVisita: formatoDataRelatorio(dia),
      observacoes: d.observacoes,
      assinaturas: true,
      dataEmissao: formatoDataRelatorio(hojeISO()),
      tecnico: EU.nome || "Giba Soluções"
    });
    await baixarPDF(paginas, {
      tituloPDF: "Relatório de visita — " + d.nome,
      tecnico: EU.nome || "Giba Soluções",
      dataEmissao: formatoDataRelatorio(hojeISO())
    }, "visita-" + limparNome(d.nome) + ".pdf",modo,vigente);
  }catch(e){if(vigente())toast("Não deu para gerar: "+(e.message||e),"err");}
}

/* ═══════ o papel ═══════ */


function vigenciaAvulso(d){
  const tela=editando,conta=chaveCarga(),assinatura=JSON.stringify(d);
  return ()=>EU.admin&&acessoLiberadoNaTela()&&editando===tela&&editando.dados===d&&chaveCarga()===conta&&JSON.stringify(d)===assinatura&&
    (!d.clienteId||CLIENTES.some(c=>c.id===d.clienteId&&Object.entries(contatoAvulso(c)).every(([k,v])=>d[k]===v)))&&
    (tela.tipo!=="visita"||d.itens.every(i=>!i.equipamentoId||CHOPEIRAS.some(c=>c.id===i.equipamentoId&&c.clienteId===d.clienteId&&c.desativada!==true&&rotuloEquipamentoVisita(c)===i.equipamento)));
}
async function entregarPDF(blob,nome,titulo,modo,vigente){
  const autorizado=()=>acessoLiberadoNaTela()&&vigente();
  if(!autorizado())return;
  $("pdfCompartilharPronto")?.remove();
  if(modo==="baixar"){
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download=nome;document.body.appendChild(a);
    try{if(autorizado()){a.click();toast("PDF preparado no aparelho.","ok");}}
    finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);}
    return;
  }
  if(modo!=="compartilhar")return;
  const arquivo=new File([blob],nome,{type:"application/pdf"}),dados={files:[arquivo],title:titulo};
  if(typeof navigator.share!=="function"||typeof navigator.canShare!=="function"||!navigator.canShare({files:[arquivo]})){
    if(autorizado())toast("Compartilhamento não disponível neste aparelho. Use Baixar PDF se desejar.","err");return;
  }
  const acionar=async()=>{
    if(!autorizado())return;
    try{await navigator.share(dados);}
    catch(e){if(autorizado()&&e?.name!=="AbortError")toast("Não foi possível compartilhar. Nenhum download automático foi iniciado.","err");}
  };
  // A leitura das fotos pode expirar a ativação do clique. Nesse caso
  // somente um novo toque explícito abre a folha de compartilhamento.
  if(navigator.userActivation?.isActive===false){
    const painel=document.createElement("div"),mensagem=document.createElement("div"),botao=document.createElement("button"),cancelar=document.createElement("button");
    painel.id="pdfCompartilharPronto";painel.className="card";
    mensagem.textContent="PDF pronto para compartilhar: "+nome;mensagem.className="esc";
    botao.type=cancelar.type="button";botao.className="btn pri";botao.textContent="Compartilhar PDF preparado";
    cancelar.className="btn";cancelar.textContent="Cancelar";
    botao.onclick=()=>{if(!painel.isConnected||!autorizado()){painel.remove();return;}painel.remove();void acionar();};
    cancelar.onclick=()=>painel.remove();
    painel.append(mensagem,botao,cancelar);
    $("tela").appendChild(painel);botao.focus();return;
  }
  await acionar();
}
async function baixarPDF(paginas,dados,nome,modo="baixar",vigente=()=>false){
  if(!vigente())return;
  const blob=escreverPDF(paginas,[],dados);
  await entregarPDF(blob,nome,dados.tituloPDF,modo,vigente);
}

function montarAvulso(d){
  const f = folhaPDF(d.titulo);
  f.novaPagina();

  f.escrever(PAG.ml, f.y - 8, "GIBA SOLUÇÕES", 9, true, COR.marca);
  f.y -= 24;
  f.escrever(PAG.ml, f.y - 20, d.titulo, 21, true, COR.tinta);
  f.y -= 30;
  if(d.subtitulo){
    f.paragrafo(d.subtitulo, PAG.ml, f.LU, 11, false, COR.fraca, 14);
    f.y -= 2;
  }
  f.escrever(PAG.ml, f.y - 10, (d.dataVisita ? "Visita em " + d.dataVisita + "  ·  " : "") +
    "Emitido em " + d.dataEmissao, 9.5, false, COR.fraca);
  f.y -= 20;
  f.risco(PAG.ml, f.y, PAG.w - PAG.mr, f.y, COR.linha, 1);
  f.y -= 20;

  f.escrever(PAG.ml, f.y - 8, "PARA", 8, true, COR.fraca);
  f.y -= 16;
  [identificadorPDF(d.cliente.nome), d.cliente.telefone, d.cliente.local]
    .map(v => (v || "").trim()).filter(Boolean)
    .forEach(l => f.paragrafo(l, PAG.ml, f.LU, 9.5, false, COR.tinta, 12.5));
  f.y -= 6;

  /* itens com valor — o orçamento */
  if(d.itens){
    const conferido=calcularAvulso(d.itens);
    if(!conferido.valido || conferido.total!==d.total) throw new Error("Itens ou total do orçamento não conferem.");
    f.titulo("Itens");
    conferido.itens.forEach(i => {
      f.garantir(18);
      const qtd=i.qtd,unit=i.valorUnit;
      const val=reais(centavosLinha(i)/100);
      const larguraValor = largura(paraWinAnsi(val), 10, true) + 10;
      f.escrever(PAG.ml, f.y - 9, "•", 10, false, COR.fraca);
      f.escrever(PAG.w - PAG.mr - largura(paraWinAnsi(val), 10, true), f.y - 9, val, 10, true, COR.tinta);
      f.paragrafo(i.descricao, PAG.ml + 12, f.LU - 12 - larguraValor, 10, false, COR.tinta, 13);
      const detalhe = qtd + " × " + reais(unit);
      f.paragrafo(detalhe, PAG.ml + 12, f.LU - 12, 8.5, false, COR.fraca, 11.5);
      f.y -= 4;
    });

    f.garantir(34);
    f.y -= 6;
    f.risco(PAG.ml, f.y, PAG.w - PAG.mr, f.y, COR.linha, 0.7);
    f.y -= 18;
    const tot = reais(conferido.total);
    f.escrever(PAG.ml, f.y, "Total", 13, true, COR.tinta);
    f.escrever(PAG.w - PAG.mr - largura(paraWinAnsi(tot), 15, true), f.y, tot, 15, true, COR.marca);
    f.y -= 22;

    const notas = [];
    if(d.prazoDias) notas.push("Fica pronto em " + d.prazoDias + " dia" +
      (Number(d.prazoDias) === 1 ? "" : "s") + " depois de aprovado.");
    if(d.validadeDias) notas.push("Este valor vale por " + d.validadeDias + " dias.");
    notas.forEach(t => f.paragrafo(t, PAG.ml, f.LU, 9.5, false, COR.fraca, 12.5));
  }

  /* itens sem valor — a visita */
  if(d.visita){
    f.titulo("O que foi visto");
    d.visita.forEach(i => {
      f.garantir(30);
      if(i.equipamento){
        const sufixo=i.equipamentoId?" · cadastro "+i.equipamentoId:"";
        const rotulo=sufixo&&i.equipamento.endsWith(sufixo)?i.equipamento.slice(0,-sufixo.length)+" · cadastro "+identificadorPDF(i.equipamentoId):i.equipamento;
        f.paragrafo(rotulo,PAG.ml,f.LU,11,true,COR.tinta,15);
      }else f.y -= 15;
      if(i.detalhe) f.paragrafo(i.detalhe, PAG.ml, f.LU, 10, false, COR.tinta, 13.5);
      f.y -= 8;
    });
  }

  if(d.observacoes){
    f.titulo("Observações");
    f.paragrafo(d.observacoes, PAG.ml, f.LU, 10, false, COR.tinta, 13.5);
  }

  if(d.assinaturas){
    f.garantir(115);
    f.y -= 30;
    const meia = (f.LU - 30) / 2;
    f.risco(PAG.ml, f.y, PAG.ml + meia, f.y, COR.tinta, 0.7);
    f.risco(PAG.ml + meia + 30, f.y, PAG.w - PAG.mr, f.y, COR.tinta, 0.7);
    f.y -= 12;
    const linhasAssinatura=txt=>{
      const linhas=quebrar(txt,meia,9,false);
      return linhas.length<=3?linhas:[...linhas.slice(0,2),"(nome completo no documento)"];
    };
    const tec=linhasAssinatura(d.tecnico),cli=linhasAssinatura(identificadorPDF(d.cliente.nome||"Cliente"));
    tec.forEach((l,i)=>f.escrever(PAG.ml,f.y-i*11,l,9,false,COR.tinta));
    cli.forEach((l,i)=>f.escrever(PAG.ml+meia+30,f.y-i*11,l,9,false,COR.tinta));
    f.y-=Math.max(tec.length,cli.length,1)*11;
    f.escrever(PAG.ml, f.y, "Técnico responsável", 8, false, COR.fraca);
    f.escrever(PAG.ml + meia + 30, f.y, "Recebido por", 8, false, COR.fraca);
  }

  f.rodape(d.dataEmissao, d.itens ? "orçamento" : "relatório");
  return f.paginas;
}


/* Quantos dias faltam (negativo = atrasado). Comparação por texto ISO
   não serve: "2026-09-01" é menor que "2026-1-5" em texto. */

/* Busca somente no cadastro já carregado e na própria OS. O vínculo é
   pelo id + cliente (não pelo número de série, nem por texto de etiqueta).
   Preservamos zeros à esquerda e não fundimos identidades. */
let buscaSemana = "";
let filtroSemana="",vistaSemana="etapas",instanteSemana=new Date(),referenciaSemana=hojeAgenda(instanteSemana);
const normalSemana=normalBusca;
function atualizarReferenciaSemana(){instanteSemana=new Date();referenciaSemana=hojeAgenda(instanteSemana);}
function limparFiltrosSemana(){buscaSemana="";filtroSemana="";vistaSemana="etapas";atualizarReferenciaSemana();}
function classificarSemana(o){return agendaPendenteClassificada(o,referenciaSemana);}
function mudarVistaSemana(v){if(!["etapas","roteiro"].includes(v))return;vistaSemana=v;telaSemana();}
function situacaoOrcamentoSemana(o){
  return situacaoOrcamentoOperacional(o,instanteSemana);
}
const JANELAS_ROTEIRO={atrasados:"Agenda atrasada",hoje:"Hoje",proximos:"Próximos 7 dias",alem:"Além dos próximos 7 dias",semData:"Sem data",dataInvalida:"Data inválida a conferir",oficina:"Na oficina, sem atividade externa prevista nesta etapa",conferir:"Situação a conferir"};
const ROT_ORC_SEMANA={aguardando:"Aguardando resposta",vencido:"Orçamento vencido",conferir:"Orçamento a conferir"};

function dadosSemana(o){
  const c = CHOPEIRAS.find(x => x.id === o.chopeiraId && x.clienteId === o.clienteId) || {};
  const cliente = CLIENTES.find(x => x.id === o.clienteId) || {};
  const series = (Array.isArray(c.componentes) ? c.componentes : []).filter(x => x && x.serie);
  return {c,cliente,series};
}

function combinaSemana(o,indice=indiceNumerosOS()){
  if(termosBusca(buscaSemana).length){
    const {c,cliente} = dadosSemana(o);
    const campos = [o.chopeiraCodigo,...camposBuscaChopeira(c),status(o.status).rot,situacaoAConferir(o)?statusOriginalTexto(o.status):"",ROT_ORC_SEMANA[situacaoOrcamentoSemana(o)],
      ...(EU.admin?[o.numero,o.id,c.id,cliente.nomeFantasia,cliente.razaoSocial,identidadeOS(o,indice).falta]:[])];
    if(!combinaBusca(buscaSemana,campos))return false;
  }
  if(filtroSemana==="numeroAConferir")return EU.admin&&!!identidadeOS(o,indice).falta;
  if(situacaoAConferir(o))return filtroSemana===""||filtroSemana==="conferir";
  if(filtroSemana==="conferir")return false;
  const a=classificarSemana(o);
  switch(filtroSemana){
    case "atrasados":case "hoje":case "proximos":case "alem":case "semData":case "dataInvalida":return a.janela===filtroSemana;
    case "vencidos":return situacaoOrcamentoSemana(o)==="vencido";
    case "orcAConferir":return situacaoOrcamentoSemana(o)==="conferir";
    case "orcAguardando":return situacaoOrcamentoSemana(o)==="aguardando";
    case "":return true;
    default:return o.status===filtroSemana;
  }
}

function filtrarSemana(){
  buscaSemana = $("buscaSemana").value;
  filtroSemana = $("filtroSemana").value;
  trocarLista("listaSemana", corpoSemana());
}

function limparSemana(){
  $("buscaSemana").value = "";
  $("filtroSemana").value = "";
  filtrarSemana();
  $("buscaSemana").focus();
}

function telaSemana(){
  if(editando && editando.tipo === "verOrdem") return verOrdem();
  atualizarReferenciaSemana();
  const todas=ordensDaConta(),abertas=todas.filter(ehAberto),conferir=todas.filter(situacaoAConferir);
  const parados = abertas.filter(o => o.status === "aguardando_peca").length;
  const esperando=abertas.filter(o=>situacaoOrcamentoSemana(o)==="aguardando").length,
    aConferir=abertas.filter(o=>situacaoOrcamentoSemana(o)==="conferir").length,
    vencidos=abertas.filter(o=>situacaoOrcamentoSemana(o)==="vencido").length,
    atrasados=abertas.filter(o=>classificarSemana(o).janela==="atrasados").length,indice=indiceNumerosOS(),
    numerosAConferir=EU.admin?[...abertas,...conferir].filter(o=>!!identidadeOS(o,indice).falta).length:0;

  $("tela").innerHTML =
    '<div class="btns" style="margin:0 0 12px"><button class="btn" onclick="atualizar()">Atualizar</button>' +
      (EU.admin ? '<button class="btn" onclick="baixarSemanaCsv()">Baixar lista CSV</button>' : '') + '</div>' +
    '<div class="card" style="padding:13px">' +
      '<div class="esc">Total da conta, independente dos filtros</div>'+
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<span class="pill cold">' + abertas.length + ' em aberto</span>' +
        (conferir.length?'<span class="pill pend">'+conferir.length+' com situação a conferir</span>':'') +
        (atrasados ? '<span class="pill dg">' + atrasados + ' com data atrasada</span>' : '') +
        (vencidos ? '<span class="pill dg">' + vencidos + ' orçamento' +
          (vencidos===1?"":"s") + ' vencido' + (vencidos===1?"":"s") + '</span>' : '') +
        (parados ? '<span class="pill pend">' + parados + ' esperando peça</span>' : '') +
        (esperando ? '<span class="pill orc">' + esperando + ' esperando resposta</span>' : '') +
        (aConferir?'<span class="pill pend">'+aConferir+' orçamento(s) a conferir</span>':'') +
        (numerosAConferir?'<span class="pill pend">'+numerosAConferir+' OS com número a conferir</span>':'') +
      '</div>' +
    '</div>' +
    '<div class="card semanaFiltros">' +
      '<div class="btns" style="margin-top:0">'+
        [["etapas","Por etapa"],["roteiro","Roteiro por dia"]].map(([v,t])=>'<button class="btn sm'+(vistaSemana===v?' pri':'')+'" aria-pressed="'+(vistaSemana===v)+'" onclick="mudarVistaSemana(\''+v+'\')">'+t+'</button>').join("")+
      '</div><label for="buscaSemana">Buscar chamados abertos ou a conferir</label>' +
      '<input id="buscaSemana" type="search" placeholder="Cliente, etiqueta, OS, referência ou componente" value="' + esc(buscaSemana) + '" oninput="filtrarSemana()">' +
      '<div class="semanaLinha"><div><label for="filtroSemana">Filtrar por situação</label>' +
      '<select id="filtroSemana" onchange="filtrarSemana()">' +
      [["","Todos (abertos e a conferir)"],["conferir","Situação a conferir"],["atrasados","Agenda atrasada"],["hoje","Agenda de hoje"],["proximos","Próximos 7 dias"],["alem","Além da janela"],["semData","Buscar/entregar sem data"],["dataInvalida","Data inválida a conferir"],["orcAguardando","Orçamento aguardando resposta"],["vencidos","Orçamento vencido"],["orcAConferir","Orçamento a conferir"],...(EU.admin?[["numeroAConferir","Número de OS a conferir"]]:[]),
        ...STATUS.filter(st => ABERTOS.includes(st.id)).map(st=>[st.id,st.rot])]
        .map(([id,rot])=>'<option value="'+esc(id)+'"'+(filtroSemana===id?' selected':'')+'>'+esc(rot)+'</option>').join("") +
      '</select></div><button class="btn" onclick="limparSemana()">Limpar</button></div>' +
    (EU.admin ? '<label for="perfilCsv">Conteúdo da exportação CSV</label><select id="perfilCsv"><option value="minimo">Operacional — sem nomes de clientes</option><option value="conferencia">Conferência — inclui nomes e referências</option></select><div class="esc">CSV local de todos os resultados da vista e filtros atuais, inclusive outras páginas. O modo operacional exclui nomes, originais a conferir e referências internas; códigos continuam sendo identificadores, não anonimização. Confira dados e importe códigos como texto. Para conferir nomes e originais, escolha essa opção antes de baixar.</div>' : '') +
    '</div><div id="listaSemana">' + corpoSemana() + '</div>';
}

function ordensSemanaVisiveis(){return ordensDaConta().filter(o=>ehAberto(o)||situacaoAConferir(o));}
function ordenarSemana(itens,ref=referenciaSemana){
  const chaves=itens.map(o=>({o,data:agendaPendenteClassificada(o,ref).data||"9999-99-99",cliente:nomeCliente(o.clienteId),numero:String(o.numero||""),id:String(o.id)}));
  return chaves.sort((a,b)=>a.data.localeCompare(b.data)||a.cliente.localeCompare(b.cliente)||a.numero.localeCompare(b.numero)||a.id.localeCompare(b.id)).map(x=>x.o);
}
function planoSemana(itens,modo=vistaSemana,ref=referenciaSemana){
  const classificado=new Map(itens.map(o=>[o,agendaPendenteClassificada(o,ref)]));
  const classificar=o=>classificado.get(o);
  const g=(rot,lista,sub=false,exibirVazio=false)=>({rot,itens:ordenarSemana(lista,ref),sub,exibirVazio});
  const porEtapa=()=>[
    ...GRUPOS.map(x=>({...g(x.rot,itens.filter(o=>x.status.includes(o.status)),false,true),vazio:x.vazio})),
    g("Situação a conferir",itens.filter(situacaoAConferir),false,filtroSemana==="conferir")];
  if(modo!=="roteiro")return porEtapa();
  const grupos=[g("Agenda atrasada",itens.filter(o=>classificar(o).janela==="atrasados"),true,true)];
  for(let n=0;n<=7;n++){
    const dia=somaDias(ref,n);
    grupos.push(g((n===0?"Hoje — ":n===1?"Amanhã — ":"")+formatoDataRelatorio(dia),itens.filter(o=>classificar(o).data===dia&&!!dia),true,true));
  }
  grupos.push(g("Além dos próximos 7 dias",itens.filter(o=>classificar(o).janela==="alem"),true,true),
    g("Sem data registrada",itens.filter(o=>classificar(o).janela==="semData"),true,true),
    g("Data inválida a conferir",itens.filter(o=>classificar(o).janela==="dataInvalida"),true,true),
    g("Na oficina",itens.filter(o=>classificar(o).janela==="oficina"),false,true),
    g("Situação a conferir",itens.filter(situacaoAConferir),false,true));
  return grupos;
}
function itensPlanoSemana(grupo){
  if(!grupo.sub)return grupo.itens;
  // Ordem visual/exportação por ação, sem sugerir sequência de deslocamento.
  return ["recolha","entrega"].flatMap(acao=>grupo.itens.filter(o=>classificarSemana(o).acao===acao));
}
function grupoCartaoSemana(o){return GRUPOS.find(x=>x.status.includes(o.status))||{id:"conferir",data:null};}
function corpoSemana(){
  const todas=ordensSemanaVisiveis(),indice=indiceNumerosOS(),itens=todas.filter(o=>combinaSemana(o,indice)),filtrando=!!(buscaSemana.trim()||filtroSemana);
  const plano=planoSemana(itens),pagina=paginarLista("semana",[vistaSemana,buscaSemana,filtroSemana],itens.length);
  let deslocamento=0;
  const grupos=plano.map(grupo=>{
    if(pagina.paginas<=1)return grupo;
    const ordenados=itensPlanoSemana(grupo),total=ordenados.length,ini=deslocamento;deslocamento+=total;
    return {...grupo,total,itens:ordenados.slice(Math.max(0,pagina.inicio-ini),Math.max(0,pagina.fim-ini)),exibirVazio:false};
  });
  const render=grupo=>{
    if(!grupo.itens.length&&!grupo.exibirVazio)return "";
    const conteudo=grupo.itens.length?(grupo.sub?
      ["recolha","entrega"].map(acao=>{
        const lista=grupo.itens.filter(o=>classificarSemana(o).acao===acao);
        return lista.length?'<div class="esc"><b>'+(acao==="recolha"?"Recolhas":"Entregas")+' ('+lista.length+')</b></div>'+lista.map(o=>cartaoSemana(o,grupoCartaoSemana(o),indice)).join(""):"";
      }).join(""):grupo.itens.map(o=>cartaoSemana(o,grupoCartaoSemana(o),indice)).join("")):
      '<div class="esc">'+esc(filtrando?"Nenhum chamado com os filtros.":grupo.vazio||"Nenhum registro nesta janela.")+'</div>';
    return '<section aria-label="'+esc(grupo.rot)+'"><h3>'+esc(grupo.rot)+' ('+(grupo.total??grupo.itens.length)+')</h3>'+(grupo.total!==undefined&&grupo.total!==grupo.itens.length?'<div class="esc">'+grupo.itens.length+' nesta página</div>':'')+conteudo+'</section>';
  };
  return (vistaSemana==="roteiro"?'<div class="esc">Datas registradas em Santa Catarina (America/Sao_Paulo). Referência: '+esc(formatoDataRelatorio(referenciaSemana))+'. Sem horários, rota ou confirmação de compromisso inferidos. A lista inclui hoje e os próximos sete dias.</div>':'')+
    (filtrando?'<div class="esc" role="status">'+itens.length+' de '+todas.length+' chamados abertos ou a conferir</div>':'')+
    controlesPagina("semana",pagina)+grupos.map(render).join("")+controlesPagina("semana",pagina,"rodape");
}
function baixarSemanaCsv(){
  if(!EU.admin||!acessoLiberadoNaTela()||VISTA!=="semana")return;
  const perfil=$("perfilCsv"),modo=perfil?.value==="conferencia"?"conferencia":"minimo";
  const indice=indiceNumerosOS();
  const linhas=planoSemana(ordensSemanaVisiveis().filter(o=>combinaSemana(o,indice))).flatMap(itensPlanoSemana).map(o=>{
    const grupo=grupoCartaoSemana(o),a=classificarSemana(o),i=identidadeOS(o,indice);
    return {numero:o.numero,etiqueta:o.chopeiraCodigo,cliente:nomeCliente(o.clienteId),situacao:status(o.status).rot,
      etapa:grupo.rot||"A conferir",data:a.data,statusOriginal:statusOriginalTexto(o.status),janela:JANELAS_ROTEIRO[a.janela],
      dataOriginal:a.janela==="dataInvalida"?statusOriginalTexto(a.original):"",orcamento:ROT_ORC_SEMANA[situacaoOrcamentoSemana(o)]||"",identificacao:i.falta,referencia:i.referencia};
  });
  if(!linhas.length)return toast("Nenhum chamado com estes filtros.","err");
  const blob=new Blob([csvSemana(linhas,modo)],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="GIBA_"+(vistaSemana==="roteiro"?"Roteiro":"Semana")+"_"+referenciaSemana+"_"+modo+".csv";
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
  if(perfil)perfil.value="minimo";toast("Lista CSV preparada no aparelho.","ok");
}

function cartaoSemana(o, g,indice){
  const s = status(o.status);
  const a=classificarSemana(o),iso=a.data,d=a.dias;
  let selo = "";
  if(d !== null){
    if(d < 0)       selo = '<span class="pill dg">atrasado ' + (-d) + ' dia' + (d === -1 ? "" : "s") + '</span>';
    else if(d === 0) selo = '<span class="pill pend">hoje</span>';
    else if(d === 1) selo = '<span class="pill cold">amanhã</span>';
    else             selo = '<span class="pill">em ' + d + ' dias</span>';
  }else if(a.acao){selo='<span class="pill '+(a.janela==="dataInvalida"?"pend":"")+'">'+(a.janela==="dataInvalida"?"data inválida a conferir":"sem data")+'</span>';}

  /* O que empacou dentro da oficina não tem data de agenda, e por isso
     não aparecia em lado nenhum — um chamado podia ficar três semanas
     parado sem nada a assinalá-lo. Estes selos são essa cobrança. */
  const estadoOrc=situacaoOrcamentoSemana(o),espera=estadoOrc==="aguardando"?diasEsperandoResposta(o,instanteSemana):null;
  if(espera!==null&&espera>0){
    selo += '<span class="pill ' + (espera > 7 ? "dg" : "orc") + '">sem resposta há ' +
            espera + ' dia' + (espera === 1 ? "" : "s") + '</span>';
  }
  if(estadoOrc==="vencido")selo+='<span class="pill dg">orçamento vencido</span>';
  if(estadoOrc==="conferir")selo+='<span class="pill pend">orçamento a conferir</span>';
  if(o.status === "aguardando_peca"){
    const parado = diasNoStatus(o);
    selo += '<span class="pill pend">esperando peça' +
            (parado ? " há " + parado + " dia" + (parado === 1 ? "" : "s") : "") + '</span>';
  }

  const urgente=!situacaoAConferir(o)&&((d!==null&&d<=0)||estadoOrc==="vencido"||(espera||0)>7);
  const procura = normalSemana(buscaSemana).split(/\s+/).filter(Boolean);
  const series = procura.length ? dadosSemana(o).series.filter(x=>procura.some(t=>normalSemana(x.serie).includes(t))) : [];
  return '<div class="reg' + (urgente ? " pend" : "") + '"><div class="top">' +
    '<div style="min-width:0">' +
      '<div class="nm mono">Etiqueta: ' + esc(o.chopeiraCodigo || "sem número") + '</div>' +
      (EU.admin ? '<div class="dt">OS: '+esc(o.numero||"sem número")+'</div>' + avisoIdentidadeOS(o,indice) : '') +
      etiquetaAtualDaOrdem(o) +
      series.map(x=>'<div class="dt">Série do componente '+esc(x.tipo||"não identificado")+': '+esc(x.serie)+'</div>').join("") +
      '<div class="dt">' + esc(nomeCliente(o.clienteId)) + '</div>' +
      (a.acao?'<div class="dt">'+(a.acao==="recolha"?"Recolha prevista":"Entrega prevista")+(iso?": "+esc(formatoDataRelatorio(iso)):"")+'</div>':'')+
      (a.janela==="dataInvalida"?'<div class="esc">Data original: '+esc(statusOriginalTexto(a.original))+'</div>':'') +
    '</div>' +
    '<button class="btn sm" data-id="'+esc(o.id)+'" onclick="abrirDaSemana(this.dataset.id)">Abrir</button>' +
  '</div>' +
  '<div style="margin-top:9px;display:flex;gap:6px;flex-wrap:wrap;align-items:center">' +
    '<span class="pill ' + s.pill + '">' + esc(s.rot) + '</span>' + (situacaoAConferir(o)?'<span class="esc">Status original: '+esc(statusOriginalTexto(o.status))+'</span>':'') + selo +
  '</div></div>';
}

function abrirDaSemana(id){
  window.__filtroChamados=ordensDaConta().some(o=>o.id===id&&situacaoAConferir(o))?"conferir":"abertos";window.__buscaChamados="";
  VISTA = "chamados";
  marcarNav("chamados");
  abrirOrdem(id);
}
