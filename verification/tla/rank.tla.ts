import { rankAndFilter } from "../../lib/search-rank.ts";
import type { ElementoRankabile } from "../../lib/search-rank.ts";

const ATTI: ElementoRankabile[] = [
  {
    titolo: "Misure urgenti per i carburanti e il sostegno alle famiglie",
    sintesi: "Interventi economici generali per il potere di acquisto",
    numero: "133",
    tipo: "decreto.legge",
  },
  {
    titolo: "Disposizioni generali in materia di bilancio dello Stato",
    sintesi: "Riforma dei carburanti agricoli e accise sul gasolio",
    numero: "45",
    tipo: "legge",
  },
  {
    titolo: "Norme per la tutela della laguna di Venezia",
    sintesi: "Salvaguardia ambientale e paesaggistica",
    numero: "78",
    tipo: "legge",
  },
];

let query!: "" | "x" | "carburanti" | "citta" | "zzzqqq";

export const ordinamentoStabile = () => {
  const risultati = rankAndFilter(ATTI, query);
  if (risultati.length > ATTI.length) return false;
  for (let i = 0; i < risultati.length; i += 1) {
    const titolo = risultati[i]?.titolo;
    let presente = false;
    for (const atto of ATTI) {
      if (atto.titolo === titolo) presente = true;
    }
    if (!presente) return false;
    for (let j = 0; j < i; j += 1) {
      if (risultati[j]?.titolo === titolo) return false;
    }
  }
  if (query === "" || query === "x") {
    if (risultati.length !== ATTI.length) return false;
    for (let i = 0; i < ATTI.length; i += 1) {
      if (risultati[i]?.titolo !== ATTI[i]?.titolo) return false;
    }
  }
  if (query === "citta" || query === "zzzqqq") {
    if (risultati.length !== 0) return false;
  }
  if (query === "carburanti") {
    if (risultati.length !== 2) return false;
    if (risultati[0]?.titolo !== ATTI[0]?.titolo) return false;
    if (risultati[1]?.titolo !== ATTI[1]?.titolo) return false;
  }
  return true;
};
