// Fala com o Postgres do Supabase pela API dele, sempre com a chave secreta do servidor.
export async function rpc(funcao, args) {
  const chave = process.env.SUPABASE_SECRET_KEY;
  const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/rpc/${funcao}`, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      apikey: chave, 'Content-Type': 'application/json',
      // Chaves antigas (JWT) tambem precisam ir no Authorization
      ...(chave?.startsWith('eyJ') && { Authorization: `Bearer ${chave}` }),
    },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${funcao}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
