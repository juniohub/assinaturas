// Servidor da página de assinaturas. Não precisa instalar nada além do Node.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const PORTA = process.env.PORT || 3000;
const PUBLICO = path.join(__dirname, 'publico');
const DADOS = process.env.PASTA_DADOS || path.join(__dirname, 'dados');
const POR_PAGINA = 50;

fs.mkdirSync(DADOS, { recursive: true });
const banco = new DatabaseSync(path.join(DADOS, 'assinaturas.db'));
// "chave" é única: o próprio banco impede que a mesma pessoa assine duas vezes.
banco.exec(`CREATE TABLE IF NOT EXISTS assinaturas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chave TEXT NOT NULL UNIQUE,
  nome TEXT NOT NULL,
  documento TEXT NOT NULL,
  cidade TEXT NOT NULL,
  pais TEXT NOT NULL,
  criado_em TEXT NOT NULL
)`);
// Bancos criados antes do campo estado ganham a coluna sem perder nada.
if (!banco.prepare('PRAGMA table_info(assinaturas)').all().some((c) => c.name === 'estado')) {
  banco.exec("ALTER TABLE assinaturas ADD COLUMN estado TEXT NOT NULL DEFAULT ''");
}
const inserir = banco.prepare(
  'INSERT INTO assinaturas (chave, nome, documento, cidade, estado, pais, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?)');
const contar = banco.prepare('SELECT COUNT(*) AS total FROM assinaturas');
// O documento completo nunca sai do servidor: a lista recebe só a parte mascarada.
const listar = banco.prepare(
  'SELECT id, nome, chave, documento, cidade, estado, pais, criado_em FROM assinaturas WHERE id < ? ORDER BY id DESC LIMIT ?');

const nomesDePaises = new Intl.DisplayNames(['pt-BR'], { type: 'region', fallback: 'none' });
const paisExiste = (p) => /^[A-Z]{2}$/.test(p) && Boolean(nomesDePaises.of(p));

function cpfValido(cpf) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  for (const n of [9, 10]) {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(cpf[i]) * (n + 1 - i);
    if (((soma * 10) % 11) % 10 !== Number(cpf[n])) return false;
  }
  return true;
}

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const limpar = (v) => (typeof v === 'string' ? v.normalize('NFC').replace(/[\p{C}\s]+/gu, ' ').trim() : '');

// O que aparece na lista publica: so um pedaco, para a pessoa se reconhecer.
function mascarar(documento, ehCpf) {
  if (ehCpf) return `CPF ***.${documento.slice(3, 6)}.***-**`;
  return 'Doc. ***' + (documento.length >= 7 ? documento.slice(-2) : '');
}

function validar(corpo) {
  const nome = limpar(corpo.nome);
  const cidade = limpar(corpo.cidade);
  const pais = limpar(corpo.pais);
  const estado = limpar(corpo.estado);
  const documento = limpar(corpo.documento).toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');

  const alfabetoLatino = /^[\p{Script=Latin}\p{P}\s]+$/u.test(nome);
  if (nome.length < 2 || nome.length > 120 || !/^[\p{L}\p{M}\p{P}\s]+$/u.test(nome) ||
      (alfabetoLatino && !nome.includes(' '))) return { campo: 'nome' };
  if (!paisExiste(pais)) return { campo: 'pais' };
  if (pais === 'BR' ? !UFS.includes(estado) : estado.length < 2 || estado.length > 60) return { campo: 'estado' };
  const ehCpf = cpfValido(documento);
  if (pais === 'BR' ? !ehCpf : documento.length < 4 || documento.length > 30) return { campo: 'documento' };
  if (cidade.length < 2 || cidade.length > 100) return { campo: 'cidade' };
  if (corpo.aceite !== true) return { campo: 'aceite' };

  const chave = ehCpf ? `CPF:${documento}` : `${pais}:${documento}`;
  return { dados: [chave, nome, documento, cidade, estado, pais, new Date().toISOString()] };
}

function responder(res, status, dados) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(dados));
}

async function lerCorpo(req) {
  const partes = [];
  let tamanho = 0;
  for await (const parte of req) {
    tamanho += parte.length;
    if (tamanho > 10_000) throw new Error('corpo grande demais');
    partes.push(parte);
  }
  const corpo = JSON.parse(Buffer.concat(partes).toString('utf8'));
  if (!corpo || typeof corpo !== 'object') throw new Error('corpo inválido');
  return corpo;
}

async function assinar(req, res) {
  let corpo;
  try { corpo = await lerCorpo(req); } catch { return responder(res, 400, { erro: 'invalido' }); }
  const { campo, dados } = validar(corpo);
  if (campo) return responder(res, 422, { erro: 'invalido', campo });
  try {
    inserir.run(...dados);
  } catch (e) {
    if (/UNIQUE/.test(e.message)) return responder(res, 409, { erro: 'repetida' });
    throw e;
  }
  responder(res, 201, { ok: true });
}

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.pdf': 'application/pdf',
};

function arquivo(req, res, caminho) {
  const nome = caminho === '/' ? 'index.html' : caminho.slice(1);
  const tipo = TIPOS[path.extname(nome)];
  const completo = path.join(PUBLICO, nome);
  // Só nomes simples, direto da pasta "publico".
  if (!/^[\w-]+\.\w+$/.test(nome) || !tipo || !fs.existsSync(completo)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Página não encontrada');
  }
  res.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY' });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(completo).pipe(res);
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/assinaturas' && req.method === 'POST') return await assinar(req, res);
    if (url.pathname === '/api/assinaturas' && req.method === 'GET') {
      const antes = Number(url.searchParams.get('antes'));
      const itens = listar.all(Number.isSafeInteger(antes) && antes > 0 ? antes : Number.MAX_SAFE_INTEGER, POR_PAGINA + 1);
      return responder(res, 200, {
        total: contar.get().total, temMais: itens.length > POR_PAGINA, itens: itens.slice(0, POR_PAGINA).map(({ chave, documento, ...a }) => ({ ...a, documento: mascarar(documento, chave.startsWith('CPF:')) })),
      });
    }
    if (req.method === 'GET' || req.method === 'HEAD') return arquivo(req, res, url.pathname);
    responder(res, 405, { erro: 'metodo' });
  } catch (e) {
    console.error(e.message);
    if (!res.headersSent) responder(res, 500, { erro: 'servidor' }); else res.end();
  }
}).listen(PORTA, () => console.log(`Página de assinaturas em http://localhost:${PORTA}`));
