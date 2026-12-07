/**
 * Test dei mapping reali della Camera (`lib/parlamento.ts`).
 *
 * Le fixture sono risposte REALI incollate da `dati.camera.it` (sonda
 * `/tmp/sonda-camera` + risposte live dell'endpoint del verdetto): nessun
 * test tocca la rete, tranne il percorso di fallback che usa un `fetch`
 * iniettato che fallisce.
 */

import { describe, expect, it } from "vite-plus/test";
import {
  adesioniDaRighe,
  caricaDeputati,
  deputatiDaRigheLista,
  dettaglioDaRdfJson,
  dettaglioDaRigheSPO,
  dettaglioDeputato,
  envelopeCameraDeputati,
  gruppoCorrentePerDeputato,
  mappaABatch,
  nomeIntero,
  pulisciEtichettaGruppo,
  righeDaSparql,
  slugDaUriDeputato,
  sparqlCamera,
  type FetchLike,
} from "@/lib/parlamento";
import {
  cercaMembri,
  contaPerGruppo,
  filtraPerGruppo,
  normalizza,
  pagina,
  trovaParlamentare,
  type Membro,
} from "@/lib/parlamento-dati";
import { GET as parlamentoGET } from "@/app/api/parlamento/route";

/* Risposta reale: SELECT DISTINCT ?d ?nome ?cognome ?scheda (prime 2 righe). */
const LISTA_REALE = {
  head: { vars: ["d", "nome", "cognome", "scheda"] },
  results: {
    bindings: [
      {
        d: { type: "uri", value: "http://dati.camera.it/ocd/deputato.rdf/d307394_19" },
        nome: { type: "literal", value: "DAVIDE" },
        cognome: { type: "literal", value: "AIELLO" },
        scheda: {
          type: "uri",
          value:
            "http://www.camera.it/uri-res/N2Ls?urn:camera-it:parlamento:scheda.personale:camera;19.legislatura;307394",
        },
      },
      {
        d: { type: "uri", value: "http://dati.camera.it/ocd/deputato.rdf/d308421_19" },
        nome: { type: "literal", value: "LUCIA" },
        cognome: { type: "literal", value: "ALBANO" },
        scheda: {
          type: "uri",
          value:
            "http://www.camera.it/uri-res/N2Ls?urn:camera-it:parlamento:scheda.personale:camera;19.legislatura;308421",
        },
      },
    ],
  },
};

/* Risposta reale: SELECT ?d ?glabel ?inizio (AIELLO + deputato con cambio). */
const ADESIONI_REALI = {
  head: { vars: ["d", "glabel", "inizio"] },
  results: {
    bindings: [
      {
        d: { type: "uri", value: "http://dati.camera.it/ocd/deputato.rdf/d307394_19" },
        glabel: { type: "literal", value: "MOVIMENTO 5 STELLE (18.10.2022)" },
        inizio: { type: "literal", value: "20221018" },
      },
      {
        d: { type: "uri", value: "http://dati.camera.it/ocd/deputato.rdf/d300369_19" },
        glabel: { type: "literal", value: "MISTO (18.10.2022-27.10.2022)" },
        inizio: { type: "literal", value: "20221018" },
      },
      {
        d: { type: "uri", value: "http://dati.camera.it/ocd/deputato.rdf/d300369_19" },
        glabel: { type: "literal", value: "NOI MODERATI (27.10.2022)" },
        inizio: { type: "literal", value: "20221027" },
      },
    ],
  },
};

/* Estratto reale della forma RDF/JSON di DESCRIBE (sonda dep-dettaglio2.json). */
const RDF_JSON_REALE = {
  "http://dati.camera.it/ocd/deputato.rdf/d307394_19": {
    "http://xmlns.com/foaf/0.1/firstName": [{ type: "literal", value: "DAVIDE" }],
    "http://xmlns.com/foaf/0.1/surname": [{ type: "literal", value: "AIELLO" }],
    "http://purl.org/dc/terms/isReferencedBy": [
      {
        type: "uri",
        value:
          "http://www.camera.it/uri-res/N2Ls?urn:camera-it:parlamento:scheda.personale:camera;19.legislatura;307394",
      },
    ],
  },
};

