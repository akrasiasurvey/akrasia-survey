import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import {
  checkParticipantIdAvailable,
  deleteProfileRemote,
  fetchProfilesRemote,
  fetchResearcherMaterialsRemote,
  resumeDraftRemote,
  saveDraftRemote,
  saveProfileRemote,
  saveResearcherMaterialRemote,
} from "./sessionsRepo";
import { getCurrentProfile, getDraftSnapshot, parseDraftSnapshot, shouldSyncDraft } from "./draft";
import { useResearchStore } from "../store/research";
import type { DraftSnapshot, Profile, ResearcherMaterial } from "../store/research";

type RecordedRequest = { url: string; method: string; body: string };

function recordRequest(
  requests: RecordedRequest[],
  input: RequestInfo | URL,
  init?: RequestInit,
) {
  requests.push({
    url: String(input),
    method: init?.method ?? "GET",
    body: typeof init?.body === "string" ? init.body : "",
  });
}

function mockJson(t: { mock: { method: (object: object, key: string, implementation: unknown) => unknown } }, requests: RecordedRequest[], value: unknown) {
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    recordRequest(requests, input, init);
    return Response.json(value);
  });
}

const draft: DraftSnapshot = {
  consent: true,
  participantId: "participant-test",
  context: "home",
  contextCustom: "",
  sociodemographic_data: { gender: "Femminile", age_range: "", residence: "Veneto", education: "", employment_status: "", economic_situation: "", dependents: "" },
  startedAt: Date.parse("2026-01-01T10:00:00.000Z"),
  endedAt: null,
  positions: [],
  continuum: {},
  narrativeColonization: {},
  scenarios: {
    s1: { openResponse: "", locked: false, emotionalResponse: "", winningVoiceIds: [], losingVoiceIds: [] },
    s2: { openResponse: "", locked: false, emotionalResponse: "", winningVoiceIds: [], losingVoiceIds: [] },
    s3: { openResponse: "", locked: false, emotionalResponse: "", winningVoiceIds: [], losingVoiceIds: [] },
  },
  continuumTouched: [],
  narrativesSeen: 0,
  narrativeOrder: [],
};

describe("Accesso protetto alle sessioni di ricerca", () => {
  test("la lettura richiede la password tramite la funzione protetta", async (t) => {
    const requests: RecordedRequest[] = [];
    mockJson(t, requests, [{ participant_id: "participant-test", context: "home", context_custom: "", started_at: "2026-01-01T10:00:00.000Z", ended_at: "2026-01-01T10:20:00.000Z", payload: {} }]);
    const profiles = await fetchProfilesRemote("password-di-prova");
    assert.equal(profiles[0]?.participantId, "participant-test");
    assert.match(requests[0]?.url ?? "", /\/rpc\/researcher_list_sessions$/);
    assert.deepEqual(JSON.parse(requests[0]?.body ?? "{}"), { p_password: "password-di-prova" });
  });

  test("la cancellazione richiede password e identificativo", async (t) => {
    const requests: RecordedRequest[] = [];
    mockJson(t, requests, 1);
    assert.equal(await deleteProfileRemote("participant-test", "password-di-prova"), 1);
    assert.match(requests[0]?.url ?? "", /\/rpc\/researcher_delete_session$/);
    assert.deepEqual(JSON.parse(requests[0]?.body ?? "{}"), { p_password: "password-di-prova", p_participant_id: "participant-test" });
  });

  test("l'invio finale usa la funzione protetta e il codice, non un inserimento diretto", async (t) => {
    const requests: RecordedRequest[] = [];
    mockJson(t, requests, true);
    await saveProfileRemote({
      participantId: "participant-test",
      context: "home",
      contextCustom: "",
      startedAt: Date.parse("2026-01-01T10:00:00.000Z"),
      endedAt: Date.parse("2026-01-01T10:20:00.000Z"),
    } as Profile, "AKR-ABCDE-FGHJK-LMNPQ");
    assert.equal(requests.length, 1);
    assert.match(requests[0]?.url ?? "", /\/rpc\/research_submit_session$/);
    const body = JSON.parse(requests[0]?.body ?? "{}");
    assert.equal(body.p_participant_id, "participant-test");
    assert.equal(body.p_resume_code, "AKR-ABCDE-FGHJK-LMNPQ");
    assert.equal(body.p_ended_at, "2026-01-01T10:20:00.000Z");
  });

  test("una risposta non confermata dal database viene trattata come errore", async (t) => {
    mockJson(t, [], false);
    await assert.rejects(() => saveProfileRemote({ participantId: "participant-test", context: "home", startedAt: 1 } as Profile, "AKR-ABCDE-FGHJK-LMNPQ"));
  });

  test("il salvataggio della bozza conserva lo step e non include il codice nel payload", async (t) => {
    const requests: RecordedRequest[] = [];
    mockJson(t, requests, "saved");
    await saveDraftRemote(draft, "AKR-ABCDE-FGHJK-LMNPQ", "/step3");
    assert.match(requests[0]?.url ?? "", /\/rpc\/research_save_draft$/);
    const body = JSON.parse(requests[0]?.body ?? "{}");
    assert.equal(body.p_current_step, "/step3");
    assert.equal(body.p_resume_code, "AKR-ABCDE-FGHJK-LMNPQ");
    assert.equal("resumeCode" in body.p_payload, false);
  });

  test("la sezione sociodemografica viene salvata nella bozza con un passaggio accettato dal database", async (t) => {
    const requests: RecordedRequest[] = [];
    mockJson(t, requests, "saved");
    await saveDraftRemote(draft, "AKR-ABCDE-FGHJK-LMNPQ", "/sociodemographic");
    const body = JSON.parse(requests[0]?.body ?? "{}");
    assert.equal(body.p_current_step, "/session-info");
    assert.equal(body.p_payload.resumeStep, "/sociodemographic");
    assert.equal(body.p_payload.sociodemographic_data.gender, "Femminile");
    assert.equal(body.p_payload.sociodemographic_data.residence, "Veneto");
  });

  test("la ripresa riporta alla sezione sociodemografica e ne recupera le risposte", async (t) => {
    mockJson(t, [], [{ payload: { ...draft, resumeStep: "/sociodemographic" }, current_step: "/session-info", updated_at: "2026-01-01T10:10:00.000Z" }]);
    const result = await resumeDraftRemote("participant-test", "AKR-ABCDE-FGHJK-LMNPQ");
    assert.equal(result.currentStep, "/sociodemographic");
    assert.equal(parseDraftSnapshot(result.payload).sociodemographic_data.gender, "Femminile");
  });

  test("una bozza precedente alla nuova sezione resta leggibile, con risposte vuote", () => {
    const { sociodemographic_data: _omitted, ...legacy } = draft;
    const parsed = parseDraftSnapshot(legacy);
    assert.equal(parsed.participantId, "participant-test");
    assert.equal(parsed.sociodemographic_data.gender, "");
    assert.equal(parseDraftSnapshot({ sociodemographic_data: { gender: "Valore non previsto" } }).sociodemographic_data.gender, "");
  });

  test("la ripresa richiede ID e codice alla funzione dedicata", async (t) => {
    const requests: RecordedRequest[] = [];
    mockJson(t, requests, [{ payload: draft, current_step: "/step2", updated_at: "2026-01-01T10:10:00.000Z" }]);
    const result = await resumeDraftRemote("participant-test", "AKR-ABCDE-FGHJK-LMNPQ");
    assert.equal(result.currentStep, "/step2");
    assert.match(requests[0]?.url ?? "", /\/rpc\/research_resume_draft$/);
  });

  test("il controllo di unicità avviene sul database", async (t) => {
    const requests: RecordedRequest[] = [];
    mockJson(t, requests, false);
    assert.equal(await checkParticipantIdAvailable("participant-test"), false);
    assert.match(requests[0]?.url ?? "", /\/rpc\/research_participant_id_available$/);
  });

  test("i materiali del ricercatore richiedono sempre la password", async (t) => {
    const requests: RecordedRequest[] = [];
    mockJson(t, requests, []);
    await fetchResearcherMaterialsRemote("password-di-prova");
    const material: ResearcherMaterial = { interview: { transcript: "Testo", annotations: [] }, clinicalNotes: { s1: "Nota" } };
    await saveResearcherMaterialRemote("participant-test", material, "password-di-prova");
    assert.match(requests[0]?.url ?? "", /\/rpc\/researcher_list_session_materials$/);
    assert.match(requests[1]?.url ?? "", /\/rpc\/researcher_save_session_material$/);
    assert.equal(JSON.parse(requests[1]?.body ?? "{}").p_password, "password-di-prova");
  });
});

