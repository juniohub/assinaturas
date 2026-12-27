// Escolhe o idioma do aparelho da pessoa e avisa o Google Tradutor antes de ele carregar.
(function () {
  function ler() { try { return localStorage.getItem('idioma'); } catch { return null; } }
  function normalizar(l) {
    l = (l || 'pt').toLowerCase();
    if (l.startsWith('zh')) return /tw|hk|mo|hant/.test(l) ? 'zh-TW' : 'zh-CN';
    l = l.split('-')[0];
    return { he: 'iw', nb: 'no', nn: 'no', fil: 'tl' }[l] || l;
  }
  function gravarCookie(idioma) {
    var partes = location.hostname.split('.');
    var dominios = [''];
    for (var i = 0; i < partes.length - 1; i++) dominios.push(';domain=.' + partes.slice(i).join('.'));
    dominios.forEach(function (d) {
      document.cookie = 'googtrans=;path=/;expires=Thu, 01 Jan 1970 00:00:00 GMT' + d;
    });
    if (idioma !== 'pt') document.cookie = 'googtrans=/pt/' + idioma + ';path=/';
  }

  var idioma = ler() || normalizar(navigator.language);
  gravarCookie(idioma);
  window.IDIOMA = idioma;
  window.LOCALE = ler() ? idioma.replace('iw', 'he') : navigator.language || 'pt-BR';

  window.iniciarTradutor = function () {
    new google.translate.TranslateElement({ pageLanguage: 'pt', autoDisplay: false }, 'tradutor');
  };

  document.addEventListener('DOMContentLoaded', function () {
    var seletor = document.getElementById('idioma');
    if (![].some.call(seletor.options, function (o) { return o.value === idioma; })) {
      var nome = idioma;
      try { nome = new Intl.DisplayNames([idioma], { type: 'language' }).of(idioma); } catch { /* usa o código */ }
      seletor.add(new Option(nome, idioma));
    }
    seletor.value = idioma;
    seletor.addEventListener('change', function () {
      try { localStorage.setItem('idioma', seletor.value); } catch { /* segue sem guardar */ }
      gravarCookie(seletor.value);
      location.reload();
    });
  });
})();
