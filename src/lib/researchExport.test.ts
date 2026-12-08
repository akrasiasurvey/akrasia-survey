import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { buildCsv, buildNarrativesTable, buildSessionTable, buildVoicesTable } from "./researchExport";
import type { Profile, ResearcherMaterial } from "../store/research";

const profile: Profile = {
  participantId: "P-01",
  context: "home",
  contextCustom: "",
  sociodemographic_data: { gender: "Non binario", age_range: "25–29", residence: "Veneto", education: "", employment_status: "", economic_situation: "", dependents: "Nessuna" },
  startedAt: Date.parse("2026-01-01T10:00:00Z"),
  endedAt: Date.parse("2026-01-01T10:20:00Z"),
  positions: [{ id: "v1", label: "Io-lavoratore", belonging: "internal", dimension: "centrale", radius: 42 }],
  continuum: { v1: { value: 73, narratives: [] } },
  narrativeColonization: { "Devi ottimizzare costantemente la gestione del tuo tempo e delle tue energie.": { v1: "adotta" } },
  scenarios: {
    s1: { openResponse: "Risposta, con virgola", locked: true, emotionalResponse: "Tranquillo", winningVoiceIds: ["v1"], losingVoiceIds: [] },
    s2: { openResponse: "Risposta, con virgola", locked: true, emotionalResponse: "Tranquillo", winningVoiceIds: ["v1"], losingVoiceIds: [] },
    s3: { openResponse: "Risposta, con virgola", locked: true, emotionalResponse: "Tranquillo", winningVoiceIds: ["v1"], losingVoiceIds: [] },
  },
};

const materials: Record<string, ResearcherMaterial> = {
  "P-01": {
    interview: { transcript: "Trascrizione", annotations: [{ id: "a1", start: 0, end: 4, quote: "Tras", note: "Nota" }] },
    clinicalNotes: { s1: "Osservazione" },
  },
};

describe("Esportazione dei dati di ricerca", () => {
  test("il CSV contiene risposte, durata e materiali con escaping corretto", () => {
    const csv = buildCsv(buildSessionTable([profile], materials));
    assert.match(csv, /"Risposta, con virgola"/);
    assert.match(csv, /"Osservazione"/);
    assert.match(csv, /"Trascrizione"/);
    assert.match(csv, /,"20","1",/);
  });

  test("l'esportazione include le risposte sociodemografiche e tollera le sessioni che non le hanno", () => {
    const { sociodemographic_data: _omitted, ...legacy } = profile;
    const rows = buildSessionTable([profile, legacy], materials);
    const column = rows[0]?.indexOf("Età") ?? -1;
    assert.ok(column > 0);
    assert.equal(rows[0]?.indexOf("Genere"), column - 1);
    assert.equal(rows[1]?.[column], "25–29");
    assert.equal(rows[1]?.[column + 1], "Veneto");
    assert.equal(rows[2]?.[column], "");
    assert.equal(rows[2]?.length, rows[0]?.length);
  });

  test("il CSV neutralizza valori interpretabili come formule", () => {
    assert.match(buildCsv([["=1+1"]]), /^﻿"'=1\+1"/);
  });

  test("il foglio voci conserva il valore numerico del continuum", () => {
    const rows = buildVoicesTable([profile]);
    assert.equal(rows[1]?.[5], 73);
  });

  test("il foglio convinzioni conserva la reazione associata alla voce", () => {
    const rows = buildNarrativesTable([profile]);
    assert.equal(rows[1]?.[4], "Io-lavoratore");
    assert.equal(rows[1]?.[5], "Adotta");
  });
});
