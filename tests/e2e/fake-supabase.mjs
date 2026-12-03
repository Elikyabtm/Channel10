/**
 * Faux Supabase Auth pour les tests navigateur (aucun accès réseau externe).
 * Implémente le strict nécessaire, au format de l'API réelle :
 *   POST /auth/v1/signup                    création (confirmation e-mail exigée, comme par défaut)
 *   POST /auth/v1/token?grant_type=password connexion
 *   GET  /auth/v1/user                      vérification du jeton (utilisée par le serveur de jeu)
 *   POST /auth/v1/logout
 * Lancement : node tests/e2e/fake-supabase.mjs  (port 54329)
 * Puis le serveur avec SUPABASE_URL=http://localhost:54329 SUPABASE_ANON_KEY=cle-publique-test
 * et le client avec NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY identiques.
 */
import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.FAKE_SUPABASE_PORT || 54329);
const KEY = 'cle-publique-test';
const users = new Map(); // email -> { id, email, password, pseudo, confirmed }
const tokens = new Map(); // token -> email
// compte pré-confirmé, utilisé par le test navigateur
users.set('test@channel10.dev', { id: crypto.randomUUID(), email: 'test@channel10.dev', password: 'motdepasse123', pseudo: 'Testeur', confirmed: true });

const userJson = (u) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: u.confirmed ? new Date().toISOString() : null,
  user_metadata: { pseudo: u.pseudo }, app_metadata: { provider: 'email' }, created_at: new Date().toISOString() });

http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  const send = (s, b) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(b)); };
  if (req.headers.apikey !== KEY) return send(401, { message: 'Invalid API key' });
  let raw = ''; for await (const c of req) raw += c;
  const body = raw ? JSON.parse(raw) : {};
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/auth/v1/signup' && req.method === 'POST') {
    if (users.has(body.email)) return send(422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' });
    const u = { id: crypto.randomUUID(), email: body.email, password: body.password, pseudo: body.data?.pseudo ?? '', confirmed: false };
    users.set(u.email, u);
    return send(200, userJson(u));
  }
  if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
    const u = users.get(body.email);
    if (!u || u.password !== body.password) return send(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
    if (!u.confirmed) return send(400, { code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' });
    const t = 'tok-' + crypto.randomBytes(24).toString('hex');
    tokens.set(t, u.email);
    return send(200, { access_token: t, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r-' + t, user: userJson(u) });
  }
  const auth = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (url.pathname === '/auth/v1/user' && req.method === 'GET') {
    const email = tokens.get(auth);
    return email ? send(200, userJson(users.get(email))) : send(401, { code: 401, msg: 'invalid JWT' });
  }
  if (url.pathname === '/auth/v1/logout') { tokens.delete(auth); res.writeHead(204); res.end(); return; }
  send(404, { msg: 'not found' });
}).listen(PORT, () => console.log(`[faux Supabase] :${PORT}`));
