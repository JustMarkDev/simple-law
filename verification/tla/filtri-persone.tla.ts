import { personeDelRecord, personaRilevanteRecord } from "../../lib/filtri-leggi.ts";

type Numero = "133" | "124" | "9999";
type Titolo = "patente" | "contratti di lavoro" | "scuola" | "";
type Sintesi = "impresa" | "";

let numero!: Numero;
let titolo!: Titolo;
let sintesi!: Sintesi;

export const personeCoerenti = () => {
  const record = { numero, titolo, sintesi };
  const elenco = personeDelRecord(record);
  if (elenco.length < 1 || elenco.length > 4) return false;
  for (let i = 0; i < elenco.length; i += 1) {
    const p = elenco[i] ?? "";
    if (p !== "guida" && p !== "lavoro" && p !== "impresa" && p !== "studio") return false;
    if (elenco.indexOf(p) !== i) return false;
  }
  if (numero === "133") {
    if (
      elenco.length !== 3 ||
      !elenco.includes("impresa") ||
      !elenco.includes("lavoro") ||
      !elenco.includes("guida")
    ) {
      return false;
    }
  }
  if (numero === "124") {
    if (elenco.length !== 2 || !elenco.includes("impresa") || !elenco.includes("lavoro")) {
      return false;
    }
  }
  if (numero === "9999" && titolo === "" && sintesi === "") {
    if (elenco.length !== 2 || !elenco.includes("lavoro") || !elenco.includes("impresa")) {
      return false;
    }
  }
  if (numero === "9999" && titolo === "patente" && !elenco.includes("guida")) return false;
  if (numero === "9999" && titolo === "contratti di lavoro" && !elenco.includes("lavoro")) {
    return false;
  }
  if (numero === "9999" && titolo === "scuola" && !elenco.includes("studio")) return false;
  if (numero === "9999" && sintesi === "impresa" && !elenco.includes("impresa")) return false;
  if (!personaRilevanteRecord(record, "tutti")) return false;
  if (!personaRilevanteRecord(record, "")) return false;
  for (const persona of ["guida", "lavoro", "impresa", "studio", "altro"]) {
    if (personaRilevanteRecord(record, persona) !== elenco.includes(persona)) return false;
  }
  return true;
};