const URI_AIELLO = "http://dati.camera.it/ocd/deputato.rdf/d307394_19";
const SCHEDA_AIELLO =
  "http://www.camera.it/uri-res/N2Ls?urn:camera-it:parlamento:scheda.personale:camera;19.legislatura;307394";

describe("slugDaUriDeputato", () => {
  it("estrae lo slug dall'URI reale del deputato", () => {
    expect(slugDaUriDeputato(URI_AIELLO)).toBe("d307394_19");
  });

  it("rifiuta gli URI di altra natura (atti, organi)", () => {
    expect(slugDaUriDeputato("http://dati.camera.it/ocd/atto.rdf/ac19_151")).toBe("");
    expect(slugDaUriDeputato("http://dati.camera.it/ocd/organo.rdf/o19_3511")).toBe("");
    expect(slugDaUriDeputato("")).toBe("");
  });
});

describe("nomeIntero", () => {
  it("compone NOME COGNOME come nei dati", () => {
    expect(nomeIntero("DAVIDE", "AIELLO")).toBe("DAVIDE AIELLO");
  });
});

describe("pulisciEtichettaGruppo", () => {
  it("toglie il suffisso con le date dalle etichette reali", () => {
    expect(pulisciEtichettaGruppo("MOVIMENTO 5 STELLE (18.10.2022)")).toBe("MOVIMENTO 5 STELLE");
    expect(pulisciEtichettaGruppo("MISTO (18.10.2022-27.10.2022)")).toBe("MISTO");
    expect(pulisciEtichettaGruppo("NOI MODERATI (27.10.2022)")).toBe("NOI MODERATI");
  });

  it("conserva le parentesi interne del nome", () => {
    expect(
      pulisciEtichettaGruppo(
        "NOI MODERATI (NOI CON L'ITALIA, CORAGGIO ITALIA, UDC E ITALIA AL CENTRO)-MAIE-CENTRO POPOLARE (30.10.2024)",
      ),
    ).toBe(
      "NOI MODERATI (NOI CON L'ITALIA, CORAGGIO ITALIA, UDC E ITALIA AL CENTRO)-MAIE-CENTRO POPOLARE",
    );
  });
});

describe("deputatiDaRigheLista", () => {
  it("mappa le righe reali con slug, nome e scheda osservata", () => {
    const deputati = deputatiDaRigheLista(righeDaSparql(LISTA_REALE));
    expect(deputati).toHaveLength(2);
    expect(deputati[0]).toEqual({
      slug: "d307394_19",
      nome: "DAVIDE AIELLO",
      urlScheda: SCHEDA_AIELLO,
    });
    expect(deputati[1]?.slug).toBe("d308421_19");
  });

  it("scarta le righe senza slug o senza nome", () => {
    const deputati = deputatiDaRigheLista([
      { d: { value: "http://dati.camera.it/ocd/atto.rdf/ac19_151" } },
      { d: { value: URI_AIELLO } },
    ]);
    expect(deputati).toHaveLength(0);
  });

  it("restituisce lista vuota per risposte inattese", () => {
    expect(deputatiDaRigheLista(righeDaSparql(null))).toEqual([]);
    expect(deputatiDaRigheLista(righeDaSparql({}))).toEqual([]);
  });
});

describe("gruppoCorrentePerDeputato", () => {
  it("sceglie l'adesione piu' recente in caso di cambio di gruppo", () => {
    const gruppi = gruppoCorrentePerDeputato(adesioniDaRighe(righeDaSparql(ADESIONI_REALI)));
    expect(gruppi.get("d307394_19")).toBe("MOVIMENTO 5 STELLE");
    expect(gruppi.get("d300369_19")).toBe("NOI MODERATI");
  });
});

