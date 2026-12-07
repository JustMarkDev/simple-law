const BASE = "__BASE_URL__";

const TESTO = [
  "Art. 1. Al fine di garantire la sicurezza energetica del Paese, il Governo adotta misure urgenti",
  "per la decarbonizzazione degli impianti industriali e per la tutela dell'occupazione.",
  "Le risorse stanziate ammontano a 150 milioni di euro per il 2026 e a 75 milioni di euro per il 2027.",
].join(" ");

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function assertText(actual, expected, label) {
  const text = String(actual ?? "");
  check(
    text.toLowerCase().includes(expected.toLowerCase()),
    `${label}: atteso "${expected}", trovato "${text.slice(0, 400)}"`,
  );
}

async function jsonBody(label) {
  const text = await page.evaluate(
    () => document.body?.innerText ?? document.documentElement?.innerText ?? "",
  );
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(
      `${label}: risposta non JSON (${String(error)}): ${String(text).slice(0, 300)}`,
    );
  }
}

await page.goto(`${BASE}/semplifica`);
await page.wait({ load: "load" });
await page.wait({ text: "Semplifica una legge" });
await sleep(500);

await page.fill("#titolo", "Decreto-legge 133/2026, energia e ILVA");
await page.fill("#testo", TESTO);
await page.click('form button[type="submit"]');
await page.wait({ text: "In poche parole" });

const sintesi = await page.text('section[aria-label="In poche parole"]');
assertText(sintesi, "In poche parole", "sintesi");

const numeri = await page.text('section[aria-label="I numeri"]');
assertText(numeri, "150 milioni di euro", "numeri");

const giudizio = await page.text('section[aria-label="E una buona legge?"]');
assertText(giudizio, "E una buona legge?", "giudizio");
assertText(giudizio, "Giudizio nel merito non disponibile", "giudizio offline");

await page.goto(`${BASE}/api/health`);
const health = await jsonBody("/api/health");
check(health.ok === true, `/api/health: atteso ok=true, trovato ${JSON.stringify(health)}`);
check(
  health.db === "connected" || health.db === "seed",
  `/api/health: db inatteso ${JSON.stringify(health.db)}`,
);

await page.goto(`${BASE}/api/leggi?q=lavoro&per=5&sort=rilevanza`);
const leggi = await jsonBody("/api/leggi");
check(Array.isArray(leggi.items), "/api/leggi: items non e' un array");
check(leggi.items.length > 0, `/api/leggi?q=lavoro: nessun risultato (total ${leggi.total})`);
check(
  typeof leggi.total === "number" && leggi.total > 0,
  `/api/leggi?q=lavoro: total inatteso ${JSON.stringify(leggi.total)}`,
);
assertText(JSON.stringify(leggi.items), "lavoro", "/api/leggi?q=lavoro");

return {
  ok: true,
  analisi: "scheda visibile con cifre e giudizio offline",
  health,
  leggi: { total: leggi.total, per: leggi.per, first: leggi.items[0]?.titolo ?? null },
};
