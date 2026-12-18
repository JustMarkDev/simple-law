import { eliToNir, nirToEli, normalizeEli, parseELI, parseNIR } from "../../lib/nir.ts";

type Eli =
  | "/eli/id/2026/07/27/26G00155/sg"
  | "/eli/id/2026/07/27/26G00155/sg/"
  | "/eli/id/2026/02/30/26G00155"
  | "/eli/id/2026/13/40/26G00155"
  | "eli/id/2026/07/27/26G00155"
  | "$ /"
  | "$ / /"
  | "";
type Codice = "26G00155" | "a/b" | "a.b" | "";
type Versione = "sg" | "a/b" | "a.b" | "";

let eli!: Eli;
let codice!: Codice;
let versione!: Versione;

export const eliCoerente = () => {
  const normalizzato = normalizeEli(eli);
  if (normalizeEli(normalizzato) !== normalizzato) return false;
  const parsed = parseELI(eli);
  const nir = eliToNir(eli, { tipo: "legge", numero: "133" });
  if (parsed === null) {
    if (nir !== null) return false;
  } else {
    const parsedNir = nir === null ? null : parseNIR(nir);
    if (parsedNir === null) return false;
    if (parsedNir.data !== `${parsed.anno}-${parsed.mese}-${parsed.giorno}`) return false;
  }
  const eliOut = nirToEli("urn:nir:stato:legge:2026-07-27;133", { codice, versione });
  if (eliOut !== null) {
    if (normalizeEli(eliOut) !== eliOut) return false;
    const out = parseELI(eliOut);
    if (out === null) return false;
    if (out.codice !== codice) return false;
    if (versione === "") {
      if (out.versione !== null) return false;
    } else if (out.versione !== versione) {
      return false;
    }
  }
  return true;
};
