const $ = (id) => document.getElementById(id);
const nomes = new Intl.DisplayNames([window.LOCALE, 'pt-BR'], { type: 'region' });
const data = new Intl.DateTimeFormat(window.LOCALE, { dateStyle: 'short' });
let ultimo = '';

if (location.search === '?obrigado') {
  $('titulo').hidden = true;
  $('obrigado').hidden = false;
  $('assinar').hidden = true;
}

function linha(a) {
  const li = document.createElement('li');
  const nome = document.createElement('strong');
  const local = document.createElement('span');
  const quando = document.createElement('time');
  nome.textContent = a.nome;
  local.textContent = `${a.cidade}, ${nomes.of(a.pais)}`;
  quando.dateTime = a.criado_em;
  quando.textContent = data.format(new Date(a.criado_em));
  li.append(nome, local, quando);
  return li;
}

async function carregar() {
  $('mais').disabled = true;
  $('falha').hidden = true;
  try {
    const r = await fetch('/api/assinaturas?antes=' + ultimo);
    if (!r.ok) throw new Error();
    const { total, itens, temMais } = await r.json();
    $('total').textContent = total.toLocaleString(window.LOCALE);
    $('lista').append(...itens.map(linha));
    if (itens.length) ultimo = itens.at(-1).id;
    $('vazia').hidden = total > 0;
    $('mais').hidden = !temMais;
  } catch {
    $('falha').hidden = false;
  }
  $('mais').disabled = false;
}
$('mais').addEventListener('click', carregar);
carregar();
