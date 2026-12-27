import { rpc } from '../../../lib/db.js';
import { cifrar, digital } from '../../../lib/cripto.js';
import { validar } from '../../../lib/validar.js';

export const dynamic = 'force-dynamic';
const responder = (status, dados) => Response.json(dados, { status, headers: { 'Cache-Control': 'no-store' } });
const falhou = (e) => { console.error(e.message); return responder(503, { erro: 'servidor' }); };

async function humano(token) {
  if (!process.env.TURNSTILE_SECRET_KEY) return true;
  if (typeof token !== 'string' || !token) return false;
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY, response: token }),
  });
  return (await r.json()).success === true;
}

export async function GET(req) {
  const p = new URL(req.url).searchParams.get('folha');
  const folha = p === null ? 1 : Number(p);
  if (!Number.isInteger(folha) || folha < 1 || folha > 1e6) return responder(400, { erro: 'invalido' });
  try { return responder(200, await rpc('assinatura_folha', { p_folha: folha })); } catch (e) { return falhou(e); }
}

export async function POST(req) {
  let corpo;
  try {
    const texto = await req.text();
    if (texto.length > 10_000) throw new Error();
    corpo = JSON.parse(texto);
  } catch { return responder(400, { erro: 'invalido' }); }
  if (!corpo || typeof corpo !== 'object') return responder(400, { erro: 'invalido' });

  const { campo, dados } = validar(corpo);
  if (campo) return responder(422, { erro: 'invalido', campo });
  try {
    if (!(await humano(corpo.captcha))) return responder(403, { erro: 'captcha' });
    const numero = await rpc('assinatura_criar', {
      p_chave: digital(dados.chave), p_documento: cifrar(dados.documento), p_mascara: dados.mascara,
      p_nome: dados.nome, p_cidade: dados.cidade, p_estado: dados.estado, p_pais: dados.pais, p_publico: dados.publico,
    });
    return numero === null ? responder(409, { erro: 'repetida' }) : responder(201, { numero });
  } catch (e) { return falhou(e); }
}
