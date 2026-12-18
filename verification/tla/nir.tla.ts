import { formatNIR, parseNIR } from "../../lib/nir.ts";

type Tipo = "legge" | "decreto.legge" | "Legge!" | "";
type Data = "2026-07-27" | "2024-02-29" | "2026-02-30" | "";
type Numero = "133" | "0" | "a/b" | "";

let tipo!: Tipo;
let data!: Data;
let numero!: Numero;

export const nirRoundtrip = () => {
  const urn = formatNIR({ tipo, data, numero });
  if (urn === "") return true;
  const parsed = parseNIR(urn);
  return (
    parsed !== null &&
    parsed.tipo === tipo &&
    parsed.data === data &&
    parsed.numero === numero &&
    parsed.autorita === "stato" &&
    formatNIR(parsed) === urn
  );
};
