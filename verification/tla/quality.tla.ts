import { scoreQuality } from "../../lib/quality.ts";

type Testo =
  | "Breve testo."
  | "Molti rinvii: art. 1, art. 2, legge n. 3, decreto legislativo n. 4, comma 5-bis, comma 6-ter.";
type Air = "presente" | "esente" | "semplificata" | "assente";

let qualitaOk = true;

export const verificaQualita = (
  testo: Testo,
  attuativi: { daAdottare: 0 | 2; adottati: 0 | 2; scaduti: 0 | 2 },
  air: Air,
  fiducia: boolean,
  omnibus: boolean,
) => {
  const r = scoreQuality({ testo, attuativi, air, fiducia, omnibus });
  let ok = true;
  for (const valore of [r.processo, r.tecnica, r.attuazione, r.totale]) {
    if (Math.round(valore) !== valore || valore < 0 || valore > 100) ok = false;
  }
  const giudizioAtteso =
    r.totale >= 85
      ? "ottimo"
      : r.totale >= 70
        ? "buono"
        : r.totale >= 55
          ? "sufficiente"
          : r.totale >= 40
            ? "insufficiente"
            : "scarso";
  if (r.giudizio !== giudizioAtteso) ok = false;
  let processoAtteso = 70;
  if (air === "presente") processoAtteso += 20;
  if (air === "semplificata") processoAtteso += 10;
  if (air === "esente") processoAtteso += 5;
  if (air === "assente") processoAtteso -= 25;
  if (fiducia) processoAtteso -= 25;
  if (omnibus) processoAtteso -= 15;
  if (processoAtteso < 0) processoAtteso = 0;
  if (processoAtteso > 100) processoAtteso = 100;
  if (r.processo !== processoAtteso) ok = false;
  if (testo === "Breve testo." && r.tecnica !== 85) ok = false;
  const totaleAtteso = Math.round(r.processo * 0.3 + r.tecnica * 0.35 + r.attuazione * 0.35);
  if (r.totale !== totaleAtteso) ok = false;
  if (attuativi.adottati === 0 && attuativi.daAdottare === 0 && attuativi.scaduti === 0) {
    if (r.attuazione !== 70) ok = false;
  }
  if (attuativi.adottati === 2 && attuativi.daAdottare === 0 && attuativi.scaduti === 0) {
    if (r.attuazione !== 100) ok = false;
  }
  if (attuativi.adottati === 0 && attuativi.daAdottare === 0 && attuativi.scaduti === 2) {
    if (r.attuazione !== 0) ok = false;
  }
  qualitaOk = ok;
};

export const qualitaValida = () => qualitaOk;