describe("dettaglioDaRdfJson", () => {
  it("legge nome e scheda dalla DESCRIBE reale in forma RDF/JSON", () => {
    const dettaglio = dettaglioDaRdfJson(URI_AIELLO, RDF_JSON_REALE);
    expect(dettaglio).toEqual({ nome: "DAVIDE AIELLO", urlScheda: SCHEDA_AIELLO });
  });

  it("restituisce vuoto per soggetti assenti", () => {
    expect(dettaglioDaRdfJson(URI_AIELLO, {})).toEqual({ nome: "", urlScheda: "" });
  });
});

describe("dettaglioDaRigheSPO", () => {
  it("considera solo le triple uscenti dal deputato", () => {
    const righe = [
      {
        s: { value: URI_AIELLO },
        p: { value: "http://xmlns.com/foaf/0.1/firstName" },
        o: { value: "DAVIDE" },
      },
      {
        s: { value: URI_AIELLO },
        p: { value: "http://xmlns.com/foaf/0.1/surname" },
        o: { value: "AIELLO" },
      },
      {
        s: { value: URI_AIELLO },
        p: { value: "http://purl.org/dc/terms/isReferencedBy" },
        o: { value: SCHEDA_AIELLO },
      },
      {
        s: { value: "http://dati.camera.it/ocd/voto.rdf/vd19_122_002_307394" },
        p: { value: "http://dati.camera.it/ocd/rif_deputato" },
        o: { value: URI_AIELLO },
      },
    ];
    expect(dettaglioDaRigheSPO(URI_AIELLO, righe)).toEqual({
      nome: "DAVIDE AIELLO",
      urlScheda: SCHEDA_AIELLO,
    });
  });
});

describe("envelopeCameraDeputati", () => {
  it("include provenance completa e legislatura", () => {
    const envelope = envelopeCameraDeputati(
      [{ slug: "d307394_19", nome: "DAVIDE AIELLO" }],
      "2026-09-28T00:00:00.000Z",
    );
    expect(envelope.provenance).toEqual({
      fonte: "dati.camera.it",
      url: "https://dati.camera.it/sparql",
      recuperatoIl: "2026-09-28T00:00:00.000Z",
      licenza: "CC BY-SA 4.0",
    });
    expect(envelope.legislatura).toBe("19");
    expect(envelope.deputati).toHaveLength(1);
  });
});

describe("fallback a rete fallita", () => {
  const fetchRotto: FetchLike = () => Promise.reject(new Error("rete assente"));

  it("sparqlCamera non lancia e restituisce l'errore in italiano", async () => {
    const esito = await sparqlCamera("SELECT * WHERE { ?s ?p ?o }", {
      fetchImpl: fetchRotto,
    });
    expect(esito.ok).toBe(false);
    if (!esito.ok) expect(esito.errore).toBe("rete assente");
  });

  it("sparqlCamera segnala la query vuota senza rete", async () => {
    const esito = await sparqlCamera("   ", { fetchImpl: fetchRotto });
    expect(esito).toEqual({ ok: false, errore: "Query SPARQL vuota" });
  });

  it("caricaDeputati non lancia con rete assente", async () => {
    const esito = await caricaDeputati({ fetchImpl: fetchRotto });
    expect(esito.ok).toBe(false);
  });

  it("dettaglioDeputato rifiuta gli URI non da deputato senza rete", async () => {
    const esito = await dettaglioDeputato("http://dati.camera.it/ocd/atto.rdf/ac19_151", {
      fetchImpl: fetchRotto,
    });
    expect(esito.ok).toBe(false);
  });

  it("mappaABatch raccoglie gli errori senza lanciare", async () => {
    const { valori, errori } = await mappaABatch([1, 2], (n) => {
      if (n === 2) throw new Error("ko");
      return Promise.resolve(n * 10);
    });
    expect(valori).toEqual([10, null]);
    expect(errori).toHaveLength(1);
    expect(errori[0]?.indice).toBe(1);
  });
});

