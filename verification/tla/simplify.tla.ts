import { simplifyLaw } from "../../lib/simplify.ts";

type Titolo = "Disposizioni urgenti in materia di carburanti" | "";
type Testo =
  | "Il decreto interviene sulle accise. Le disposizioni si applicano dal giorno successivo. Le amministrazioni adottano i decreti attuativi entro sessanta giorni."
  | "Testo della norma.";
type Air = "presente" | "assente";

let schedaOk = true;

export const verificaScheda = (
  titolo: Titolo,
  testo: Testo,
  air: Air,
  attuativi: { daAdottare: 0 | 2; adottati: 0 | 2; scaduti: 0 | 1 },
) => {
  const r = simplifyLaw({ titolo, testo, air, attuativi });
  let ok = true;
  if (r.in10Secondi.slice(0, 10) !== "In breve: ") ok = false;
  if (r.in10Secondi.length > 192) ok = false;
  for (const chiave of ["guida", "lavoro", "impresa", "studio"]) {
    const valore = r.perTe[chiave] ?? "";
    if (!valore || !valore.includes("In pratica:")) ok = false;
  }
  if (r.cosaFare.length < 3 || r.cosaFare.length > 5) ok = false;
  for (const azione of r.cosaFare) {
    if (!azione) ok = false;
  }
  const colore = r.statoLavora.colore;
  if (colore !== "verde" && colore !== "giallo" && colore !== "rosso") ok = false;
  if (!r.statoLavora.motivo) ok = false;
  if (attuativi.scaduti > 0) {
    if (colore !== "rosso") ok = false;
  } else if (attuativi.daAdottare > 0) {
    if (colore !== "giallo") ok = false;
  }
  if (r.proContro.pro.length === 0 || r.proContro.contro.length === 0) ok = false;
  for (const voce of r.proContro.pro) {
    if (!voce) ok = false;
  }
  for (const voce of r.proContro.contro) {
    if (!voce) ok = false;
  }
  if (Math.round(r.gulpease) !== r.gulpease || r.gulpease < 0 || r.gulpease > 100) ok = false;
  schedaOk = ok;
};

export const schedaValida = () => schedaOk;
