import fc from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import { eliToNir, formatNIR, nirToEli, normalizeEli, parseELI, parseNIR } from "@/lib/nir";

const anno = fc.integer({ min: 1900, max: 2100 }).map((value) => String(value));
const mese = fc.integer({ min: 1, max: 12 }).map((value) => String(value).padStart(2, "0"));
const giorno = fc.integer({ min: 1, max: 28 }).map((value) => String(value).padStart(2, "0"));

const dataValida = fc
  .date({
    min: new Date("1900-01-01T00:00:00.000Z"),
    max: new Date("2100-12-31T00:00:00.000Z"),
    noInvalidDate: true,
  })
  .map((value) => value.toISOString().slice(0, 10));

const segmento = fc.stringMatching(/^[a-z0-9][a-z0-9._-]{0,18}$/);
const numero = fc.stringMatching(/^[0-9A-Za-z][0-9A-Za-z._-]{0,12}$/);
const codice = fc.stringMatching(/^[0-9A-Za-z]{1,12}$/);
const versione = fc.option(fc.stringMatching(/^[0-9A-Za-z][0-9A-Za-z._-]{0,11}$/), { nil: null });

const dataImpossibile = fc.oneof(
  fc.tuple(anno, giorno).map(([a, g]) => `${a}-13-${g}`),
  fc.tuple(anno, mese).map(([a, m]) => `${a}-${m}-32`),
  anno.map((a) => `${a}-02-30`),
);

describe("NIR ed ELI: proprieta'", () => {
  it("formatNIR e parseNIR fanno round-trip su date reali", () => {
    fc.assert(
      fc.property(segmento, segmento, dataValida, numero, (autorita, tipo, data, n) => {
        const urn = formatNIR({ autorita, tipo, data, numero: n });
        expect(urn).not.toBe("");

        const parsed = parseNIR(urn);
        expect(parsed).not.toBeNull();
        expect(parsed).toMatchObject({ autorita, tipo, data, numero: n, raw: urn });
        expect(parsed?.data).toBe(data);
      }),
      { numRuns: 150 },
    );
  });

  it("rifiuta date impossibili anche con gli altri campi validi", () => {
    fc.assert(
      fc.property(segmento, segmento, dataImpossibile, numero, (autorita, tipo, data, n) => {
        expect(formatNIR({ autorita, tipo, data, numero: n })).toBe("");
        expect(parseNIR(`urn:nir:${autorita}:${tipo}:${data};${n}`)).toBeNull();
      }),
      { numRuns: 100 },
    );
  });

  it("parseNIR riformatta ogni URN valido senza cambiarlo", () => {
    fc.assert(
      fc.property(fc.string(), (raw) => {
        const parsed = parseNIR(raw);
        if (parsed) expect(formatNIR(parsed)).toBe(parsed.raw);
      }),
      { numRuns: 200 },
    );
  });

  it("normalizeEli e' idempotente, anche con origin, query, hash e input sporchi", () => {
    fc.assert(
      fc.property(fc.string(), (raw) => {
        const once = normalizeEli(raw);
        expect(normalizeEli(once)).toBe(once);
      }),
      { numRuns: 200 },
    );
  });

  it("ELI valido -> NIR -> ELI conserva data, codice e versione", () => {
    fc.assert(
      fc.property(dataValida, codice, versione, segmento, numero, (data, c, v, tipo, n) => {
        const [a, m, g] = data.split("-");
        const canonical = `/eli/id/${a}/${m}/${g}/${c}${v ? `/${v}` : ""}`;
        const eli = `https://www.normattiva.it${canonical}?origin=urn&v=1#articolo-1`;

        expect(normalizeEli(eli)).toBe(canonical);
        expect(parseELI(eli)).toMatchObject({
          anno: a,
          mese: m,
          giorno: g,
          codice: c,
          versione: v,
          raw: canonical,
        });

        const nir = eliToNir(eli, { tipo, numero: n });
        expect(nir).not.toBeNull();
        expect(parseNIR(nir!)).toMatchObject({ tipo, data, numero: n });
        expect(nirToEli(nir!, { codice: c, versione: v ?? undefined })).toBe(canonical);
      }),
      { numRuns: 150 },
    );
  });
});
