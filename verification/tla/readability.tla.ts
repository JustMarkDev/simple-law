import {
  calcFleschVacca,
  calcGulpease,
  contaBisTer,
  contaFrasi,
  contaLettere,
  contaParole,
  contaRinvii,
  livelloSemplice,
  paroleLeggibilita,
} from "../../lib/readability.ts";

type Testo =
  | ""
  | "Ciao mondo."
  | "Uno. Due! Tre?"
  | "Questo e' un testo molto lungo e complicato."
  | "Ai sensi dell'articolo 5 e della legge n. 3, comma 2-bis."
  | "123";

let metricheOk = true;

export const verificaMetriche = (testo: Testo) => {
  const g = calcGulpease(testo);
  const f = calcFleschVacca(testo);
  const parole = contaParole(testo);
  const frasi = contaFrasi(testo);
  const lettere = contaLettere(testo);
  let ok = true;
  if (g.parole !== parole || g.frasi !== frasi || g.lettere !== lettere) ok = false;
  if (Math.round(g.indice) !== g.indice || g.indice < 0 || g.indice > 100) ok = false;
  if (Math.round(f) !== f || f < 0 || f > 100) ok = false;
  if (parole < 0 || frasi < 0 || lettere < 0) ok = false;
  if (parole === 0 && (g.indice !== 0 || f !== 0)) ok = false;
  if (lettere > testo.length) ok = false;
  const livello = livelloSemplice(g.indice);
  const atteso = g.indice >= 80 ? "facile" : g.indice >= 60 ? "medio" : "difficile";
  if (livello !== atteso) ok = false;
  const etichetta = paroleLeggibilita(g.indice);
  const attesaEtichetta =
    g.indice >= 80
      ? "Facile per quasi tutti"
      : g.indice >= 60
        ? "Facile con la licenza media"
        : g.indice >= 40
          ? "Serve almeno il diploma"
          : "Difficile anche con il diploma";
  if (etichetta !== attesaEtichetta) ok = false;
  if (contaRinvii(testo) < 0 || contaBisTer(testo) < 0) ok = false;
  metricheOk = ok;
};

export const metricheValide = () => metricheOk;
