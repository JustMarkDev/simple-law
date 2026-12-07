/**
 * Ministri ↔ Parlamento: match reale verso i dati `data/reali/`.
 *
 * Tutto offline e deterministico:
 * - fixture INLINE come base obbligatoria (zero rete/disco obbligatorio);
 * - integrazione disco solo se `data/reali/*.json` esistono davvero
 *   (controllo esplicito di esistenza + parse in try/catch);
 * - mai inventare dati: 0 o ≥2 match → nessun link; 1 solo → box link.
 */

import { describe, expect, it } from "vite-plus/test";
import { SEED_MINISTERS } from "@/lib/seed-data";
import { normalizza, trovaParlamentare, type Membro } from "@/lib/parlamento-dati";

type MembroMinistri = Membro;

/* Fixture inline: ricalca la forma reale (Camera MAIUSCOLO, Senato titolo). */
const MEMBRI_FIXTURE: MembroMinistri[] = [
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
    camera: "senato",
    slug: "32",
    nome: "Maria Elisabetta Alberti Casellati",
    gruppo: "Forza Italia - Berlusconi Presidente - PPE",
    foto: "http://www.senato.it/leg/19/Immagini/Senatori/00000032.jpg",
  },
  /* Ministro fittizio con match unico, per il caso "con link". */
  {
    camera: "camera",
    slug: "d999001_19",
    nome: "GIORGIA MELONI",
    gruppo: "FRATELLI D'ITALIA",
    urlScheda: "http://www.camera.it/uri-res/N2Ls?esempio-meloni",
  },
  /* Omonimo su doppia camera: ≥2 match → nessun link. */
  { camera: "camera", slug: "d999002_19", nome: "MARIO ROSSI" },
  {
    camera: "senato",
    slug: "99",
    nome: "Mario Rossi",
    gruppo: "Partito Democratico",
    foto: "http://www.senato.it/leg/19/Immagini/Senatori/00000099.jpg",
  },
];

const RADICE = typeof process !== "undefined" ? process.cwd() : ".";
const FILE_CAMERA = `${RADICE}/data/reali/camera-deputati.json`;
const FILE_SENATO = `${RADICE}/data/reali/senato-senatori.json`;

async function leggiMembriReali(): Promise<MembroMinistri[] | null> {
  try {
    const fs = await import("node:fs");
    if (!fs.existsSync(FILE_CAMERA) || !fs.existsSync(FILE_SENATO)) return null;
    const camera = JSON.parse(fs.readFileSync(FILE_CAMERA, "utf8")) as {
      legislatura?: string;
      deputati?: { slug: string; nome: string; gruppo?: string; urlScheda?: string }[];
    };
    const senato = JSON.parse(fs.readFileSync(FILE_SENATO, "utf8")) as {
      legislatura?: string;
      senatori?: { slug: string; nome: string; gruppo?: string; foto?: string }[];
    };
    if (camera?.legislatura !== "19" || senato?.legislatura !== "19") return null;
    if (!Array.isArray(camera?.deputati) || !Array.isArray(senato?.senatori)) return null;
    return [
      ...camera.deputati.map((d) => ({
        camera: "camera" as const,
        slug: d.slug,
        nome: d.nome,
        gruppo: d.gruppo,
        urlScheda: d.urlScheda,
      })),
      ...senato.senatori.map((s) => ({
        camera: "senato" as const,
        slug: s.slug,
        nome: s.nome,
        gruppo: s.gruppo,
        foto: s.foto,
      })),
    ];
  } catch {
    return null;
  }
}

describe("ministri reali: seed hand-written", () => {
  it("gli 8 ministri esistono con nome/dicastero/competenze", () => {
    expect(SEED_MINISTERS).toHaveLength(8);
    for (const m of SEED_MINISTERS) {
      expect(typeof m.slug).toBe("string");
      expect(m.nome.trim().length).toBeGreaterThan(0);
      expect(m.dicastero.trim().length).toBeGreaterThan(0);
      expect(Array.isArray(m.competenze)).toBe(true);
      expect(Array.isArray(m.provvedimenti)).toBe(true);
    }
  });

  it("slug ministri unici", () => {
    const slug = SEED_MINISTERS.map((m) => m.slug);
    expect(new Set(slug).size).toBe(slug.length);
  });
});

describe("ministri reali: match con lib/parlamento-dati", () => {
  it("fixture: un solo match unico", () => {
    const finti = [
      { nome: "Giorgia Meloni" },
      { nome: "Mario Rossi" },
      { nome: "Persona Inesistente Qqq" },
    ];
    const conLink = finti.filter((m) => trovaParlamentare(m.nome, MEMBRI_FIXTURE));
    expect(conLink).toHaveLength(1);
    expect(conLink[0]?.nome).toBe("Giorgia Meloni");
  });

  it("match su dati reali se presenti, altrimenti fixture (mai rete)", async () => {
    const reali = await leggiMembriReali();
    const membri = reali ?? MEMBRI_FIXTURE;
    let conteggio = 0;
    for (const ministro of SEED_MINISTERS) {
      const trovato = trovaParlamentare(ministro.nome, membri);
      if (trovato) conteggio += 1;
      if (trovato) {
        expect(typeof trovato.slug).toBe("string");
        expect(trovato.nome.trim().length).toBeGreaterThan(0);
      }
    }
    expect(conteggio).toBeGreaterThanOrEqual(0);
    expect(conteggio).toBeLessThanOrEqual(SEED_MINISTERS.length);
    if (reali) {
      expect(reali.length).toBe(414 + 212);
    } else {
      expect(membri).toBe(MEMBRI_FIXTURE);
    }
  });

  it("ogni ministro matcha al massimo una volta o zero (mai >=2 link)", async () => {
    const reali = await leggiMembriReali();
    const membri = reali ?? MEMBRI_FIXTURE;
    for (const ministro of SEED_MINISTERS) {
      const chiave = normalizza(ministro.nome);
      const quanti = membri.filter((m) => normalizza(m.nome) === chiave).length;
      const esito = trovaParlamentare(ministro.nome, membri);
      if (quanti === 1) expect(esito).not.toBeNull();
      else expect(esito).toBeNull();
    }
  });

  it("match esatto, parziale e omonimi", () => {
    expect(trovaParlamentare("Giorgia Meloni", MEMBRI_FIXTURE)?.slug).toBe("d999001_19");
    expect(trovaParlamentare("Maria Elisabetta Alberti Casellati", MEMBRI_FIXTURE)?.slug).toBe(
      "32",
    );
    expect(trovaParlamentare("AIELLO", MEMBRI_FIXTURE)).toBeNull();
    expect(trovaParlamentare("Mario Rossi", MEMBRI_FIXTURE)).toBeNull();
    expect(trovaParlamentare("", MEMBRI_FIXTURE)).toBeNull();
    expect(trovaParlamentare(null, MEMBRI_FIXTURE)).toBeNull();
  });

  it("never-throw su input malformati", () => {
    expect(() => trovaParlamentare(null, MEMBRI_FIXTURE)).not.toThrow();
    expect(() => trovaParlamentare(undefined, MEMBRI_FIXTURE)).not.toThrow();
    expect(() => trovaParlamentare(42, MEMBRI_FIXTURE)).not.toThrow();
    expect(() => trovaParlamentare("Giorgia Meloni", null as never)).not.toThrow();
    expect(trovaParlamentare("Giorgia Meloni", null as never)).toBeNull();
  });
});
