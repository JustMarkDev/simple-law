import { splitEvidenzia } from "../../lib/validation.ts";

type Testo =
  | "Energia per tutti"
  | "Il decreto energia a Taranto"
  | "aaa aaa"
  | "<b>test</b>"
  | "Città";
type Query = "" | "energia" | "energia taranto" | "a" | "!!" | "aaa aa" | "zzz";

let testo!: Testo;
let query!: Query;

export const splitRoundtrip = () => {
  const parti = splitEvidenzia(testo, query);
  if (parti.length === 0) return false;
  let unito = "";
  for (let i = 0; i < parti.length; i += 1) {
    const parte = parti[i];
    if (parte === undefined) return false;
    if (parte.testo.length === 0) return false;
    if (i > 0 && parte.evidenzia === parti[i - 1]?.evidenzia) return false;
    unito += parte.testo;
  }
  if (unito !== testo) return false;
  if (query === "" || query === "a") {
    return parti.length === 1 && parti[0]?.evidenzia === false;
  }
  return true;
};
