# Verifica formale (tla-ts)

I modelli in questa cartella importano le funzioni reali di `lib/` (percorsi relativi `.ts`) e le
verificano con `tla` 0.0.22 (patch locale `patches/tla@0.0.22.patch`).

Comando:

```shell
bun run formal
# tla "verification/tla/*.tla.ts" -noTE
```

Risultato attuale: 12 modelli, nessuna violazione, 1402 stati generati / 675 distinti, circa 24s.

## Come sono scritti i modelli

- Ogni `let` di stato senza inizializzatore viene enumerato da TLA-ts su tutti i valori del tipo
  letterale: gli stati iniziali sono tutte le combinazioni di input, finite e piccole.
- Gli invarianti sono funzioni esportate senza argomenti che ritornano `boolean` e chiamano
  direttamente le funzioni di produzione.
- `readability`, `quality` e `simplify` usano una funzione di verifica (azione) che aggiorna un
  flag booleano: `tla-ts` considera modifica di stato le regex globali usate da `String.match`, che
  quindi non possono essere chiamate dentro un invariante. L'invariante controlla il flag.
- I bounds sono i valori letterali indicati nei tipi; nessun tipo `string`/`number` generico.

## Modelli, invarianti e bounds

| File                     | Funzioni reali                                                                      | Invariante                                                      | Input e bounds                                        |                     Stati |
| ------------------------ | ----------------------------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------- | ------------------------: |
| `validation.tla.ts`      | `splitEvidenzia`                                                                    | `splitRoundtrip`                                                | 5 testi x 7 query                                     |                        35 |
| `preferiti.tla.ts`       | `parsePreferiti`                                                                    | `preferitiBenFormati`                                           | array fino a 3 voci su 6 letterali                    |                       259 |
| `nir.tla.ts`             | `formatNIR`, `parseNIR`                                                             | `nirRoundtrip`                                                  | 4 tipo x 4 data x 4 numero                            |                        64 |
| `eli.tla.ts`             | `normalizeEli`, `parseELI`, `eliToNir`, `nirToEli`                                  | `eliCoerente`                                                   | 8 ELI x 4 codice x 4 versione                         |                       128 |
| `readability.tla.ts`     | `calcGulpease`, `calcFleschVacca`, `conta*`, `livelloSemplice`, `paroleLeggibilita` | `metricheValide`                                                | 6 testi                                               |  5 distinti (31 generati) |
| `quality.tla.ts`         | `scoreQuality`                                                                      | `qualitaValida`                                                 | 2 testi x 8 attuativi x 4 AIR x 2 fiducia x 2 omnibus | 2 distinti (513 generati) |
| `filtri-semaforo.tla.ts` | `coloreSemaforoRecord`, `paroleVigenza`                                             | `semaforoVigenzaValido`                                         | 9 stati x 2 daAdottare x 3 adottati x 2 scaduti       |                       108 |
| `filtri-persone.tla.ts`  | `personeDelRecord`, `personaRilevanteRecord`                                        | `personeCoerenti`                                               | 3 numeri x 4 titoli x 2 sintesi                       |                        24 |
| `search-rank.tla.ts`     | `highlightMatches`, `normalizeIT`, `tokenizzaIT`                                    | `markSicuro`, `normalizzazioneIdempotente`, `tokenizzaLimitata` | 4 testi x 5 query x 2 testi lunghi (taglio a 2000)    |                        40 |
| `rank.tla.ts`            | `rankAndFilter`                                                                     | `ordinamentoStabile`                                            | 5 query su corpus fisso di 3 atti                     |                         5 |
| `simplify.tla.ts`        | `simplifyLaw`                                                                       | `schedaValida`                                                  | 2 titoli x 2 testi x 2 AIR x 8 attuativi              | 3 distinti (193 generati) |
| `stats.tla.ts`           | `airDistribuzione`, `attuativiTotali`, `gulpeaseMedio`, `qualitaDi`, `qualitaMedia` | `aggregatiCoerenti`                                             | corpus di 2 leggi oppure vuoto                        |                         2 |

## Difetti trovati e corretti

| Difetto                                                                                                                   | Correzione                                                             | Test di regressione            |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------ |
| `highlightMatches("A & B", "amp")` spezzava l'entita' HTML (`&<mark>amp</mark>;`) perche' cercava sul testo gia' escapato | match sul testo originale, escape dei soli segmenti                    | `tests/search-rank.test.ts`    |
| `normalizeIT` non era idempotente quando il taglio a 2000 caratteri cadeva su uno spazio                                  | `trim()` dopo lo `slice`                                               | `tests/search-rank.test.ts`    |
| `normalizeEli("$ /")` produceva `"/$ "` con spazio finale, non idempotente                                                | rimozione slash e `trimEnd` in ciclo fino a stabilita'                 | `tests/nir.test.ts`            |
| `parseELI`/`isValidELI` accettavano date impossibili (es. `2026/02/30`) e `eliToNir` poi falliva                          | `isIsoDate` pura (calendario/anno bisestile) e controllo in `parseELI` | `tests/nir.test.ts`            |
| `nirToEli` accettava `codice`/`versione` non validi producendo ELI malformati o riletti con altri campi                   | validazione con le classi di caratteri di `ELI_RE`                     | `tests/nir.test.ts`            |
| `aPronuncia` accettava date impossibili (es. `2001-02-31`) perche' `Date` normalizzava l'overflow                         | round-trip ISO in `isoValida`                                          | `tests/reali-consulta.test.ts` |

Nota: `isIsoDate` e' stata riscritta con aritmetica pura sul calendario (stesso comportamento) perche'
`tla-ts` non modella `new Date` con stringhe dipendenti dallo stato. `normalizeEli` con URL assoluto
(`new URL`) resta coperto da test/property test e non dal modello TLA.

## Esclusioni e limiti

- `lib/analisi.ts` non e' modellato: importa `ai-provider.ts`, che importa staticamente
  `node:fs`, `node:os`, `node:path` e `@opencode-ai/sdk`.
- `lib/consulta.ts` non e' modellato: `tla-ts` rifiuta il modulo (`Can't read node:path:commonjs`)
  per il riferimento lazy a `node:path`; `aPronuncia` usa inoltre `new URL`/`new Date`.
- In `lib/stats.ts`, `contaPerAnno`, `contaPerTipo` e `buildStats` usano `localeCompare` (tabella
  `Intl` non modellata da `tla-ts`); gli altri aggregati sono modellati.
- Un'esito positivo vale per i bounds finiti sopra, non e' una prova per input arbitrari.