const MEMBRI_FIXTURE: Membro[] = [
  {
    camera: "camera",
    slug: "d307394_19",
    nome: "DAVIDE AIELLO",
    gruppo: "MOVIMENTO 5 STELLE",
    urlScheda:
      "http://www.camera.it/uri-res/N2Ls?urn:camera-it:parlamento:scheda.personale:camera;19.legislatura;307394",
  },
  {
    camera: "camera",
    slug: "d308421_19",
    nome: "LUCIA ALBANO",
    gruppo: "FRATELLI D'ITALIA",
    urlScheda:
      "http://www.camera.it/uri-res/N2Ls?urn:camera-it:parlamento:scheda.personale:camera;19.legislatura;308421",
  },
  {
    camera: "camera",
    slug: "d300001_19",
    nome: "MARIO ROSSI",
    gruppo: "FRATELLI D'ITALIA",
    urlScheda: "http://www.camera.it/uri-res/N2Ls?esempio-rossi",
  },
  {
    camera: "senato",
    slug: "32",
    nome: "Maria Elisabetta Alberti Casellati",
    gruppo: "Forza Italia - Berlusconi Presidente - PPE",
    foto: "http://www.senato.it/leg/19/Immagini/Senatori/00000032.jpg",
  },
  {
    camera: "senato",
    slug: "33",
    nome: "Giuseppe Verdi",
    gruppo: "Partito Democratico",
    foto: "http://www.senato.it/leg/19/Immagini/Senatori/00000033.jpg",
  },
  /* Omonimo su doppia camera: serve a verificare il caso ≥2 match → null. */
  {
    camera: "senato",
    slug: "34",
    nome: "MARIO ROSSI",
    gruppo: "Partito Democratico",
    foto: "http://www.senato.it/leg/19/Immagini/Senatori/00000034.jpg",
  },
];

describe("hub parlamento: helper di lib/parlamento-dati", () => {
  it("normalizza: lowercase + trim + collapse + strip diacritics", () => {
    expect(normalizza("  Giorgia   MELONI  ")).toBe("giorgia meloni");
    expect(normalizza("Elisàbetta Àlberti")).toBe("elisabetta alberti");
    expect(normalizza("FRATELLI D'ITALIA")).toBe("fratelli d'italia");
  });

  it("normalizza never-throw su input malformati", () => {
    expect(normalizza(null)).toBe("");
    expect(normalizza(undefined)).toBe("");
    expect(normalizza(42)).toBe("");
    expect(normalizza({})).toBe("");
  });

  it("filtraPerGruppo: whitelist esatta, mai free-text parziale", () => {
    expect(filtraPerGruppo(MEMBRI_FIXTURE, "FRATELLI D'ITALIA")).toHaveLength(2);
    expect(filtraPerGruppo(MEMBRI_FIXTURE, "FRATELLI")).toHaveLength(0);
    expect(filtraPerGruppo(MEMBRI_FIXTURE, "fratelli d'italia")).toHaveLength(0);
    expect(filtraPerGruppo(MEMBRI_FIXTURE, "")).toHaveLength(0);
  });

  it("cercaMembri: q sotto 2 caratteri restituisce tutto; slice 0,100", () => {
    expect(cercaMembri(MEMBRI_FIXTURE, "x")).toHaveLength(MEMBRI_FIXTURE.length);
    expect(cercaMembri(MEMBRI_FIXTURE, "")).toHaveLength(MEMBRI_FIXTURE.length);
    expect(cercaMembri(MEMBRI_FIXTURE, "aiello")).toHaveLength(1);
    expect(cercaMembri(MEMBRI_FIXTURE, "AIELLO")).toHaveLength(1);
    expect(cercaMembri(MEMBRI_FIXTURE, "mario rossi")).toHaveLength(2);
    expect(cercaMembri(MEMBRI_FIXTURE, "inesistente qqq")).toHaveLength(0);
  });

  it("pagina: page>=1, per in {12,24} default 24", () => {
    const dodici = Array.from({ length: 30 }, (_, i) => i);
    expect(pagina(dodici, 1, 12)).toHaveLength(12);
    expect(pagina(dodici, 2, 12).at(0)).toBe(12);
    expect(pagina(dodici, 0, 12)).toHaveLength(12);
    expect(pagina(dodici, -3, 12)).toHaveLength(12);
    expect(pagina(dodici, 1, 99)).toHaveLength(24);
    expect(pagina(dodici, 1, NaN)).toHaveLength(24);
    expect(pagina(dodici, 2, 24)).toHaveLength(6);
    expect(pagina(dodici, 9, 24)).toHaveLength(0);
  });

  it("contaPerGruppo: aggrega esatto e omette i senza gruppo", () => {
    const conteggi = contaPerGruppo(MEMBRI_FIXTURE);
    const fdi = conteggi.find((c) => c.nome === "FRATELLI D'ITALIA");
    expect(fdi?.componenti).toBe(2);
    const senzaGruppo = contaPerGruppo([{ camera: "camera", slug: "x", nome: "SENZA GRUPPO" }]);
    expect(senzaGruppo).toEqual([]);
  });

  it("helper never-throw su input assurdi", () => {
    expect(() => filtraPerGruppo(null as never, "x")).not.toThrow();
    expect(() => cercaMembri(null as never, null)).not.toThrow();
    expect(() => pagina(null as never, null, null)).not.toThrow();
    expect(() => contaPerGruppo(null as never)).not.toThrow();
    expect(filtraPerGruppo(null as never, "x")).toEqual([]);
    expect(cercaMembri(null as never, null)).toEqual([]);
  });
});

