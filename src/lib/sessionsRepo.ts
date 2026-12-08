import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type {
  Context,
  DraftSnapshot,
  Profile,
  ResearcherMaterial,
} from "@/store/research";
import { cloudStepFor, resolveResumeStep } from "@/lib/draft";

/** Accesso alle sessioni concluse, bozze protette e materiali del ricercatore. */

type Row = {
  participant_id: string;
  context: string;
  context_custom: string | null;
  started_at: string;
  ended_at: string;
  payload: unknown;
};

function rowToProfile(r: Row): Profile {
  const p = (r.payload ?? {}) as Partial<Profile>;
  return {
    ...(p as Profile),
    participantId: r.participant_id,
    context: r.context as Context,
    contextCustom: r.context_custom ?? "",
    startedAt: new Date(r.started_at).getTime(),
    endedAt: new Date(r.ended_at).getTime(),
    demo: false,
  };
}

export async function checkParticipantIdAvailable(
  participantId: string,
  resumeCode?: string,
): Promise<boolean> {
  const { data, error } = await supabase.rpc(
    "research_participant_id_available",
    {
      p_participant_id: participantId.trim(),
      ...(resumeCode ? { p_resume_code: resumeCode } : {}),
    },
  );
  if (error) throw error;
  return data === true;
}

export async function saveDraftRemote(
  draft: DraftSnapshot,
  resumeCode: string,
  currentStep: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("research_save_draft", {
    p_participant_id: draft.participantId,
    p_resume_code: resumeCode,
    p_payload: { ...draft, resumeStep: currentStep } as unknown as Json,
    p_current_step: cloudStepFor(currentStep),
  });
  if (error) throw error;
  if (data === "submitted") throw new Error("Questa sessione è già stata inviata.");
}

export async function resumeDraftRemote(
  participantId: string,
  resumeCode: string,
): Promise<{ payload: unknown; currentStep: string }> {
  const { data, error } = await supabase.rpc("research_resume_draft", {
    p_participant_id: participantId.trim(),
    p_resume_code: resumeCode.trim(),
  });
  if (error) throw error;
  const row = data?.[0];
  if (!row) throw new Error("Bozza non trovata.");
  return {
    payload: row.payload,
    currentStep: resolveResumeStep(row.current_step, row.payload),
  };
}

/** L'invio è idempotente: un nuovo tentativo dopo una risposta persa non duplica la sessione. */
export async function saveProfileRemote(
  profile: Profile,
  resumeCode: string,
): Promise<void> {
  const startedAt = profile.startedAt ?? Date.now();
  const endedAt = Math.max(profile.endedAt ?? Date.now(), startedAt);
  const { data, error } = await supabase.rpc("research_submit_session", {
    p_participant_id: profile.participantId,
    p_resume_code: resumeCode,
    p_context: profile.context,
    p_context_custom: profile.contextCustom ?? "",
    p_started_at: new Date(startedAt).toISOString(),
    p_ended_at: new Date(endedAt).toISOString(),
    p_payload: profile as unknown as Json,
  });
  if (error) throw error;
  if (data !== true) throw new Error("Il database non ha confermato il salvataggio.");
}

export async function fetchProfilesRemote(password: string): Promise<Profile[]> {
  const { data, error } = await supabase.rpc("researcher_list_sessions", {
    p_password: password,
  });
  if (error) throw error;
  return (data ?? []).map((r) => rowToProfile(r as Row));
}

export async function deleteProfileRemote(
  participantId: string,
  password: string,
): Promise<number> {
  const { data, error } = await supabase.rpc("researcher_delete_session", {
    p_password: password,
    p_participant_id: participantId,
  });
  if (error) {
    console.error("[sessionsRepo] delete fallita", error);
    throw error;
  }
  return data ?? 0;
}

export async function fetchResearcherMaterialsRemote(
  password: string,
): Promise<Record<string, ResearcherMaterial>> {
  const { data, error } = await supabase.rpc(
    "researcher_list_session_materials",
    { p_password: password },
  );
  if (error) throw error;
  const materials: Record<string, ResearcherMaterial> = {};
  for (const row of data ?? []) {
    const payload = (row.payload ?? {}) as Partial<ResearcherMaterial>;
    materials[row.participant_id] = {
      interview: payload.interview ?? { transcript: "", annotations: [] },
      clinicalNotes: payload.clinicalNotes ?? {},
    };
  }
  return materials;
}

export async function saveResearcherMaterialRemote(
  participantId: string,
  material: ResearcherMaterial,
  password: string,
): Promise<void> {
  const { error } = await supabase.rpc("researcher_save_session_material", {
    p_password: password,
    p_participant_id: participantId,
    p_payload: material as unknown as Json,
  });
  if (error) throw error;
}
