import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import {
  deleteProfileRemote,
  fetchProfilesRemote,
  saveProfileRemote,
} from "./sessionsRepo";
import type { Profile } from "../store/research";

type RecordedRequest = {
  url: string;
  method: string;
  body: string;
};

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

describe("Accesso protetto alle sessioni di ricerca", () => {
  test("la lettura richiede la password tramite la funzione protetta", async (t) => {
    const requests: RecordedRequest[] = [];
    t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      recordRequest(requests, input, init);
      return Response.json([
        {
          participant_id: "participant-test",
          context: "home",
          context_custom: "",
          started_at: "2026-01-01T10:00:00.000Z",
          ended_at: "2026-01-01T10:20:00.000Z",
          payload: {},
        },
      ]);
    });

    const profiles = await fetchProfilesRemote("password-di-prova");

    assert.equal(profiles[0]?.participantId, "participant-test");
    assert.equal(requests.length, 1);
    assert.match(requests[0]?.url ?? "", /\/rpc\/researcher_list_sessions$/);
    assert.deepEqual(JSON.parse(requests[0]?.body ?? "{}"), {
      p_password: "password-di-prova",
    });
  });

  test("la cancellazione richiede password e identificativo alla funzione protetta", async (t) => {
    const requests: RecordedRequest[] = [];
    t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      recordRequest(requests, input, init);
      return Response.json(1);
    });

    const deleted = await deleteProfileRemote("participant-test", "password-di-prova");

    assert.equal(deleted, 1);
    assert.equal(requests.length, 1);
    assert.match(requests[0]?.url ?? "", /\/rpc\/researcher_delete_session$/);
    assert.deepEqual(JSON.parse(requests[0]?.body ?? "{}"), {
      p_password: "password-di-prova",
      p_participant_id: "participant-test",
    });
  });

  test("l'invio del questionario completato resta un inserimento anonimo", async (t) => {
    const requests: RecordedRequest[] = [];
    t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      recordRequest(requests, input, init);
      return new Response(null, { status: 201 });
    });

    await saveProfileRemote({
      participantId: "participant-test",
      context: "home",
      contextCustom: "",
      startedAt: Date.parse("2026-01-01T10:00:00.000Z"),
      endedAt: Date.parse("2026-01-01T10:20:00.000Z"),
    } as Profile);

    assert.equal(requests.length, 1);
    assert.match(requests[0]?.url ?? "", /\/research_sessions$/);
    assert.equal(requests[0]?.method, "POST");
    assert.equal(
      JSON.parse(requests[0]?.body ?? "{}").participant_id,
      "participant-test",
    );
  });
});
