/**
 * Test UI-logic elezioni + box recepimenti (offline, zero rete, zero DB).
 *
 * Verifica la logica di presentazione posseduta dallo scrittore pagine:
 * - registro generico a 3 consultazioni (hub, [id], [comune], sitemap);
 * - decisione del box "Recepimento in Italia" (solo direttive, solo dati reali);
 * - conformità dei file pagina (niente hardcoded europee-2024, 404 su id ignoto,
 *   fallback "Nessun recepimento rilevato nei dati", italiano/a11y).
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { REGISTRY_ELEZIONI } from "@/lib/elezioni-dati";
import { slugComune } from "@/app/elezioni/[id]/[comune]/page";
import { GET as elezioniGET } from "@/app/api/elezioni/route";

describe("elezioni-ui: registro generico a 3 consultazioni", () => {
  it("il registry espone i 3 id e nessun altro", () => {
    expect(REGISTRY_ELEZIONI.map((v) => v.id).sort()).toEqual([
      "europee-2024",
      "politiche-2022-camera",
      "politiche-2022-senato",
    ]);
  });

  it("GET /api/elezioni: id ignoto -> 404, id valido -> dati", async () => {
    const ignoto = await elezioniGET(
      new Request("https://example.test/api/elezioni?id=europee-2025"),
    );
    expect(ignoto.status).toBe(404);

    const valido = await elezioniGET(
      new Request("https://example.test/api/elezioni?id=europee-2024"),
    );
    expect(valido.status).toBe(200);
    const body = (await valido.json()) as { dati: { id: string }[] };
    expect(body.dati.map((v) => v.id)).toEqual(["europee-2024"]);

    const tutte = await elezioniGET(new Request("https://example.test/api/elezioni"));
    expect(tutte.status).toBe(200);
    const tutteBody = (await tutte.json()) as { dati: { id: string }[] };
    expect(tutteBody.dati.length).toBeGreaterThanOrEqual(1);
  });
});

describe("elezioni-ui: slug comunali stabili", () => {
  it("slug senza diacritici con provincia per omonimie", () => {
    expect(slugComune("Acqui Terme", "Alessandria")).toBe("acqui-terme-alessandria");
    expect(slugComune("Aosta")).toBe("aosta");
    expect(slugComune("")).toBe("comune");
    expect(() => slugComune("")).not.toThrow();
  });
});

// ---------------------------------------------------------------------------
// Test di conformità sui file posseduti (lettura testo, zero import pagine).
// ---------------------------------------------------------------------------

const ROOT = resolve(__dirname, "..");
const IDS_REGISTRO = REGISTRY_ELEZIONI.map((v) => v.id);

function leggi(rel: string): string {
  return readFileSync(resolve(ROOT, rel), "utf8");
}

describe("elezioni-ui: conformità file posseduti", () => {
  it("hub elenca le 3 consultazioni con link a [id]", () => {
    const hub = leggi("app/elezioni/page.tsx");
    for (const id of IDS_REGISTRO) {
      expect(hub).toContain(id);
    }
    expect(hub).toContain("/elezioni/${voce.id}");
    expect(hub).toContain("Dati in preparazione");
    expect(hub).not.toContain("49530700");
  });

  it("[id] generico: 3 static params, notFound su ignoto, sezioni collegi", () => {
    const dettaglio = leggi("app/elezioni/[id]/page.tsx");
    expect(dettaglio).toContain("politiche-2022-camera");
    expect(dettaglio).toContain("politiche-2022-senato");
    expect(dettaglio).toContain("generateStaticParams");
    expect(dettaglio).toContain("notFound()");
    expect(dettaglio).toContain("circoscrizioni");
    expect(dettaglio).toContain("collegiU");
    expect(dettaglio).not.toContain("id !== 'europee-2024'");
  });

  it("[comune] generico per N consultazioni con 404 e disambiguazione", () => {
    const comune = leggi("app/elezioni/[id]/[comune]/page.tsx");
    expect(comune).toContain("politiche-2022-camera");
    expect(comune).toContain("notFound()");
    expect(comune).toContain("Affluenza nel comune");
    expect(comune).not.toContain("COGNOME");
  });

  it("[celex] box recepimenti solo direttive, fallback onesto, link EUR-Lex invariato", () => {
    const celex = leggi("app/eurlex/[celex]/page.tsx");
    expect(celex).toContain("Recepimento in Italia");
    expect(celex).toContain("Nessun recepimento rilevato nei dati");
    expect(celex).toContain("eDirettiva");
    expect(celex).toContain("Testo su EUR-Lex");
    expect(celex).toContain("eurlex-recepimenti.json");
    expect(celex).toContain("direttive");
  });

  it("sitemap con le nuove voci elezioni statiche", () => {
    const sitemap = leggi("app/sitemap.ts");
    for (const id of IDS_REGISTRO) {
      expect(sitemap).toContain(`/elezioni/${id}`);
    }
  });

  it("italiano e a11y: skip-link, aria e main presenti nelle pagine", () => {
    const hub = leggi("app/elezioni/page.tsx");
    const dettaglio = leggi("app/elezioni/[id]/page.tsx");
    expect(dettaglio).toContain('aria-label="Percorso"');
    expect(dettaglio).toContain('role="search"');
    expect(hub).toContain('id="contenuto"');
  });
});