describe("GET /api/parlamento", () => {
  type Risposta = { items: Membro[]; total: number; page: number; per: number; count: number };

  const get = async (query: string): Promise<Risposta> => {
    const res = await parlamentoGET(new Request(`https://example.test/api/parlamento${query}`));
    expect(res.status).toBe(200);
    return (await res.json()) as Risposta;
  };

  it("mai 500: parametri assurdi rispondono 200 con default", async () => {
    for (const query of [
      "",
      "?q=&gruppo=&camera=&page=&per=",
      "?page=-5&per=0",
      "?page=abc&per=xyz&q=!!!&camera=luna&gruppo=%3Cscript%3E",
      "?page=NaN&per=Infinity",
    ]) {
      const body = await get(query);
      expect(body.total).toBeGreaterThanOrEqual(0);
      expect(body.page).toBeGreaterThanOrEqual(1);
    }
  });

  it("filtro camera: deputati/senatori partizionano il totale", async () => {
    const tutti = await get("?per=100");
    const cam = await get("?camera=camera&per=100");
    const sen = await get("?camera=senato&per=100");
    expect(cam.total + sen.total).toBe(tutti.total);
    expect(cam.items.every((m) => m.camera === "camera")).toBe(true);
    expect(sen.items.every((m) => m.camera === "senato")).toBe(true);
  });

  it("filtro gruppo: whitelist esatta, valore ignoto -> totale 0", async () => {
    const tutti = await get("?per=100");
    const gruppo = tutti.items.find((m) => m.gruppo)?.gruppo;
    expect(gruppo).toBeTruthy();
    const ok = await get(`?gruppo=${encodeURIComponent(gruppo ?? "")}&per=100`);
    expect(ok.total).toBeGreaterThan(0);
    expect(ok.items.every((m) => m.gruppo === gruppo)).toBe(true);
    expect((await get("?gruppo=GRUPPO%20INVENTATO")).total).toBe(0);
  });

  it("filtro q: min 2 caratteri, case-insensitive", async () => {
    const tutti = await get("?per=100");
    expect((await get("?q=a&per=100")).total).toBe(tutti.total);
    expect((await get("?q=zzzzzz&per=100")).total).toBe(0);
    const nome = tutti.items.find((m) => m.nome.split(/\s+/)[0]?.length >= 3)?.nome;
    expect(nome).toBeTruthy();
    const token = (nome ?? "").split(/\s+/)[0] ?? "";
    expect(
      (await get(`?q=${encodeURIComponent(token.toLowerCase())}&per=100`)).total,
    ).toBeGreaterThan(0);
  });

  it("page/per bounds: page reset a 1, per>100 clamp a 100", async () => {
    const body = await get("?page=0&per=500");
    expect(body.page).toBe(1);
    expect(body.per).toBe(100);
    expect(body.items.length).toBeLessThanOrEqual(100);
    expect((await get("?per=0")).per).toBe(1);
  });

  it("totali coerenti: items.length <= totale e pagine non si sovrappongono", async () => {
    const p1 = await get("?page=1&per=12");
    const p2 = await get("?page=2&per=12");
    expect(p1.total).toBe(p2.total);
    expect(p1.total).toBeGreaterThan(12);
    expect(p1.items.length).toBeLessThanOrEqual(12);
    expect(p2.items.length).toBeLessThanOrEqual(12);
    const visti = new Set(p1.items.map((m) => `${m.camera}:${m.slug}`));
    for (const m of p2.items) expect(visti.has(`${m.camera}:${m.slug}`)).toBe(false);
  });
});

