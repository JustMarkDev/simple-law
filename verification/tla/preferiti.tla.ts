import { parsePreferiti } from "../../lib/validation.ts";

type Preferito = "/eli/a" | " /eli/a " | "/eli/a?x=1" | "a..b" | "a\\b" | "";

let voci!: Preferito[];

export const preferitiBenFormati = () => {
  const preferiti = parsePreferiti(voci);
  if (preferiti.length > 200) return false;
  for (let i = 0; i < preferiti.length; i += 1) {
    const p = preferiti[i] ?? "";
    if (!p || p.length > 500 || p !== p.trim()) return false;
    if (p.includes("..") || /[?#%\\]/.test(p)) return false;
    if (preferiti.indexOf(p) !== i) return false;
    let trovato = false;
    for (const voce of voci) {
      if (voce.trim().slice(0, 500) === p) trovato = true;
    }
    if (!trovato) return false;
  }
  const ancora = parsePreferiti(preferiti);
  if (ancora.length !== preferiti.length) return false;
  for (let i = 0; i < preferiti.length; i += 1) {
    if (ancora[i] !== preferiti[i]) return false;
  }
  return true;
};
