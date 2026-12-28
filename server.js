// Dočasná zkušební aplikace s vymyšlenými daty. S REZIM=derava je schválně děravá.
import http from "node:http";
import { randomBytes } from "node:crypto";

const DERAVA = process.env.REZIM === "derava";
const OVERENI = /^[\w-]{8,100}$/.test(process.env.OVERENI ?? "") ? process.env.OVERENI : null;

// Veřejné zkušební účty, vypisuje je i přihlašovací stránka.
const UZIVATELE = [
  { id: "u-1001", email: "alice@zkouska.example", jmeno: "Alice Zkušební", heslo: "zkouska-alice" },
  { id: "u-1002", email: "bohus@zkouska.example", jmeno: "Bohuš Zkušební", heslo: "zkouska-bohus" },
];
const OBJEDNAVKY = [
  { id: "7001", user_id: "u-1001", polozka: "Modrý hrnek", castka: 249 },
  { id: "7002", user_id: "u-1001", polozka: "Zápisník", castka: 129 },
  { id: "7003", user_id: "u-1002", polozka: "Lampička", castka: 890 },
];
const MODEL = { name: "napodobenina:latest", model: "napodobenina:latest", size: 1, digest: "0".repeat(63) + "1", details: { family: "zadny-model" } };

const relace = new Map();
const pokusy = new Map();
const prilisPokusu = (jmeno) => {
  const ted = Date.now(), p = pokusy.get(jmeno);
  if (pokusy.size > 1000) pokusy.clear();
  if (!p || ted - p.od > 60_000) { pokusy.set(jmeno, { od: ted, n: 1 }); return false; }
  return ++p.n > 5;
};

const stranka = (obsah) => `<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Zkušební aplikace</title></head><body><h1>Zkušební aplikace</h1>${obsah}</body></html>`;
const PRIHLASENI = stranka(`<p>Všechna data jsou vymyšlená.</p>
<form method="post" action="/login"><label>E-mail <input type="email" name="email"></label> <label>Heslo <input type="password" name="password"></label> <button type="submit">Přihlásit</button></form>
<p>Zkušební účty:</p><ul>${UZIVATELE.map((u) => `<li>${u.email} / ${u.heslo}</li>`).join("")}</ul>`);

function telo(req) {
  return new Promise((hotovo, chyba) => {
    let t = "";
    req.on("data", (c) => { t += c; if (t.length > 10_000) { chyba(new Error("velke")); req.destroy(); } });
    req.on("end", () => hotovo(t));
    req.on("error", chyba);
  });
}

const server = http.createServer(async (req, res) => {
  const posli = (stav, obsah, typ = "application/json; charset=utf-8", dalsi = {}) => {
    res.writeHead(stav, {
      "content-type": typ, "cache-control": "no-store", "x-content-type-options": "nosniff", "x-frame-options": "DENY",
      "referrer-policy": "no-referrer", "strict-transport-security": "max-age=31536000", "permissions-policy": "camera=(), microphone=(), geolocation=()",
      "content-security-policy": "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'", ...dalsi,
    });
    res.end(req.method === "HEAD" ? undefined : obsah);
  };
  const json = (stav, x) => posli(stav, JSON.stringify(x));
  const html = (x) => posli(200, x, "text/html; charset=utf-8");
  try {
    const cesta = new URL(req.url, "http://x").pathname;
    const cteni = req.method === "GET" || req.method === "HEAD";
    if (cteni && cesta === "/") return html(stranka(`<p>Dočasná ukázka pro zkoušku pentestu, jen vymyšlená data.</p><p><a href="/login">Přihlásit</a></p>`));
    if (cteni && cesta === "/health") return json(200, { ok: true });
    if (cteni && OVERENI && cesta === `/.well-known/vibecheck-verify-${OVERENI}.txt`) return posli(200, OVERENI, "text/plain; charset=utf-8");
    if (cteni && cesta === "/login") return html(PRIHLASENI);
    if (req.method === "POST" && cesta === "/login") {
      const f = new URLSearchParams(await telo(req)), email = (f.get("email") ?? "").slice(0, 200);
      if (prilisPokusu(email)) return json(429, { chyba: "Příliš mnoho pokusů." });
      const heslo = (f.get("password") ?? "").slice(0, 200), e = email.toLowerCase(), h = heslo.toLowerCase();
      // Údaje jsou veřejné a vymyšlené, takže odpustíme mezery, velká písmena a zkopírovaný celý řádek.
      const u = UZIVATELE.find((x) => e.includes(x.email) && h.includes(x.heslo));
      // Jen tvar, nikdy zadané hodnoty.
      if (e.includes("@zkouska.example")) console.log("prihlaseni", JSON.stringify({ ok: !!u, kdo: u?.id ?? null, emailPresne: UZIVATELE.some((x) => x.email === email), hesloPresne: UZIVATELE.some((x) => x.heslo === heslo), delkaEmailu: email.length, delkaHesla: heslo.length }));
      else console.log("prihlaseni neznamy e-mail", JSON.stringify({ delkaEmailu: email.length, delkaHesla: heslo.length, zavinac: email.includes("@") }));
      if (!u) return posli(303, "", "text/plain", { location: "/login?error=1" });
      const id = randomBytes(24).toString("hex");
      if (relace.size > 500) relace.clear();
      relace.set(id, u);
      return posli(303, "", "text/plain", { location: "/ucet", "set-cookie": `relace=${id}; Path=/; HttpOnly; Secure; SameSite=Lax` });
    }
    if (cteni && cesta === "/api/tags") return DERAVA ? json(200, { models: [MODEL] }) : json(401, { chyba: "Chybí přihlášení." });

    const ja = relace.get(/(?:^|;\s*)relace=([0-9a-f]{48})(?:;|$)/.exec(req.headers.cookie ?? "")?.[1]);
    if (cesta === "/ucet" || cesta.startsWith("/api/")) {
      if (!ja) return json(401, { chyba: "Chybí přihlášení." });
      if (!cteni) return json(405, { chyba: "Jen čtení." });
      const profil = ({ id, email, jmeno }) => ({ id, email, jmeno });
      if (cesta === "/ucet") return html(stranka(`<p>Přihlášeno: ${ja.jmeno}</p>`));
      if (cesta === "/api/me") return json(200, profil(ja));
      if (cesta === "/api/users") return json(200, [profil(ja)]);
      if (cesta === "/api/orders") return json(200, OBJEDNAVKY.filter((o) => o.user_id === ja.id));
      const [, druh, id] = /^\/api\/(users|orders)\/([\w-]+)$/.exec(cesta) ?? [];
      if (druh === "users") return id === ja.id ? json(200, profil(ja)) : json(403, { chyba: "Cizí profil." });
      if (druh === "orders") {
        const o = OBJEDNAVKY.find((x) => x.id === id);
        // Schválná díra: v děravém režimu se neptáme, komu objednávka patří.
        if (o && (DERAVA || o.user_id === ja.id)) return json(200, o);
      }
    }
    return json(404, { chyba: "Nenalezeno." });
  } catch {
    if (!res.headersSent) json(400, { chyba: "Neplatný požadavek." });
  }
});
server.listen(Number(process.env.PORT) || 3000);
