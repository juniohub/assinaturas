import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';

function derivar(uso) {
  const mestra = Buffer.from(process.env.CHAVE_DADOS ?? '', 'base64');
  if (mestra.length !== 32) throw new Error('CHAVE_DADOS ausente ou inválida');
  return Buffer.from(hkdfSync('sha256', mestra, '', `assinaturas:${uso}`, 32));
}

// Impressao digital do documento: serve para barrar repeticao sem revelar o numero.
export const digital = (texto) => createHmac('sha256', derivar('digital')).update(texto).digest('hex');

export function cifrar(texto) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', derivar('cifra'), iv);
  const dados = Buffer.concat([c.update(texto, 'utf8'), c.final()]);
  return ['v1', iv, c.getAuthTag(), dados].map((p) => (p === 'v1' ? p : p.toString('base64url'))).join('.');
}

export function decifrar(pacote) {
  const [versao, iv, selo, dados] = pacote.split('.');
  if (versao !== 'v1') throw new Error('formato desconhecido');
  const d = createDecipheriv('aes-256-gcm', derivar('cifra'), Buffer.from(iv, 'base64url'), { authTagLength: 16 });
  d.setAuthTag(Buffer.from(selo, 'base64url'));
  return Buffer.concat([d.update(Buffer.from(dados, 'base64url')), d.final()]).toString('utf8');
}
