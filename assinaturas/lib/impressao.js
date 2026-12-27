// Folhas timbradas em A4, com o documento completo. Uso interno da igreja.
import { readFileSync } from 'node:fs';

const LINHAS = 22;
const paises = new Intl.DisplayNames(['pt-BR'], { type: 'region' });
const publico = (f) => readFileSync(new URL(`../public/${f}`, import.meta.url)).toString('base64');
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function folhasHtml(assinaturas) {
  const porNumero = new Map(assinaturas.map((a) => [a.numero, a]));
  const folhas = Math.max(1, Math.ceil(Math.max(0, ...porNumero.keys()) / LINHAS));
  const fontes = [['Caveat', 'caveat'], ['Kalam', 'kalam'], ['Nothing', 'nothing-you-could-do'], ['Aurore', 'la-belle-aurore']]
    .map(([n, f]) => `@font-face{font-family:${n};src:url(data:font/woff2;base64,${publico(`fontes/${f}.woff2`)})}`).join('');
  const linha = (n) => {
    const a = porNumero.get(n);
    if (!a) return `<li><b>${n}.</b></li>`;
    const estilo = (n * 7 + a.nome.length) % 4;
    return `<li><b>${n}.</b><span class="m${estilo}${a.nome.length > 30 ? ' longo' : ''}">${esc(a.nome)}</span>` +
      `<i>${esc(a.documento)}</i><i>${esc([a.cidade, a.estado, paises.of(a.pais)].filter(Boolean).join(', '))}</i></li>`;
  };
  const folha = (_, f) => `<section><header><img src="data:image/jpeg;base64,${publico('emblema.jpg')}" alt=""><h1>IGREJA EVANGÉLICA CRISTÃ</h1></header>
<ol>${Array.from({ length: LINHAS }, (_, i) => linha(f * LINHAS + i + 1)).join('')}</ol>
<footer><em>Av. Castelo Branco, 6.650 - Bairro Ipiranga - Goiânia - GO<br>CNPJ 01091537/0001-77 &emsp; Fone: (62) 4013-9090</em><br>tabernaculodafe.org.br &emsp; e-mail: igreja@tabernaculodafe.org.br<p>${f + 1}</p></footer></section>`;
  return `<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><title>Abaixo-assinado: folhas para imprimir</title><style>${fontes}
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0}
section{width:210mm;height:296mm;padding:9mm 14mm 7mm;display:flex;flex-direction:column;break-after:page;overflow:hidden}
section:last-child{break-after:auto}
header{display:flex;gap:6mm}header img{width:32mm;height:24.5mm}
h1{flex:1;margin:0;padding-top:7mm;font:700 17pt 'Times New Roman',Tinos,serif;text-align:center;border-bottom:.7mm solid #3b76b8}
ol{list-style:none;margin:4mm 0 3mm;padding:0;border-top:.2mm solid #999}
li{height:10mm;display:grid;grid-template-columns:11mm 1fr 33mm 56mm;column-gap:2mm;align-items:end;border-bottom:.2mm solid #999;padding-bottom:.4mm;color:#22329a}
li b{align-self:start;padding-top:.8mm;font:700 9pt 'Courier New',Cousine,monospace;color:#111}
li span{line-height:1}li i{font:10pt/1.05 Kalam;text-align:right}
.m0{font:19pt Caveat}.m1{font:14pt Kalam}.m2{font:12pt Nothing}.m3{font:16pt Aurore}
li .longo{font:11pt/1 Kalam}
footer{margin-top:auto;text-align:center;font:700 10pt/1.35 'Times New Roman',Tinos,serif}footer p{margin:1mm 0 0;font-weight:400}
</style><body>${Array.from({ length: folhas }, folha).join('')}</body></html>`;
}
