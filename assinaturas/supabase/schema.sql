-- Rode este arquivo inteiro no Supabase: SQL Editor > New query > Run
begin;

create table public.assinaturas (
  numero            bigint primary key check (numero > 0),
  chave             text unique,        -- impressao digital do documento (nao da para reverter)
  documento_cifrado text,               -- CPF/documento cifrado; a chave fica so na Vercel
  documento_parcial text,               -- o pedaco que aparece na lista publica
  nome              text check (char_length(nome) between 2 and 120),
  cidade            text check (char_length(cidade) between 2 and 100),
  estado            text check (char_length(estado) <= 60),
  pais              text check (pais ~ '^[A-Z]{2}$'),
  nome_publico      boolean not null default true,
  aceite_versao     text not null default '2026-12-27',
  criado_em         timestamptz not null default now(),
  removida_em       timestamptz
);

-- Camada 1: ninguem chega na tabela pela internet, so o servidor da pagina.
alter table public.assinaturas enable row level security;
revoke all on public.assinaturas from public, anon, authenticated;
grant select, insert, update, delete on public.assinaturas to service_role;

-- Numera em fila: sem repetir e sem pular, mesmo com muita gente ao mesmo tempo.
-- Devolve null quando a pessoa ja assinou.
create function public.assinatura_criar(
  p_chave text, p_documento text, p_mascara text, p_nome text, p_cidade text, p_estado text, p_pais text, p_publico boolean
) returns bigint
language plpgsql set search_path = '' as $$
declare n bigint;
begin
  perform pg_advisory_xact_lock(8799001);
  if exists (select 1 from public.assinaturas where chave = p_chave) then return null; end if;
  insert into public.assinaturas (numero, chave, documento_cifrado, documento_parcial, nome, cidade, estado, pais, nome_publico)
  select coalesce(max(numero), 0) + 1, p_chave, p_documento, p_mascara, p_nome, p_cidade, p_estado, p_pais, p_publico
    from public.assinaturas
  returning numero into n;
  return n;
end $$;

-- Uma folha do caderno: 22 linhas, como no papel. Do documento, so a parte publica.
create function public.assinatura_folha(p_folha bigint default 1)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'total',  (select count(*) from public.assinaturas where removida_em is null),
    'folhas', (select greatest(1, ceil(coalesce(max(numero), 0) / 22.0))::bigint from public.assinaturas),
    'itens',  coalesce((
      select jsonb_agg(jsonb_build_object(
        'numero', numero,
        'nome',   case when removida_em is null and nome_publico then nome end,
        'documento', case when removida_em is null and nome_publico then documento_parcial end,
        'cidade', case when removida_em is null and nome_publico then cidade end,
        'estado', case when removida_em is null and nome_publico then estado end,
        'pais',   case when removida_em is null and nome_publico then pais end,
        'situacao', case when removida_em is not null then 'removida'
                         when not nome_publico then 'reservada' else 'publica' end,
        'data',   criado_em) order by numero)
      from public.assinaturas
      where numero between (p_folha - 1) * 22 + 1 and p_folha * 22), '[]'::jsonb))
$$;

-- Pedido de exclusao (LGPD): apaga os dados e preserva o numero dos demais.
-- Uso no SQL Editor:  select public.assinatura_remover(123);
create function public.assinatura_remover(p_numero bigint) returns boolean
language plpgsql set search_path = '' as $$
begin
  update public.assinaturas
     set chave = null, documento_cifrado = null, documento_parcial = null, nome = null, cidade = null, estado = null, pais = null, removida_em = now()
   where numero = p_numero and removida_em is null;
  return found;
end $$;

revoke execute on function
  public.assinatura_criar(text, text, text, text, text, text, text, boolean),
  public.assinatura_folha(bigint),
  public.assinatura_remover(bigint)
from public, anon, authenticated;
grant execute on function
  public.assinatura_criar(text, text, text, text, text, text, text, boolean),
  public.assinatura_folha(bigint)
to service_role;

commit;
