const $ = (id) => document.getElementById(id);
const LINHAS = 22; // linhas por folha, como no caderno de papel
const paises = new Intl.DisplayNames([window.LOCALE, 'pt-BR'], { type: 'region' });
const data = new Intl.DateTimeFormat(window.LOCALE, { dateStyle: 'short' });
const busca = new URLSearchParams(location.search);
const inteiro = (v) => (/^[1-9]\d{0,8}$/.test(v ?? '') ? Number(v) : null);
const meu = inteiro(busca.get('obrigado'));
let folha = inteiro(busca.get('folha')) ?? (meu ? Math.ceil(meu / LINHAS) : 1);
let folhas = 1;
let pedido = 0;

if (meu) {
  $('titulo').hidden = true;
  $('meu').textContent = meu.toLocaleString(window.LOCALE);
  $('obrigado').hidden = false;
  $('assinar').hidden = true;
}

function criar(tag, classe, texto) {
  const e = document.createElement(tag);
  e.className = classe;
  e.textContent = texto;
  return e;
}

function linha(numero, a) {
  const li = document.createElement('li');
  li.append(criar('span', 'n', numero + '.'));
  if (!a) return li; // linha em branco, à espera da próxima assinatura
  if (numero === meu) li.classList.add('eu');
  li.title = data.format(new Date(a.data));
  if (a.situacao === 'publica') {
    li.append(criar('span', 'nome m' + ((numero * 7 + a.nome.length) % 4), a.nome));
    li.append(criar('span', 'doc', a.documento ?? ''));
    li.append(criar('span', 'local', [a.cidade, a.estado, paises.of(a.pais)].filter(Boolean).join(', ')));
  } else {
    li.append(criar('span', 'nota', a.situacao === 'removida' ? 'Assinatura removida a pedido' : 'Assinou e preferiu não mostrar o nome'));
  }
  return li;
}

async function carregar() {
  const este = ++pedido;
  try {
    const r = await fetch('/assinaturas/api/assinaturas?folha=' + folha);
    if (!r.ok) throw new Error();
    const d = await r.json();
    if (este !== pedido) return; // a pessoa já trocou de folha
    if (folha > d.folhas) { folha = d.folhas; return carregar(); }
    folhas = d.folhas;
    const porNumero = new Map(d.itens.map((a) => [a.numero, a]));
    const primeiro = (folha - 1) * LINHAS + 1;
    $('lista').replaceChildren(...Array.from({ length: LINHAS }, (_, i) => linha(primeiro + i, porNumero.get(primeiro + i))));
    $('total').textContent = d.total.toLocaleString(window.LOCALE);
    $('uma').hidden = d.total !== 1;
    $('varias').hidden = d.total === 1;
    $('pagina').textContent = $('atual').textContent = folha;
    $('ultima').textContent = folhas;
    $('anterior').disabled = folha <= 1;
    $('proxima').disabled = folha >= folhas;
    $('folhas').hidden = folhas < 2;
    $('vazia').hidden = d.total > 0;
    $('falha').hidden = true;
  } catch {
    if (este === pedido) $('falha').hidden = false;
  }
}

function virar(passo) {
  folha = Math.min(folhas, Math.max(1, folha + passo));
  carregar().then(() => document.querySelector('.folha').scrollIntoView());
}
$('anterior').addEventListener('click', () => virar(-1));
$('proxima').addEventListener('click', () => virar(1));

carregar().then(() => document.querySelector('.eu')?.scrollIntoView({ block: 'center' }));
// Contador e folha ao vivo
setInterval(() => { if (!document.hidden) carregar(); }, 15000);
