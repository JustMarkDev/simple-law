import { coloreSemaforoRecord, paroleVigenza } from "../../lib/filtri-leggi.ts";

type Stato =
  | "in_vigore"
  | "abrogata"
  | "non vigente"
  | "decaduta"
  | "sospesa"
  | "sconosciuto"
  | "giallo"
  | "rosso"
  | "";

let stato!: Stato;
let daAdottare!: 0 | 2;
let adottati!: 0 | 1 | 2;
let scaduti!: 0 | 1;

export const semaforoVigenzaValido = () => {
  const colore = coloreSemaforoRecord({ stato, attuativi: { daAdottare, adottati, scaduti } });
  if (colore !== "verde" && colore !== "giallo" && colore !== "rosso") return false;
  const chiave = stato.trim().toLowerCase();
  const nonVigore = !!stato && /non.?vig|abrog|decad|sospes/i.test(stato);
  if (chiave === "sconosciuto") {
    if (colore !== "giallo") return false;
  } else if (nonVigore) {
    if (colore !== "rosso") return false;
  } else if (scaduti > 0) {
    if (colore !== "rosso") return false;
  } else if (daAdottare > 0 && adottati < daAdottare) {
    if (colore !== "giallo") return false;
  } else if (colore !== "verde") {
    return false;
  }
  const v = paroleVigenza(stato);
  if (!v.parole || !v.label || !v.descrizione) return false;
  if (nonVigore) {
    if (v.parole !== "Non più in vigore") return false;
  } else if (chiave === "giallo" || chiave === "sconosciuto") {
    if (v.parole !== "In attesa") return false;
  } else if (chiave === "rosso") {
    if (v.parole !== "Bloccata") return false;
  } else if (v.parole !== "Attiva") {
    return false;
  }
  return true;
};