describe("hub parlamento: trovaParlamentare", () => {
  it("match esatto ok", () => {
    const trovato = trovaParlamentare("DAVIDE AIELLO", MEMBRI_FIXTURE);
    expect(trovato?.slug).toBe("d307394_19");
  });

  it("case-insensitive + diacritics ok", () => {
    expect(trovaParlamentare("davide aiello", MEMBRI_FIXTURE)?.slug).toBe("d307394_19");
    expect(trovaParlamentare("Maria Elisabetta Alberti Casellati", MEMBRI_FIXTURE)?.slug).toBe(
      "32",
    );
    expect(trovaParlamentare("maria elisabetta alberti casellati", MEMBRI_FIXTURE)?.slug).toBe(
      "32",
    );
  });

  it("parziale NON matcha", () => {
    expect(trovaParlamentare("AIELLO", MEMBRI_FIXTURE)).toBeNull();
    expect(trovaParlamentare("Davide", MEMBRI_FIXTURE)).toBeNull();
    expect(trovaParlamentare("Maria Elisabetta", MEMBRI_FIXTURE)).toBeNull();
  });

  it("vuoto -> null; omonimo doppia camera (>=2) -> null", () => {
    expect(trovaParlamentare("", MEMBRI_FIXTURE)).toBeNull();
    expect(trovaParlamentare("   ", MEMBRI_FIXTURE)).toBeNull();
    expect(trovaParlamentare("MARIO ROSSI", MEMBRI_FIXTURE)).toBeNull();
    expect(trovaParlamentare("Persona Inesistente", MEMBRI_FIXTURE)).toBeNull();
  });

  it("never-throw su input malformati", () => {
    expect(() => trovaParlamentare(null, MEMBRI_FIXTURE)).not.toThrow();
    expect(() => trovaParlamentare(undefined, MEMBRI_FIXTURE)).not.toThrow();
    expect(() => trovaParlamentare(42, MEMBRI_FIXTURE)).not.toThrow();
    expect(() => trovaParlamentare("DAVIDE AIELLO", null as never)).not.toThrow();
    expect(trovaParlamentare(null, MEMBRI_FIXTURE)).toBeNull();
    expect(trovaParlamentare("DAVIDE AIELLO", null as never)).toBeNull();
  });
});

/* Integrazione disco: solo se i file reali esistono (tollerante, mai rete). */
const RADICE_DISCO = typeof process !== "undefined" ? process.cwd() : ".";
const FILE_CAMERA = `${RADICE_DISCO}/data/reali/camera-deputati.json`;
const FILE_SENATO = `${RADICE_DISCO}/data/reali/senato-senatori.json`;
const FILE_GRUPPI_CAMERA = `${RADICE_DISCO}/data/reali/camera-gruppi.json`;
const FILE_GRUPPI_SENATO = `${RADICE_DISCO}/data/reali/senato-gruppi.json`;

async function discoPresente(): Promise<boolean> {
  try {
    const fs = await import("node:fs");
    return (
      fs.existsSync(FILE_CAMERA) &&
      fs.existsSync(FILE_SENATO) &&
      fs.existsSync(FILE_GRUPPI_CAMERA) &&
      fs.existsSync(FILE_GRUPPI_SENATO)
    );
  } catch {
    return false;
  }
}

