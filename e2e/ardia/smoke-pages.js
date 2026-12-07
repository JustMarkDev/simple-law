const BASE = "__BASE_URL__";

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function assertText(actual, expected, label) {
  const text = String(actual ?? "");
  check(
    text.toLowerCase().includes(expected.toLowerCase()),
    `${label}: atteso "${expected}", trovato "${text.slice(0, 300)}"`,
  );
}

const PAGES = [
  {
    path: "/",
    h1: "Le leggi italiane, spiegate e giudicate",
    title: "Le leggi spiegate e giudicate",
  },
  { path: "/leggi", h1: "Tutte le leggi", title: "Tutte le leggi" },
  { path: "/semplifica", h1: "Semplifica una legge", title: "Semplifica una legge" },
  { path: "/consulta", h1: "Corte Costituzionale", title: "Corte Costituzionale" },
  { path: "/elezioni", h1: "Elezioni", title: "Elezioni" },
  { path: "/parlamento", h1: "Parlamento - Legislatura 19", title: "Parlamento" },
  { path: "/ministri", h1: "Ministri e dicasteri", title: "Ministri" },
  {
    path: "/finanziamenti",
    h1: "Finanziamenti ai partiti politici",
    title: "Finanziamenti",
  },
  { path: "/statistiche", h1: "Le leggi in numeri", title: "Statistiche" },
  { path: "/metodologia", h1: "Metodologia", title: "Metodologia" },
  { path: "/fonti", h1: "Fonti ufficiali", title: "Fonti ufficiali" },
  { path: "/controllo", h1: "Controllo pubblico", title: "Controllo pubblico" },
  { path: "/salvati", h1: "Le leggi che hai salvato", title: "I tuoi salvati" },
];

const visited = [];

for (const expected of PAGES) {
  await page.goto(`${BASE}${expected.path}`);
  await page.wait({ load: "load" });

  const h1 = await page.text("h1");
  assertText(h1, expected.h1, `${expected.path} h1`);

  const title = await page.title();
  assertText(title, expected.title, `${expected.path} title`);

  visited.push(expected.path);
}

return { ok: true, base: BASE, visited };
