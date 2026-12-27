// Simulação local: a mesma página, com nomes fictícios e sem internet, Supabase ou Vercel.
// Nada é gravado: ao fechar a janela, as assinaturas de teste somem.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { exec } from 'node:child_process';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validar } from './lib/validar.js';

const PUBLICO = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const BASE = '/assinaturas';
const LINHAS = 22;
const EXEMPLOS = Number(process.env.EXEMPLOS ?? 30);
const NOMES = ['Fulano de Tal', 'Ciclano de Souza', 'Beltrano Pereira', 'José Exemplo da Conceição', 'Maria Modelo Gonçalves',
  'Antônio Teste Araújo', 'Ana Fictícia Moreira'];
const CIDADES = ['Goiânia', 'Anápolis', 'Aparecida de Goiânia', 'Trindade', 'São Paulo'];
const lista = Array.from({ length: EXEMPLOS }, (_, i) => ({
  chave: `exemplo:${i}`, nome: NOMES[i % 7], mascara: `CPF ***.${String(101 + i * 37).slice(-3)}.***-**`, cidade: CIDADES[i % 5], estado: i % 5 === 4 ? 'SP' : 'GO', pais: 'BR', publico: i !== 7, data: new Date().toISOString(),
}));

const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.pdf': 'application/pdf' };
const AVISO = '<div style="padding:8px 14px;text-align:center;font:600 15px system-ui;background:#fde68a;color:#3b2f00">SIMULAÇÃO: nomes fictícios, nada é gravado</div>';

function responder(res, status, dados) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(dados));
}

const servidor = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let rota = url.pathname.replace(/\/$/, '');
    if (rota === '') { res.writeHead(307, { Location: BASE }); return res.end(); }
    if (!rota.startsWith(BASE)) return responder(res, 404, { erro: 'rota' });
    rota = rota.slice(BASE.length);

    if (rota === '/api/config') return responder(res, 200, { turnstile: null });
    if (rota === '/api/assinaturas' && req.method === 'POST') {
      let texto = '';
      for await (const p of req) if ((texto += p).length > 10_000) return responder(res, 400, { erro: 'invalido' });
      let corpo;
      try { corpo = JSON.parse(texto); } catch { /* tratado abaixo */ }
      if (!corpo || typeof corpo !== 'object') return responder(res, 400, { erro: 'invalido' });
      const { campo, dados } = validar(corpo);
      if (campo) return responder(res, 422, { erro: 'invalido', campo });
      if (lista.some((a) => a.chave === dados.chave)) return responder(res, 409, { erro: 'repetida' });
      const { chave, nome, mascara, cidade, estado, pais, publico } = dados;
      lista.push({ chave, nome, mascara, cidade, estado, pais, publico, data: new Date().toISOString() });
      return responder(res, 201, { numero: lista.length });
    }
    if (rota === '/api/assinaturas') {
      const folha = Number(url.searchParams.get('folha') ?? 1);
      if (!Number.isInteger(folha) || folha < 1) return responder(res, 400, { erro: 'invalido' });
      const inicio = (folha - 1) * LINHAS;
      return responder(res, 200, {
        total: lista.length, folhas: Math.max(1, Math.ceil(lista.length / LINHAS)),
        itens: lista.slice(inicio, inicio + LINHAS).map((a, i) => ({
          numero: inicio + i + 1, data: a.data, situacao: a.publico ? 'publica' : 'reservada',
          nome: a.publico ? a.nome : null, documento: a.publico ? a.mascara : null, cidade: a.publico ? a.cidade : null, estado: a.publico ? a.estado : null, pais: a.publico ? a.pais : null,
        })),
      });
    }

    const nome = { '': '/index.html', '/lista': '/assinaturas.html' }[rota] ?? rota;
    if (!/^(\/fontes)?\/[\w-]+\.\w+$/.test(nome) || !TIPOS[extname(nome)]) return responder(res, 404, { erro: 'arquivo' });
    let conteudo;
    try { conteudo = await readFile(join(PUBLICO, nome)); } catch { return responder(res, 404, { erro: 'arquivo' }); }
    if (extname(nome) === '.html') conteudo = conteudo.toString('utf8').replace('<body>', '<body>' + AVISO);
    res.writeHead(200, { 'Content-Type': TIPOS[extname(nome)], 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : conteudo);
  } catch (e) {
    console.error(e.message);
    if (!res.headersSent) responder(res, 500, { erro: 'servidor' });
  }
});

let porta = Number(process.env.PORT ?? 3100);
servidor.on('error', (e) => {
  if (e.code !== 'EADDRINUSE' || porta > 3120) throw e;
  servidor.listen(++porta, '127.0.0.1');
});
servidor.on('listening', () => {
  const endereco = `http://localhost:${porta}${BASE}`;
  console.log(`\n  Simulação no ar:  ${endereco}\n  Lista:            ${endereco}/lista\n\n  Para encerrar, feche esta janela.\n`);
  if (process.platform === 'win32' && !process.env.SEM_NAVEGADOR) exec(`start "" "${endereco}"`);
});
servidor.listen(porta, '127.0.0.1');
