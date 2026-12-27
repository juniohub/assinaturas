const $ = (id) => document.getElementById(id);
const CAMPOS = ['nome', 'pais', 'estado', 'cidade', 'documento', 'aceite'];

// ---------- Lista de países, no idioma da pessoa ----------
const CODIGOS = ('AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ ' +
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR ' +
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP ' +
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ ' +
  'NA NC NE NF NG NI NL NP NR NU NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW ' +
  'SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ ' +
  'UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW').split(' ');

const nomes = new Intl.DisplayNames([window.LOCALE, 'pt-BR'], { type: 'region' });
$('pais').add(new Option('—', ''));
CODIGOS.map((c) => [nomes.of(c), c])
  .sort((a, b) => a[0].localeCompare(b[0], window.LOCALE))
  .forEach(([nome, codigo]) => $('pais').add(new Option(nome, codigo)));

const regiao = (navigator.language || '').split('-').pop().toUpperCase();
$('pais').value = CODIGOS.includes(regiao) && navigator.language.includes('-') ? regiao : window.IDIOMA === 'pt' ? 'BR' : '';

// ---------- CPF no Brasil, documento local nos outros países ----------
const digitos = (v) => v.replace(/\D/g, '');
const noBrasil = () => $('pais').value === 'BR';

function formatarCpf(v) {
  return digitos(v).slice(0, 11)
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, '$1-$2');
}

function cpfValido(v) {
  const cpf = digitos(v);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  return [9, 10].every((n) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(cpf[i]) * (n + 1 - i);
    return ((soma * 10) % 11) % 10 === Number(cpf[n]);
  });
}

function ajustarDocumento() {
  $('rotulo-cpf').hidden = !noBrasil();
  $('rotulo-doc').hidden = noBrasil();
  // Estados brasileiros em lista; nos outros países, texto livre
  $('rotulo-uf').hidden = $('estado').hidden = !noBrasil();
  $('rotulo-regiao').hidden = $('estado-livre').hidden = noBrasil();
  $('erro-estado').hidden = true;
  $('documento').inputMode = noBrasil() ? 'numeric' : 'text';
  $('documento').maxLength = noBrasil() ? 14 : 30;
  if (noBrasil()) $('documento').value = formatarCpf($('documento').value);
}
$('pais').addEventListener('change', ajustarDocumento);
$('documento').addEventListener('input', (e) => {
  const campo = e.target;
  // Só reformata com o cursor no fim, para não atrapalhar quem corrige no meio.
  if (noBrasil() && campo.selectionStart === campo.value.length) campo.value = formatarCpf(campo.value);
});
ajustarDocumento();

// ---------- Proteção contra robôs (só quando as chaves existem) ----------
let widget = null;
fetch('/assinaturas/api/config').then((r) => r.json()).then(({ turnstile: chave }) => {
  if (!chave) return;
  const s = document.createElement('script');
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  s.onload = () => {
    $('captcha').hidden = false;
    widget = turnstile.render('#captcha', { sitekey: chave, language: window.LOCALE.toLowerCase(), theme: 'light' });
  };
  document.head.append(s);
}).catch(() => {});

// ---------- Conferência e envio ----------
const regras = {
  nome: () => {
    const v = $('nome').value.trim();
    const latino = /^[\p{Script=Latin}\p{P}\s]+$/u.test(v);
    return v.length >= 2 && /^[\p{L}\p{M}\p{P}\s]+$/u.test(v) && (!latino || /\s/.test(v));
  },
  pais: () => $('pais').value !== '',
  documento: () => (noBrasil() ? cpfValido($('documento').value)
    : $('documento').value.replace(/[^\p{L}\p{N}]/gu, '').length >= 4),
  estado: () => (noBrasil() ? $('estado').value !== '' : $('estado-livre').value.trim().length >= 2),
  cidade: () => $('cidade').value.trim().length >= 2,
  aceite: () => $('aceite').checked,
};

$('estado-livre').addEventListener('input', () => marcar('estado', false));

function marcar(campo, temErro) {
  $('erro-' + campo).hidden = !temErro;
  $(campo).setAttribute('aria-invalid', String(temErro));
  if (campo === 'estado') $('estado-livre').setAttribute('aria-invalid', String(temErro));
}
CAMPOS.forEach((c) => ['input', 'change'].forEach((ev) => $(c).addEventListener(ev, () => {
  marcar(c, false);
  $('aviso-repetida').hidden = true;
})));

$('formulario').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('aviso-repetida').hidden = $('aviso-falha').hidden = true;
  const errados = CAMPOS.filter((c) => { const ruim = !regras[c](); marcar(c, ruim); return ruim; });
  if (errados.length) return $(errados[0] === 'estado' && !noBrasil() ? 'estado-livre' : errados[0]).focus();

  $('botao').disabled = true;
  try {
    const resposta = await fetch('/assinaturas/api/assinaturas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nome: $('nome').value, documento: $('documento').value,
        cidade: $('cidade').value, estado: $(noBrasil() ? 'estado' : 'estado-livre').value, pais: $('pais').value, aceite: $('aceite').checked,
        reservado: $('reservado').checked, captcha: widget === null ? undefined : turnstile.getResponse(widget),
      }),
    });
    const { campo, numero } = await resposta.json();
    if (resposta.status === 201) return location.assign('/assinaturas/lista?obrigado=' + numero);
    if (resposta.status === 409) $('aviso-repetida').hidden = false;
    else if (resposta.status === 422 && CAMPOS.includes(campo)) { marcar(campo, true); $(campo).focus(); }
    else $('aviso-falha').hidden = false;
  } catch {
    $('aviso-falha').hidden = false;
  }
  if (widget !== null) turnstile.reset(widget);
  $('botao').disabled = false;
});
// Ao voltar pelo botão do navegador, o formulário precisa funcionar de novo.
window.addEventListener('pageshow', () => { $('botao').disabled = false; });

fetch('/assinaturas/documento.pdf', { method: 'HEAD' })
  .then((r) => { $('documento-link').hidden = !r.ok; })
  .catch(() => {});
