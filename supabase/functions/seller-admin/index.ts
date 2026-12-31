import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!;
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: isAdmin } = await caller.rpc('is_admin');
  if (isAdmin !== true) return reply({ error: 'Accès refusé' }, 403);
  const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { action, id, email, password, profile } = await req.json();
  if (typeof password !== 'string' || password.length < 10) return reply({ error: 'Mot de passe : 10 caractères minimum' }, 400);
  if (action === 'reset') {
    const { data: s } = await db.from('sellers').select('user_id').eq('user_id', id).single();
    if (!s) return reply({ error: 'Vendeur introuvable' }, 404);
    const { error } = await db.auth.admin.updateUserById(id, { password });
    return error ? reply({ error: error.message }, 400) : reply({ ok: true });
  }
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) return reply({ error: error.message }, 400);
  const insert = await db.from('sellers').insert({ user_id: data.user.id, email, full_name: profile.full_name, phone: profile.phone, address: profile.address, city: profile.city });
  if (insert.error) { await db.auth.admin.deleteUser(data.user.id); return reply({ error: insert.error.message }, 400); }
  return reply({ ok: true });
});
