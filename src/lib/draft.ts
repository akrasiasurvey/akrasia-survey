import {
  ALL_NARRATIVES,
  COLONIZATION_OPTIONS,
  SCENARIOS,
  useResearchStore,
  type ColonizationMode,
  type Context,
  type DraftSnapshot,
  type IPosition,
  type Profile,
  type ScenarioEntry,
  type ScenarioId,
} from "@/store/research";
import { parseSociodemographicData } from "@/lib/sociodemographic";

export const DRAFT_STEPS = [
  "/session-info",
  "/sociodemographic",
  "/step1",
  "/step2",
  "/step3",
  "/step4",
] as const;

export type DraftStep = (typeof DRAFT_STEPS)[number];

export function isDraftStep(value: string): value is DraftStep {
  return (DRAFT_STEPS as readonly string[]).includes(value);
}

/**
 * Il database accetta come passaggio corrente soltanto i passaggi storici:
 * la sezione sociodemografica viene registrata come "/session-info" e il
 * passaggio esatto viaggia nel payload della bozza (campo `resumeStep`).
 */
export function cloudStepFor(step: string): string {
  return step === "/sociodemographic" ? "/session-info" : step;
}

/** Passaggio da cui riprendere: quello esatto nel payload, se coerente con il database. */
export function resolveResumeStep(currentStep: string, payload: unknown): string {
  const stored = record(payload).resumeStep;
  return typeof stored === "string" &&
    isDraftStep(stored) &&
    cloudStepFor(stored) === currentStep
    ? stored
    : currentStep;
}

/**
 * La bozza viene sincronizzata soltanto per l'ID confermato con "Continua" in
 * Info Sessione (o ripreso dal cloud): la digitazione dell'ID non crea bozze.
 */
export function shouldSyncDraft(
  state: {
    consent: boolean;
    participantId: string;
    draftParticipantId: string;
    context: string;
    resumeCode: string;
    sessionCompleted: boolean;
  },
  routePath: string,
): boolean {
  const id = state.participantId.trim();
  return (
    isDraftStep(routePath) &&
    state.consent &&
    id.length > 0 &&
    state.draftParticipantId === id &&
    Boolean(state.context) &&
    Boolean(state.resumeCode) &&
    !state.sessionCompleted
  );
}

/** Codice segreto ad alta entropia: non viene mai incluso nel payload salvato. */
export function generateResumeCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(15);
  crypto.getRandomValues(bytes);
  const raw = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
  return `AKR-${raw.slice(0, 5)}-${raw.slice(5, 10)}-${raw.slice(10, 15)}`;
}

export function getDraftSnapshot(): DraftSnapshot {
  const s = useResearchStore.getState();
  return {
    consent: s.consent,
    participantId: s.participantId.trim(),
    context: s.context,
    contextCustom: s.contextCustom,
    sociodemographic_data: s.sociodemographic_data,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    positions: s.positions,
    continuum: s.continuum,
    narrativeColonization: s.narrativeColonization,
    scenarios: s.scenarios,
    continuumTouched: s.continuumTouched,
    narrativesSeen: s.narrativesSeen,
    narrativeOrder: s.narrativeOrder,
  };
}

export function getCurrentProfile(): Profile | null {
  const s = useResearchStore.getState();
  if (!s.participantId.trim() || !s.context) return null;
  const startedAt = s.startedAt ?? Date.now();
  return {
    participantId: s.participantId.trim(),
    context: s.context,
    contextCustom: s.contextCustom,
    sociodemographic_data: s.sociodemographic_data,
    startedAt,
    endedAt: Math.max(s.endedAt ?? Date.now(), startedAt),
    positions: s.positions,
    continuum: s.continuum,
    narrativeColonization: s.narrativeColonization,
    scenarios: s.scenarios,
    demo: false,
  };
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function nullableTime(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parsePositions(value: unknown): IPosition[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const p = record(item);
    if (
      typeof p.id !== "string" ||
      typeof p.label !== "string" ||
      (p.belonging !== "internal" && p.belonging !== "external") ||
      typeof p.dimension !== "string" ||
      typeof p.radius !== "number"
    ) {
      return [];
    }
    return [p as unknown as IPosition];
  });
}

function parseScenario(value: unknown): ScenarioEntry {
  const entry = record(value);
  return {
    openResponse: text(entry.openResponse),
    locked: entry.locked === true,
    emotionalResponse: text(entry.emotionalResponse),
    winningVoiceIds: Array.isArray(entry.winningVoiceIds)
      ? entry.winningVoiceIds.filter((id): id is string => typeof id === "string")
      : [],
    losingVoiceIds: Array.isArray(entry.losingVoiceIds)
      ? entry.losingVoiceIds.filter((id): id is string => typeof id === "string")
      : [],
  };
}

/** Normalizza i dati letti dal cloud prima di renderli nelle schermate. */
export function parseDraftSnapshot(input: unknown): DraftSnapshot {
  const value = record(input);
  const rawColonization = record(value.narrativeColonization);
  const modes = new Set(COLONIZATION_OPTIONS.map((option) => option.key));
  const narrativeColonization: DraftSnapshot["narrativeColonization"] = {};
  for (const [narrative, rawModes] of Object.entries(rawColonization)) {
    const validModes: Record<string, ColonizationMode> = {};
    for (const [positionId, mode] of Object.entries(record(rawModes))) {
      if (typeof mode === "string" && modes.has(mode as ColonizationMode)) {
        validModes[positionId] = mode as ColonizationMode;
      }
    }
    narrativeColonization[narrative] = validModes;
  }

  const rawScenarios = record(value.scenarios);
  const scenarios = Object.fromEntries(
    SCENARIOS.map(({ id }) => [id, parseScenario(rawScenarios[id])]),
  ) as Record<ScenarioId, ScenarioEntry>;

  const order = Array.isArray(value.narrativeOrder)
    ? value.narrativeOrder.filter((n): n is string => typeof n === "string")
    : [];
  const validOrder =
    order.length === ALL_NARRATIVES.length &&
    ALL_NARRATIVES.every((narrative) => order.includes(narrative));

  return {
    consent: value.consent === true,
    participantId: text(value.participantId),
    context: ["home", "workplace", "workplace_common", "other"].includes(
      text(value.context),
    )
      ? (text(value.context) as Context)
      : "",
    contextCustom: text(value.contextCustom),
    sociodemographic_data: parseSociodemographicData(value.sociodemographic_data),
    startedAt: nullableTime(value.startedAt),
    endedAt: nullableTime(value.endedAt),
    positions: parsePositions(value.positions),
    continuum: record(value.continuum) as DraftSnapshot["continuum"],
    narrativeColonization,
    scenarios,
    continuumTouched: Array.isArray(value.continuumTouched)
      ? value.continuumTouched.filter((id): id is string => typeof id === "string")
      : [],
    narrativesSeen:
      typeof value.narrativesSeen === "number" ? value.narrativesSeen : 0,
    narrativeOrder: validOrder ? order : [],
  };
}
