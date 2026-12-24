/* Auto Dash · server della sincronizzazione (Cloudflare Workers + D1)
   Conserva solo dati già cifrati sul telefono. La password non arriva mai qui: arriva una chiave d'accesso ricavata da essa
   (PBKDF2 600000 giri, fatto sul telefono) e se ne salva soltanto l'impronta. Per creare un account serve il codice INVITO. */
const MAX_BOX = 1_000_000, MAX_PUSH = 20, MAX_BODY = 2_500_000, MAX_TOT = 25_000_000, MAX_ITEMS = 8000, SESS = 180 * 864e5, WIN = 15 * 60e3, TRIES = 10;
class Err extends Error { constructor(status, msg) { super(msg); this.status = status } }
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha = async s => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const H64 = /^[0-9a-f]{64}$/, KEY = /^[0-9a-f]{32}$/, BOX = /^[A-Za-z0-9+/=]{16,24}\.[A-Za-z0-9+/=]+$/;
const need = (ok, msg = "Richiesta non valida") => { if (!ok) throw new Err(400, msg) };
const wrap = w => w && Number.isInteger(w.it) && w.it >= 150000 && w.it <= 5e6 && /^[A-Za-z0-9+/=]{20,40}$/.test(w.salt) && w.box && /^[A-Za-z0-9+/=]{12,24}$/.test(w.box.iv) && /^[A-Za-z0-9+/=]{40,120}$/.test(w.box.ct) ? { it: w.it, salt: w.salt, box: { iv: w.box.iv, ct: w.box.ct } } : null;
const record = r => { const pw = wrap(r && r.pw), rec = wrap(r && r.rec); need(pw && rec); return JSON.stringify({ pw, rec }) };

async function body(req) {
  if (+(req.headers.get("content-length") || 0) > MAX_BODY) throw new Err(413, "Troppi dati in una volta");
  const t = await req.text(); if (t.length > MAX_BODY) throw new Err(413, "Troppi dati in una volta");
  let o; try { o = JSON.parse(t) } catch { throw new Err(400, "Richiesta non valida") }
  need(o && typeof o === "object"); return o;
}
/* tentativi sbagliati: al massimo 10 in 15 minuti per account e per indirizzo di rete (salvato solo come impronta del giorno) */
async function guard(env, req, name) {
  const ip = await sha((req.headers.get("cf-connecting-ip") || "-") + "|" + new Date().toISOString().slice(0, 10)), ks = ["i|" + ip, "a|" + name], now = Date.now();
  const { results } = await env.DB.prepare("SELECT k,n FROM fails WHERE k IN (?,?) AND t>?").bind(...ks, now - WIN).all();
  if (results.some(r => r.n >= TRIES)) throw new Err(429, "Troppi tentativi: riprova tra 15 minuti");
  return () => env.DB.batch([env.DB.prepare("DELETE FROM fails WHERE t<?").bind(now - WIN), ...ks.map(k => env.DB.prepare("INSERT INTO fails(k,n,t) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=n+1").bind(k, now))]);
}
async function session(env, acct) {
  const tok = rnd(32), now = Date.now();
  await env.DB.batch([env.DB.prepare("DELETE FROM sessions WHERE exp<?").bind(now), env.DB.prepare("INSERT INTO sessions(h,acct,exp) VALUES(?,?,?)").bind(await sha(tok), acct, now + SESS)]);
  return tok;
}
async function who(env, req) {
  const m = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get("authorization") || ""); if (!m) throw new Err(401, "Accesso scaduto");
  const h = await sha(m[1]), s = await env.DB.prepare("SELECT s.acct,a.seq FROM sessions s JOIN accounts a ON a.id=s.acct WHERE s.h=? AND s.exp>?").bind(h, Date.now()).first();
  if (!s) throw new Err(401, "Accesso scaduto"); return { id: s.acct, seq: s.seq, h };
}

