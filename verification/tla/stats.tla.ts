import {
  airDistribuzione,
  attuativiTotali,
  gulpeaseMedio,
  qualitaDi,
  qualitaMedia,
} from "../../lib/stats.ts";
import type { StatLaw } from "../../lib/stats.ts";

const LEGGI: StatLaw[] = [
  {
    tipo: "decreto.legge",
    dataEmanazione: "2026-07-27",
    titolo: "DL energia",
    sintesi: "Misure per l'energia.",
    gulpease: 50,
    air: "semplificata",
    attuativi: { daAdottare: 2, adottati: 0, scaduti: 0 },
    qualita: 62,
  },
  {
    tipo: "legge",
    dataEmanazione: "2026-02-10",
    titolo: "Legge sicurezza",
    sintesi: "Misure per la sicurezza informatica.",
    gulpease: 40,
    air: "assente",
    attuativi: { daAdottare: 1, adottati: 1, scaduti: 0 },
  },
];
const VUOTO: StatLaw[] = [];

let scelta!: "a" | "b";

export const aggregatiCoerenti = () => {
  const leggi = scelta === "a" ? LEGGI : VUOTO;
  const air = airDistribuzione(leggi);
  let sommaAir = 0;
  for (const k of ["presente", "esente", "semplificata", "assente", "nonNoto"]) {
    const v = air[k] ?? -1;
    if (v < 0) return false;
    sommaAir += v;
  }
  if (sommaAir !== leggi.length) return false;
  if (scelta === "a") {
    if (air.semplificata !== 1 || air.assente !== 1 || air.nonNoto !== 0) return false;
    if (air.presente !== 0 || air.esente !== 0) return false;
  }
  const att = attuativiTotali(leggi);
  if (att.totale !== att.daAdottare + att.adottati + att.scaduti) return false;
  if (scelta === "a") {
    if (att.daAdottare !== 3 || att.adottati !== 1 || att.scaduti !== 0 || att.totale !== 4) {
      return false;
    }
  } else if (att.totale !== 0) {
    return false;
  }
  const g = gulpeaseMedio(leggi);
  if (scelta === "a") {
    if (g !== 45) return false;
  } else if (g !== null) {
    return false;
  }
  if (qualitaDi(LEGGI[0] ?? {}) !== 62) return false;
  const qm = qualitaMedia(leggi);
  if (scelta === "a") {
    if (qm === null || qm < 0 || qm > 100) return false;
  } else if (qm !== null) {
    return false;
  }
  return true;
};