describe("Contenuto della bozza locale", () => {
  test("le risposte sociodemografiche entrano nella bozza e nel profilo inviato al termine", () => {
    useResearchStore.getState().resetSession();
    useResearchStore.setState({ participantId: "socio-final", context: "home", consent: true });
    useResearchStore.getState().setSociodemographicAnswer("dependents", "Due");
    assert.equal(getDraftSnapshot().sociodemographic_data.dependents, "Due");
    assert.equal(getCurrentProfile()?.sociodemographic_data?.dependents, "Due");
    useResearchStore.getState().resetSession();
  });
  test("digitare l'ID non sincronizza alcuna bozza: serve la conferma con Continua", () => {
    const typing = { consent: true, context: "home", resumeCode: "AKR-ABCDE-FGHJK-LMNPQ", sessionCompleted: false, draftParticipantId: "" };
    for (const partial of ["p", "part", "part_", "part_00"]) {
      assert.equal(shouldSyncDraft({ ...typing, participantId: partial }, "/session-info"), false);
      assert.equal(shouldSyncDraft({ ...typing, participantId: partial }, "/step1"), false);
    }
    const confirmed = { ...typing, participantId: "part_00", draftParticipantId: "part_00" };
    assert.equal(shouldSyncDraft(confirmed, "/session-info"), true);
    assert.equal(shouldSyncDraft(confirmed, "/sociodemographic"), true);
    assert.equal(shouldSyncDraft({ ...confirmed, participantId: "part_01" }, "/step1"), false);
    assert.equal(shouldSyncDraft({ ...confirmed, sessionCompleted: true }, "/step4"), false);
  });
  test("l'ID confermato non entra nel payload e la ripresa dal cloud lo conferma", () => {
    assert.equal("draftParticipantId" in getDraftSnapshot(), false);
    useResearchStore.getState().resetSession();
    useResearchStore.getState().restoreDraft(parseDraftSnapshot(draft), "AKR-ABCDE-FGHJK-LMNPQ");
    assert.equal(useResearchStore.getState().draftParticipantId, "participant-test");
    useResearchStore.getState().resetSession();
  });
  test("il codice di ripresa non entra nel questionario serializzato", () => {
    assert.equal("resumeCode" in getDraftSnapshot(), false);
  });
});