const api = {
  async "GET /api/ping"() { return { ok: true, v: 1 } },
  async "POST /api/account"(req, env) {
    const b = await body(req); need(H64.test(b.name) && H64.test(b.auth) && H64.test(b.authRec)); const rec = record(b.rec), fail = await guard(env, req, b.name);
    if (!env.INVITO) throw new Err(403, "Le nuove attivazioni sono chiuse");
    if (await sha(String(b.invite || "").trim()) !== await sha(env.INVITO.trim())) { await fail(); throw new Err(403, "Codice di invito errato") }
    const id = rnd(12);
    const r = await env.DB.prepare("INSERT INTO accounts(id,name,a_pw,a_rec,rec,created) VALUES(?,?,?,?,?,?) ON CONFLICT(name) DO NOTHING").bind(id, b.name, await sha(b.auth), await sha(b.authRec), rec, Date.now()).run();
    if (!r.meta.changes) throw new Err(409, "Questo nome è già usato per la sincronizzazione: scegline un altro");
    return { token: await session(env, id) };
  },
  async "POST /api/login"(req, env) {
    const b = await body(req); need(H64.test(b.name) && H64.test(b.auth)); const fail = await guard(env, req, b.name);
    const a = await env.DB.prepare("SELECT id,a_pw,a_rec,rec FROM accounts WHERE name=?").bind(b.name).first();
    if (!a || await sha(b.auth) !== (b.kind === "rec" ? a.a_rec : a.a_pw)) { await fail(); throw new Err(403, b.kind === "rec" ? "Nome o chiave di recupero errati" : "Nome o password errati") }
    return { token: await session(env, a.id), rec: JSON.parse(a.rec) };
  },
  async "PUT /api/account"(req, env) {
    const me = await who(env, req), b = await body(req); need((b.auth == null || H64.test(b.auth)) && (b.authRec == null || H64.test(b.authRec))); const rec = record(b.rec);
    const q = [env.DB.prepare("UPDATE accounts SET a_pw=COALESCE(?,a_pw),a_rec=COALESCE(?,a_rec),rec=? WHERE id=?").bind(b.auth ? await sha(b.auth) : null, b.authRec ? await sha(b.authRec) : null, rec, me.id)];
    if (b.auth) q.push(env.DB.prepare("DELETE FROM sessions WHERE acct=? AND h<>?").bind(me.id, me.h)); // password cambiata: gli altri dispositivi rientrano con quella nuova
    await env.DB.batch(q); return { ok: true };
  },
  async "DELETE /api/account"(req, env) {
    const me = await who(env, req); await env.DB.batch(["items WHERE acct", "sessions WHERE acct", "accounts WHERE id"].map(t => env.DB.prepare("DELETE FROM " + t + "=?").bind(me.id))); return { ok: true };
  },
  async "POST /api/logout"(req, env) { const me = await who(env, req); await env.DB.prepare("DELETE FROM sessions WHERE h=?").bind(me.h).run(); return { ok: true } },
  /* tutto ciò che è cambiato dopo "since" */
  async "POST /api/pull"(req, env) {
    const me = await who(env, req), b = await body(req), since = b.since; need(Number.isInteger(since) && since >= 0);
    const { results } = await env.DB.prepare("SELECT k,seq,del,box FROM items WHERE acct=? AND seq>? ORDER BY seq LIMIT 20").bind(me.id, since).all();
    let n = 0, i = 0; while (i < results.length && (i === 0 || n + results[i].box.length < 1_500_000)) n += results[i++].box.length;
    return { items: results.slice(0, i), more: i < results.length || results.length === 20, seq: me.seq };
  },
  /* base = numero della versione su cui si basa la modifica: se nel frattempo è cambiata, la voce torna in "conflict" */
  async "POST /api/push"(req, env) {
    const me = await who(env, req), b = await body(req), l = b.items; need(Array.isArray(l) && l.length > 0 && l.length <= MAX_PUSH && new Set(l.map(x => x && x.k)).size === l.length);
    for (const x of l) need(KEY.test(x.k) && (x.del ? !x.box : typeof x.box === "string" && x.box.length <= MAX_BOX && BOX.test(x.box)) && (x.base == null || Number.isInteger(x.base)), "Voce non valida o troppo grande");
    const tot = await env.DB.prepare("SELECT COALESCE(SUM(LENGTH(box)),0) n,COUNT(*) c FROM items WHERE acct=?").bind(me.id).first();
    if (l.some(x => !x.del) && (tot.n + l.reduce((s, x) => s + (x.box || "").length, 0) > MAX_TOT || tot.c + l.length > MAX_ITEMS)) throw new Err(413, "Spazio sul server esaurito");
    const r = await env.DB.batch([env.DB.prepare("UPDATE accounts SET seq=seq+? WHERE id=? RETURNING seq").bind(l.length, me.id),
      ...l.map((x, i) => env.DB.prepare("INSERT INTO items(acct,k,seq,del,box) SELECT id,?2,seq-?3,?4,?5 FROM accounts WHERE id=?1 ON CONFLICT(acct,k) DO UPDATE SET seq=excluded.seq,del=excluded.del,box=excluded.box WHERE ?6 IS NULL OR items.seq=?6").bind(me.id, x.k, l.length - 1 - i, x.del ? 1 : 0, x.box || "", x.base ?? null))]);
    const seq = r[0].results[0].seq;
    return { from: seq - l.length, seq, seqs: l.map((_, i) => seq - l.length + 1 + i), conflict: l.filter((_, i) => !r[i + 1].meta.changes).map(x => x.k) };
  }
};
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (!u.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    try { const f = Object.prototype.hasOwnProperty.call(api, req.method + " " + u.pathname) && api[req.method + " " + u.pathname]; if (!f) throw new Err(404, "Non trovato"); return json(await f(req, env)) }
    catch (e) { if (e instanceof Err) return json({ error: e.message }, e.status); console.error(e && e.message); return json({ error: "Errore del server" }, 500) }
  }
};
