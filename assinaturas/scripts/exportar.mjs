// Lista completa, com CPF legivel: folhas timbradas para imprimir + CSV para o Excel.
// Uso (na pasta do projeto, com .env.local preenchido):
//   node --env-file=.env.local scripts/exportar.mjs
import { writeFileSync } from 'node:fs';
import { decifrar } from '../lib/cripto.js';
import { folhasHtml } from '../lib/impressao.js';

const chave = process.env.SUPABASE_SECRET_KEY;
const linhas = [];
for (;;) {
  const ultimo = linhas.at(-1)?.numero ?? 0;
  const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/assinaturas?select=numero,nome,documento_cifrado,cidade,estado,pais,criado_em` +
    `&removida_em=is.null&numero=gt.${ultimo}&order=numero&limit=500`,
  { headers: { apikey: chave, ...(chave.startsWith('eyJ') && { Authorization: `Bearer ${chave}` }) } });
  if (!r.ok) throw new Error(`Supabase: ${r.status} ${await r.text()}`);
  const lote = await r.json();
  if (!lote.length) break;
  linhas.push(...lote);
}
for (const l of linhas) {
  const d = decifrar(l.documento_cifrado);
  l.documento = l.pais === 'BR' ? d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : d;
}
writeFileSync('folhas-para-imprimir.html', folhasHtml(linhas));

// O apostrofo impede o Excel de executar texto como formula
const celula = (v) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`;
const csv = [['Numero', 'Nome', 'Documento', 'Cidade', 'Estado', 'Pais', 'Data'], ...linhas.map((l) => [
  l.numero, l.nome, l.documento, l.cidade, l.estado, l.pais,
  new Date(l.criado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
])].map((l) => l.map(celula).join(';')).join('\r\n');
writeFileSync('lista-completa.csv', '\ufeff' + csv);
console.log(`${linhas.length} assinaturas em folhas-para-imprimir.html e lista-completa.csv. Contêm CPF: guarde com cuidado.`);
