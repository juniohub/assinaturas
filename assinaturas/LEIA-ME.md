# Abaixo-assinado: como pôr no ar

Página (Vercel) + Postgres (Supabase). Responde em `/assinaturas` (formulário) e `/assinaturas/lista` (folha timbrada).
Esta versão substitui o zip anterior: se você já rodou o SQL antigo, use um projeto novo no Supabase.

## 1. Banco (Supabase)
1. Crie um projeto, de preferência na região de São Paulo.
2. SQL Editor > New query > cole `supabase/schema.sql` inteiro > Run.
3. Em Project Settings > API Keys, copie a URL e a chave **secreta**.

## 2. Chave que protege os CPFs
Na pasta do projeto: `node scripts/gerar-chave.mjs`. O resultado é a `CHAVE_DADOS`.
**Guarde uma cópia no cofre de senhas.** Se ela se perder, ninguém consegue mais ler os CPFs. Não troque depois que houver assinaturas.

## 3. Página (Vercel)
1. Suba esta pasta para um repositório **privado** no GitHub.
2. Vercel > Add New > Project > importe o repositório.
3. Em Environment Variables, preencha o que está em `.env.example`. Deploy.
4. Teste em `https://SEU-PROJETO.vercel.app/assinaturas`.

Para mostrar o documento explicativo no topo do formulário, coloque o PDF em `public/documento.pdf`.

## 4. Ligar em tabernaculodafe.org.br/assinaturas
No projeto do site atual, acrescente no `next.config` e publique:

```js
async rewrites() {
  return [
    { source: '/assinaturas', destination: 'https://SEU-PROJETO.vercel.app/assinaturas' },
    { source: '/assinaturas/:path*', destination: 'https://SEU-PROJETO.vercel.app/assinaturas/:path*' },
  ];
},
```

Se já existir um `rewrites`, junte as duas linhas nele.
Sem acesso ao código do site? Adicione o domínio `assinaturas.tabernaculodafe.org.br` a este projeto na Vercel e crie no DNS o registro que ela indicar.

## 5. Antes de divulgar
- **Turnstile (robôs):** crie um widget na Cloudflare para os domínios usados, preencha as duas chaves e faça novo deploy.
- Apague os testes para começar do 1, no SQL Editor: `truncate public.assinaturas;` **Isso apaga tudo: só antes de divulgar.**

## Dia a dia
- **Lista completa com CPF:** crie `.env.local` com as mesmas variáveis e rode `node --env-file=.env.local scripts/exportar.mjs`. Gera `folhas-para-imprimir.html` (abra no Chrome e use Ctrl+P, papel A4, sem margens) e `lista-completa.csv`. Apague os dois do computador depois de usar.
- **Pedido de exclusão:** no SQL Editor, `select public.assinatura_remover(123);`. Os dados somem e os outros números não mudam.

## Simular no computador antes de publicar
Dois cliques em `SIMULAR.bat` (ou `node simular.mjs`). Abre em `http://localhost:3100/assinaturas` com nomes fictícios. Nada é gravado.