async function leggiJsonDisco<T>(percorso: string): Promise<T | null> {
  try {
    const fs = await import("node:fs");
    if (!fs.existsSync(percorso)) return null;
    const grezzo = fs.readFileSync(percorso, "utf8");
    return JSON.parse(grezzo) as T;
  } catch {
    return null;
  }
}

describe("hub parlamento: integrazione disco (solo se data/reali presente)", () => {
  it("totali reali coerenti: 414 deputati, 212 senatori, legislatura 19", async () => {
    if (!(await discoPresente())) return;
    const camera = await leggiJsonDisco<{
      legislatura: string;
      deputati: { slug: string; nome: string; gruppo?: string; urlScheda?: string }[];
      provenance: { licenza: string; recuperatoIl: string };
    }>(FILE_CAMERA);
    const senato = await leggiJsonDisco<{
      legislatura: string;
      senatori: { slug: string; nome: string; gruppo?: string; foto?: string }[];
      provenance: { licenza: string; recuperatoIl: string };
    }>(FILE_SENATO);
    if (!camera || !senato) return;
    expect(camera.legislatura).toBe("19");
    expect(senato.legislatura).toBe("19");
    expect(camera.deputati).toHaveLength(414);
    expect(senato.senatori).toHaveLength(212);
    expect(camera.provenance.licenza).toBe("CC BY-SA 4.0");
    expect(senato.provenance.licenza).toBe("CC BY 3.0 IT");
    expect(typeof camera.provenance.recuperatoIl).toBe("string");
    expect(typeof senato.provenance.recuperatoIl).toBe("string");
  });

  it("gruppi Camera reali: 13 con componenti; Senato: 14 voci storiche mai correnti", async () => {
    if (!(await discoPresente())) return;
    const gruppiCamera = await leggiJsonDisco<{
      gruppi: { nome: string; componenti: number }[];
    }>(FILE_GRUPPI_CAMERA);
    const gruppiSenato = await leggiJsonDisco<{
      gruppi: { uri: string; nome: string; inizio?: string; fine?: string }[];
    }>(FILE_GRUPPI_SENATO);
    if (!gruppiCamera || !gruppiSenato) return;
    expect(gruppiCamera.gruppi).toHaveLength(13);
    for (const g of gruppiCamera.gruppi) {
      expect(typeof g.nome).toBe("string");
      expect(typeof g.componenti).toBe("number");
    }
    expect(gruppiSenato.gruppi).toHaveLength(14);
    /* Le voci Senato sono denominazioni storiche con inizio/fine: non usarle
       come conteggio corrente; il conteggio corrente deriva dai senatori. */
    const senato = await leggiJsonDisco<{
      senatori: { gruppo?: string }[];
    }>(FILE_SENATO);
    if (!senato) return;
    const correnti = contaPerGruppo(
      senato.senatori.map((s, i) => ({
        camera: "senato" as const,
        slug: String(i),
        nome: "X",
        gruppo: s.gruppo,
      })),
    );
    expect(correnti.length).toBeGreaterThan(0);
    expect(correnti.length).not.toBe(14);
  });

  it("onestà dati reali: mai inventare gruppo/foto/collegio", async () => {
    if (!(await discoPresente())) return;
    const camera = await leggiJsonDisco<{
      deputati: { gruppo?: string; collegio?: string; urlScheda?: string }[];
    }>(FILE_CAMERA);
    const senato = await leggiJsonDisco<{
      senatori: { gruppo?: string; foto?: string }[];
    }>(FILE_SENATO);
    if (!camera || !senato) return;
    const senzaGruppo = camera.deputati.filter((d) => !d.gruppo);
    expect(senzaGruppo).toHaveLength(0);
    const conCollegio = camera.deputati.filter((d) => d.collegio);
    expect(conCollegio).toHaveLength(0);
    expect(senato.senatori.filter((s) => !s.gruppo)).toHaveLength(0);
    expect(senato.senatori.filter((s) => !s.foto)).toHaveLength(0);
  });
});
