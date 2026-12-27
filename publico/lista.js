const $ = (id) => document.getElementById(id);
const LINHAS = 22; // linhas por folha, como no caderno de papel
const paises = new Intl.DisplayNames([window.LOCALE, 'pt-BR'], { type: 'region' });
const data = new Intl.DateTimeFormat(window.LOCALE, { dateStyle: 'short' });
let todas = [];
let folha = 1;

if (location.search === '?obrigado') {
  $('titulo').hidden = true;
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
  if (!a) return li;
  li.title = data.format(new Date(a.criado_em));
  li.append(criar('span', 'nome m' + ((numero * 7 + a.nome.length) % 4), a.nome));
  li.append(criar('span', 'doc', a.documento ?? ''));
  li.append(criar('span', 'local', [a.cidade, a.estado, paises.of(a.pais)].filter(Boolean).join(', ')));
  return li;
}

function mostrar() {
  const folhas = Math.max(1, Math.ceil(todas.length / LINHAS));
  folha = Math.min(folhas, Math.max(1, folha));
  const inicio = (folha - 1) * LINHAS;
  $('lista').replaceChildren(...Array.from({ length: LINHAS }, (_, i) => linha(inicio + i + 1, todas[inicio + i])));
  $('total').textContent = todas.length.toLocaleString(window.LOCALE);
  $('uma').hidden = todas.length !== 1;
  $('varias').hidden = todas.length === 1;
  $('pagina').textContent = $('atual').textContent = folha;
  $('ultima').textContent = folhas;
  $('anterior').disabled = folha <= 1;
  $('proxima').disabled = folha >= folhas;
  $('folhas').hidden = folhas < 2;
  $('vazia').hidden = todas.length > 0;
}

async function carregar() {
  try {
    const itens = [];
    for (let antes = '', mais = true; mais;) {
      const r = await fetch('/api/assinaturas?antes=' + antes);
      if (!r.ok) throw new Error();
      const d = await r.json();
      itens.push(...d.itens);
      antes = d.itens.at(-1)?.id;
      mais = d.temMais;
    }
    // Programa antigo ainda ligado: ele descarta o estado sem avisar
    if (itens.some((a) => a.estado === undefined)) {
      $('falha').textContent = 'ATENÇÃO: o programa que está aberto é o antigo. Feche a janela preta e abra o INICIAR.bat.';
      $('falha').hidden = false;
    } else $('falha').hidden = true;
    todas = itens.reverse(); // da primeira para a última: 1, 2, 3...
    mostrar();
  } catch {
    $('falha').hidden = false;
  }
}

function virar(passo) {
  folha += passo;
  mostrar();
  document.querySelector('.folha').scrollIntoView();
}
$('anterior').addEventListener('click', () => virar(-1));
$('proxima').addEventListener('click', () => virar(1));

// Quem acabou de assinar vai direto para a última folha
if (location.search === '?obrigado') folha = Infinity;
carregar();
setInterval(() => { if (!document.hidden) carregar(); }, 15000);
