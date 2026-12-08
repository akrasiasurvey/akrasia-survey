import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { getMaxUnlockedLevel, STEP_META } from "./stepGating";
import { DIMENSIONS, useResearchStore } from "../store/research";

const session = {
  consent: true, participantId: "test", draftParticipantId: "test", context: "home", contextCustom: "",
  positions: [], continuumTouched: [], narrativesSeen: 0,
};

describe("Avanzamento con almeno una voce, senza vincoli per sezione", () => {
  test("zero voci mantiene bloccato lo Step 2", () => {
    assert.equal(getMaxUnlockedLevel(session), 3);
  });
  test("una sola voce consente lo Step 2, ma richiede il continuum", () => {
    assert.equal(getMaxUnlockedLevel({ ...session, positions: [{ id: "one" }] }), 4);
  });
  test("nessun limite massimo di voci", () => {
    assert.equal(getMaxUnlockedLevel({ ...session, positions: Array.from({ length: 100 }, (_, i) => ({ id: String(i) })) }), 4);
  });
  test("lo Step 3 richiede il posizionamento di tutte le voci inserite", () => {
    const voices = { ...session, positions: [{ id: "one" }, { id: "two" }] };
    assert.equal(getMaxUnlockedLevel({ ...voices, continuumTouched: ["one"] }), 4);
    assert.equal(getMaxUnlockedLevel({ ...voices, continuumTouched: ["one", "two"] }), 5);
  });
  test("resta obbligatoria la visione delle dieci affermazioni", () => {
    const mapped = { ...session, positions: [{ id: "one" }], continuumTouched: ["one"] };
    assert.equal(getMaxUnlockedLevel({ ...mapped, narrativesSeen: 8 }), 5);
    assert.equal(getMaxUnlockedLevel({ ...mapped, narrativesSeen: 9 }), 6);
  });
  test("l'importanza assegna i raggi della scala alla mappa", () => {
    useResearchStore.getState().resetSession();
    for (const dim of DIMENSIONS) {
      useResearchStore.getState().addPosition({ label: dim.label, belonging: "internal", dimension: dim.key, radius: dim.radius });
    }
    assert.deepEqual(useResearchStore.getState().positions.map((p) => p.radius), [6, 10, 16, 22, 28, 34, 42]);
    const first = useResearchStore.getState().positions[0];
    assert.ok(first);
    useResearchStore.getState().updatePositionDimension(first.id, "centrale");
    assert.equal(useResearchStore.getState().positions[0]?.radius, 42);
  });
  test("senza conferma dell'ID in Info Sessione i passaggi successivi restano bloccati", () => {
    assert.equal(getMaxUnlockedLevel({ ...session, draftParticipantId: "" }), 1);
    assert.equal(getMaxUnlockedLevel({ ...session, participantId: "test-2" }), 1);
    assert.equal(getMaxUnlockedLevel({ ...session, participantId: " test " }), 3);
  });
  test("dopo la conferma l'ID non può più cambiare; una nuova sessione lo sblocca", () => {
    const store = useResearchStore.getState();
    store.resetSession();
    store.setParticipantId("part_00");
    useResearchStore.getState().confirmDraftParticipantId();
    useResearchStore.getState().setParticipantId("part_01");
    assert.equal(useResearchStore.getState().participantId, "part_00");
    assert.equal(useResearchStore.getState().draftParticipantId, "part_00");
    useResearchStore.getState().resetSession();
    useResearchStore.getState().setParticipantId("altro");
    assert.equal(useResearchStore.getState().participantId, "altro");
    useResearchStore.getState().resetSession();
  });
  test("le domande sociodemografiche sono facoltative: Info Sessione sblocca sezione e Step 1", () => {
    assert.equal(getMaxUnlockedLevel({ ...session, participantId: "" }), 1);
    assert.equal(STEP_META[2]?.to, "/sociodemographic");
    assert.equal(STEP_META[3]?.to, "/step1");
    assert.equal(getMaxUnlockedLevel(session), 3);
  });
  test("le risposte sociodemografiche restano nella sessione archiviata, separate dagli step", () => {
    useResearchStore.getState().resetSession();
    useResearchStore.setState({ participantId: "socio-test", context: "home", consent: true, archivedProfiles: [] });
    useResearchStore.getState().setSociodemographicAnswer("age_range", "30–34");
    useResearchStore.getState().archiveAndComplete();
    const archived = useResearchStore.getState().archivedProfiles[0];
    assert.equal(archived?.sociodemographic_data?.age_range, "30–34");
    assert.equal(archived?.sociodemographic_data?.gender, "");
    useResearchStore.getState().resetSession();
    assert.equal(useResearchStore.getState().sociodemographic_data.age_range, "");
  });
  test("anche una mappa vuota viene archiviata", () => {
    useResearchStore.getState().resetSession();
    useResearchStore.setState({ participantId: "empty-test", context: "home", consent: true, archivedProfiles: [] });
    useResearchStore.getState().archiveAndComplete();
    assert.equal(useResearchStore.getState().sessionCompleted, true);
    assert.deepEqual(useResearchStore.getState().archivedProfiles[0]?.positions, []);
  });
  test("dopo il reset lo stesso browser può archiviare una seconda sessione", () => {
    const store = useResearchStore.getState();
    store.resetSession();
    useResearchStore.setState({ participantId: "first", context: "home", consent: true, archivedProfiles: [] });
    useResearchStore.getState().archiveAndComplete();
    useResearchStore.getState().resetSession();
    useResearchStore.setState({ participantId: "second", context: "home", consent: true });
    useResearchStore.getState().archiveAndComplete();
    const state = useResearchStore.getState();
    assert.equal(state.sessionCompleted, true);
    assert.deepEqual(state.archivedProfiles.map((p) => p.participantId).sort(), ["first", "second"]);
    assert.equal(state.resumeCode, "");
  });
});