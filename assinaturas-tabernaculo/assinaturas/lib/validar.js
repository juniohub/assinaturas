const nomesDePaises = new Intl.DisplayNames(['pt-BR'], { type: 'region', fallback: 'none' });
const paisExiste = (p) => /^[A-Z]{2}$/.test(p) && Boolean(nomesDePaises.of(p));

function cpfValido(cpf) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  return [9, 10].every((n) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(cpf[i]) * (n + 1 - i);
    return ((soma * 10) % 11) % 10 === Number(cpf[n]);
  });
}

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const limpar = (v) => (typeof v === 'string' ? v.normalize('NFC').replace(/[\p{C}\s]+/gu, ' ').trim() : '');

// O que aparece na lista publica: so um pedaco, para a pessoa se reconhecer.
function mascarar(documento, ehCpf) {
  if (ehCpf) return `CPF ***.${documento.slice(3, 6)}.***-**`;
  return 'Doc. ***' + (documento.length >= 7 ? documento.slice(-2) : '');
}

export function validar(corpo) {
  const nome = limpar(corpo.nome), cidade = limpar(corpo.cidade), pais = limpar(corpo.pais), estado = limpar(corpo.estado);
  const documento = limpar(corpo.documento).toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');
  const latino = /^[\p{Script=Latin}\p{P}\s]+$/u.test(nome);
  if (nome.length < 2 || nome.length > 120 || !/^[\p{L}\p{M}\p{P}\s]+$/u.test(nome) ||
      (latino && !nome.includes(' '))) return { campo: 'nome' };
  if (!paisExiste(pais)) return { campo: 'pais' };
  if (pais === 'BR' ? !UFS.includes(estado) : estado.length < 2 || estado.length > 60) return { campo: 'estado' };
  const ehCpf = cpfValido(documento);
  if (pais === 'BR' ? !ehCpf : documento.length < 4 || documento.length > 30) return { campo: 'documento' };
  if (cidade.length < 2 || cidade.length > 100) return { campo: 'cidade' };
  if (corpo.aceite !== true) return { campo: 'aceite' };
  return { dados: { nome, cidade, estado, pais, documento,
    chave: ehCpf ? `CPF:${documento}` : `${pais}:${documento}`, mascara: mascarar(documento, ehCpf), publico: corpo.reservado !== true } };
}
