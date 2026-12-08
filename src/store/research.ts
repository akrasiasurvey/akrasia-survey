import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  emptySociodemographicData,
  type SociodemographicData,
  type SociodemographicKey,
} from "@/lib/sociodemographic";

export type Belonging = "internal" | "external";

export const DIMENSIONS = [
  { key: "minima", label: "Minima", radius: 6 },
  { key: "marginale", label: "Marginale", radius: 10 },
  { key: "secondaria", label: "Secondaria", radius: 16 },
  { key: "intermedia", label: "Intermedia", radius: 22 },
  { key: "importante", label: "Importante", radius: 28 },
  { key: "primaria", label: "Primaria", radius: 34 },
  { key: "centrale", label: "Centrale", radius: 42 },
] as const;

export type DimensionKey = (typeof DIMENSIONS)[number]["key"];

export interface IPosition {
  id: string;
  label: string;
  belonging: Belonging;
  dimension: DimensionKey;
  radius: number;
}

export type Context =
  | "home"
  | "workplace"
  | "workplace_common"
  | "other";

export const CONTEXT_LABEL: Record<Context, string> = {
  home: "Casa",
  workplace: "Ufficio",
  workplace_common: "Spazio comune",
  other: "Altro / Personalizzato",
};

/**
 * Restituisce l'etichetta del contesto ecologico da mostrare nella dashboard.
 * Per il tipo "other" utilizza il testo libero digitato dal partecipante.
 */
export function contextLabel(c: Context | "", custom?: string): string {
  if (!c) return "—";
  if (c === "other") return (custom && custom.trim()) || CONTEXT_LABEL.other;
  return CONTEXT_LABEL[c];
}

export const PERFORMATIVE_NARRATIVES = [
  "La produttività, l’efficienza e i risultati misurabili definiscono il tuo valore.",
  "Devi ottimizzare costantemente la gestione del tuo tempo e delle tue energie.",
  "Fermarsi o fallire significa rimanere indietro per colpa propria.",
  "Devi dimostrare costante resilienza e controllo delle emozioni.",
  "La competizione e la spinta individuale sono il motore della crescita.",
] as const;

export const PROTECTIVE_NARRATIVES = [
  "Il valore di un'esperienza non si misura dai risultati quantificabili.",
  "La salute psicofisica e il riposo sono prioritari rispetto alla performance.",
  "Lo status o l'insuccesso professionale non definisce chi sei.",
  "È fondamentale accettare la vulnerabilità e porre limiti tra vita privata e lavoro.",
  "Le relazioni e il benessere collettivo contano più del successo individuale.",
] as const;

/**
 * Elenco canonico delle 10 affermazioni (ordine stabile, usato per calcoli,
 * mappa delle narrazioni e dashboard). L'ordine di presentazione allo Step 3
 * viene invece randomizzato per ogni sessione.
 */
export const ALL_NARRATIVES: readonly string[] = [
  ...PERFORMATIVE_NARRATIVES,
  ...PROTECTIVE_NARRATIVES,
];

/** @deprecated usa ALL_NARRATIVES (ordine canonico) o narrativeOrder (ordine mostrato). */
export const NARRATIVES_SHUFFLED: readonly string[] = ALL_NARRATIVES;

/** Fisher-Yates: ordine di presentazione casuale, diverso per ogni partecipante. */
export function shuffleNarratives(): string[] {
  const arr = [...ALL_NARRATIVES];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function narrativeDomain(
  n: string,
): "performative" | "protective" | "unknown" {
  if ((PERFORMATIVE_NARRATIVES as readonly string[]).includes(n))
    return "performative";
  if ((PROTECTIVE_NARRATIVES as readonly string[]).includes(n))
    return "protective";
  return "unknown";
}

export interface ContinuumEntry {
  value: number;
  narratives: string[];
}

export type ScenarioId = "s1" | "s2" | "s3";

/**
 * Reazione di una voce a un'affermazione diffusa (Step 3): la voce può
 * adottare la frase, subirla oppure rifiutarla.
 */
export type ColonizationMode = "adotta" | "subisce" | "rifiuta";

export const COLONIZATION_OPTIONS: readonly {
  key: ColonizationMode;
  label: string;
  description: string;
}[] = [
  {
    key: "adotta",
    label: "La adotta",
    description:
      "La riconosce e la fa propria. La considera valida e la utilizza come criterio per orientare il proprio modo di pensare o agire.",
  },
  {
    key: "subisce",
    label: "La subisce",
    description:
      "Ne avverte la pressione. Sente di doverla rispettare oppure prova disagio, senso di colpa o inadeguatezza quando non riesce a farlo.",
  },
  {
    key: "rifiuta",
    label: "La rifiuta",
    description:
      "Prende le distanze da essa. Non la riconosce come valida e tende a contestarla o a opporsi.",
  },
];

export const COLONIZATION_BADGE: Record<ColonizationMode, string> = {
  adotta: "Adotta",
  subisce: "Subisce",
  rifiuta: "Rifiuta",
};

export interface ScenarioEntry {
  openResponse: string;
  locked: boolean;
  emotionalResponse: string;
  winningVoiceIds: string[];
  losingVoiceIds: string[];
}

export interface ScenarioDef {
  id: ScenarioId;
  title: string;
  theme: string;
  text: string;
}

export const SCENARIOS: readonly ScenarioDef[] = [
  {
    id: "s1",
    title: "Scenario 1 — Il fine settimana",
    theme: "Tempo relazionale vs. dedizione lavorativa, riconoscimento professionale",
    text:
      "Dopo settimane di lavoro molto intenso, in cui non hai avuto modo di trascorrere molto tempo in famiglia, finalmente arriva venerdì e la sera stessa partirai per il fine settimana fuori porta che avevi promesso al tuo partner. Ne parlate da tempo e siete entrambi felici di avere un momento di tranquillità in cui non dover pensare agli impegni della settimana. Appena prima di lasciare l’ufficio, però, ricevi una comunicazione dal tuo capo: ti offre la possibilità di occuparti delle pratiche per un cliente di rilievo, un compito importante ma che deve essere portato a termine tassativamente entro lunedì. Sai che accettare la proposta ti richiederebbe qualche ora di lavoro extra, straordinari pagati che ti farebbero comodo, e ti permetterebbe di dimostrare il tuo valore, ma sei consapevole che ciò significherebbe rimandare la gita tanto attesa.",
  },
  {
    id: "s2",
    title: "Scenario 2 — La malattia",
    theme: "Abnegazione psicofisica, competitività, immagine di produttività",
    text:
      "Sul posto di lavoro è un periodo molto teso a causa di possibili ridimensionamenti e promozioni nel prossimo trimestre. Sei tornato sul posto di lavoro da appena qualche giorno dopo quasi una settimana di assenza per malattia a causa di un virus influenzale che ti ha costretto a letto. Una mattina, ti svegli con una forte sensazione di malessere; hai la febbre alta ed una forte emicrania. Sembra essere una ricaduta che dovresti contenere per evitare di stare peggio. In ufficio, però, c’è aria di competizione per ottenere la promozione ed evitare il ridimensionamento e temi che la tua seconda richiesta di malattia nel giro di poche settimane possa alimentare voci tra i colleghi circa il tuo impegno e la tua produttività ed influenzare la decisione.",
  },
  {
    id: "s3",
    title: "Scenario 3 — Le clausole",
    theme: "Interesse economico, produttività come scopo supremo, etica relazionale",
    text:
      "Sei incaricato di gestire la trattativa per un importante contratto di consulenza. Ti accorgi che, applicando in modo estremamente rigido ma lecito e legale le clausole, potresti far guadagnare alla tua azienda il 15% in più di quanto preventivato, a spese però del cliente, un’azienda a gestione familiare per la quale costituirebbe un danno economico considerevole. Cerchi un confronto con il tuo capo, il quale ti ricorda quali sono gli obiettivi dell’azienda. Inoltre, sei consapevole che i tuoi KPI (punteggio di produttività personale) dipendono in larga misura dal valore di questo contratto.",
  },
];

interface ResearchState {
  consent: boolean;
  participantId: string;
  /** ID per cui la bozza cloud è stata creata con "Continua" o ripresa: finché è vuoto non viene salvata alcuna bozza. */
  draftParticipantId: string;
  resumeCode: string;
  context: Context | "";
  contextCustom: string;
  sociodemographic_data: SociodemographicData;
  startedAt: number | null;
  endedAt: number | null;
  positions: IPosition[];
  continuum: Record<string, ContinuumEntry>;
  narrativeColonization: Record<string, Record<string, ColonizationMode>>;
  scenarios: Record<ScenarioId, ScenarioEntry>;
  interviews: Record<string, InterviewData>;
  clinicalNotes: Record<string, Partial<Record<ScenarioId, string>>>;
  archivedProfiles: Profile[];
  sessionCompleted: boolean;
  continuumTouched: string[];
  narrativesSeen: number;
  narrativeOrder: string[];
  setConsent: (v: boolean) => void;
  setParticipantId: (v: string) => void;
  setResumeCode: (v: string) => void;
  confirmDraftParticipantId: () => void;
  restoreDraft: (draft: DraftSnapshot, resumeCode: string) => void;
  mergeResearcherMaterial: (
    participantId: string,
    material: ResearcherMaterial,
  ) => void;
  setContext: (v: Context) => void;
  setContextCustom: (v: string) => void;
  setSociodemographicAnswer: (key: SociodemographicKey, value: string) => void;
  startSession: () => void;
  endSession: () => void;
  archiveAndComplete: () => void;
  removeArchivedProfile: (participantId: string) => void;
  resetSession: () => void;
  isUsernameTaken: (name: string) => boolean;
  addPosition: (p: Omit<IPosition, "id">) => void;
  removePosition: (id: string) => void;
  updatePositionDimension: (id: string, dimension: DimensionKey) => void;
  setContinuumValue: (id: string, value: number) => void;
  setColonization: (
    narrative: string,
    positionId: string,
    mode: ColonizationMode | null,
  ) => void;
  markNarrativeSeen: (index: number) => void;
  ensureNarrativeOrder: () => void;
  setScenarioResponse: (id: ScenarioId, text: string) => void;
  lockScenarioResponse: (id: ScenarioId) => void;
  setScenarioEmotion: (id: ScenarioId, text: string) => void;
  toggleScenarioVoice: (
    id: ScenarioId,
    kind: "winning" | "losing",
    positionId: string,
  ) => void;
  setInterviewTranscript: (pid: string, transcript: string) => void;
  addAnnotation: (pid: string, ann: Omit<Annotation, "id">) => void;
  updateAnnotation: (pid: string, annId: string, note: string) => void;
  removeAnnotation: (pid: string, annId: string) => void;
  setClinicalNote: (pid: string, sid: ScenarioId, note: string) => void;
}

export interface Annotation {
  id: string;
  start: number;
  end: number;
  quote: string;
  note: string;
}

export interface InterviewData {
  transcript: string;
  annotations: Annotation[];
}

export interface DraftSnapshot {
  consent: boolean;
  participantId: string;
  context: Context | "";
  contextCustom: string;
  sociodemographic_data: SociodemographicData;
  startedAt: number | null;
  endedAt: number | null;
  positions: IPosition[];
  continuum: Record<string, ContinuumEntry>;
  narrativeColonization: Record<string, Record<string, ColonizationMode>>;
  scenarios: Record<ScenarioId, ScenarioEntry>;
  continuumTouched: string[];
  narrativesSeen: number;
  narrativeOrder: string[];
}

export interface ResearcherMaterial {
  interview: InterviewData;
  clinicalNotes: Partial<Record<ScenarioId, string>>;
}

export interface Profile {
  participantId: string;
  context: Context;
  contextCustom?: string;
  /** Assente nelle sessioni raccolte prima dell'introduzione della sezione. */
  sociodemographic_data?: SociodemographicData;
  startedAt: number;
  endedAt?: number;
  positions: IPosition[];
  continuum: Record<string, ContinuumEntry>;
  narrativeColonization: Record<string, Record<string, ColonizationMode>>;
  scenarios: Record<ScenarioId, ScenarioEntry>;
  demo?: boolean;
}

export const NEOLIB_LEXICON: readonly string[] = [
  "performance",
  "performante",
  "performativo",
  "ottimizzazione",
  "ottimizzare",
  "ottimizzato",
  "rendimento",
  "efficienza",
  "efficiente",
  "investimento",
  "investire",
  "tempo perso",
  "produttività",
  "produttivo",
  "capitale",
  "kpi",
  "risultati",
  "target",
  "obiettivi",
  "profitto",
  "competitività",
  "competitivo",
  "mercato",
];

export const RATIONALIST_LEXICON: readonly string[] = [
  "logico",
  "logica",
  "coerente",
  "coerenza",
  "oggettivo",
  "oggettività",
  "pianificato",
  "pianificazione",
  "calcolato",
  "calcolare",
  "giustificato",
  "giustificazione",
  "razionale",
  "razionalità",
  "metodo",
  "metodico",
  "sistematico",
  "analisi",
  "analitico",
];

const emptyScenario = (): ScenarioEntry => ({
  openResponse: "",
  locked: false,
  emotionalResponse: "",
  winningVoiceIds: [],
  losingVoiceIds: [],
});

const noopStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

export const useResearchStore = create<ResearchState>()(
  persist(
    (set, get) => ({
  consent: false,
  participantId: "",
  draftParticipantId: "",
  resumeCode: "",
  context: "",
  contextCustom: "",
  sociodemographic_data: emptySociodemographicData(),
  startedAt: null,
  endedAt: null,
  positions: [],
  continuum: {},
  narrativeColonization: {},
  scenarios: {
    s1: emptyScenario(),
    s2: emptyScenario(),
    s3: emptyScenario(),
  },
  interviews: {},
  clinicalNotes: {},
  archivedProfiles: [],
  sessionCompleted: false,
  continuumTouched: [],
  narrativesSeen: 0,
  narrativeOrder: [],
  setConsent: (v) => set({ consent: v }),
  // Dopo la conferma l'ID resta bloccato: una modifica creerebbe una seconda bozza.
  setParticipantId: (v) =>
    set((s) => (s.draftParticipantId ? {} : { participantId: v })),
  setResumeCode: (v) => set({ resumeCode: v }),
  confirmDraftParticipantId: () =>
    set((s) => ({ draftParticipantId: s.participantId.trim() })),
  restoreDraft: (draft, resumeCode) =>
    set({
      ...draft,
      draftParticipantId: draft.participantId.trim(),
      resumeCode,
      sessionCompleted: false,
    }),
  mergeResearcherMaterial: (participantId, material) =>
    set((s) => ({
      interviews: {
        ...s.interviews,
        [participantId]: material.interview,
      },
      clinicalNotes: {
        ...s.clinicalNotes,
        [participantId]: material.clinicalNotes,
      },
    })),
  setContext: (v) => set({ context: v }),
  setContextCustom: (v) => set({ contextCustom: v }),
  setSociodemographicAnswer: (key, value) =>
    set((s) => ({
      sociodemographic_data: { ...s.sociodemographic_data, [key]: value },
    })),
  startSession: () => set((s) => ({ startedAt: s.startedAt ?? Date.now() })),
  endSession: () => set((s) => ({ endedAt: s.endedAt ?? Date.now() })),
  archiveAndComplete: () =>
    set((s) => {
      if (
        !s.participantId ||
        !s.context
      ) {
        return {};
      }
      const endedAt = s.endedAt ?? Date.now();
      const profile: Profile = {
        participantId: s.participantId,
        context: s.context as Context,
        contextCustom: s.contextCustom,
        sociodemographic_data: s.sociodemographic_data,
        startedAt: s.startedAt ?? endedAt,
        endedAt,
        positions: s.positions,
        continuum: s.continuum,
        narrativeColonization: s.narrativeColonization,
        scenarios: s.scenarios,
        demo: false,
      };
      const existingIdx = s.archivedProfiles.findIndex(
        (p) => p.participantId === profile.participantId,
      );
      const nextArchive = [...s.archivedProfiles];
      if (existingIdx >= 0) nextArchive[existingIdx] = profile;
      else nextArchive.unshift(profile);
      return {
        archivedProfiles: nextArchive,
        sessionCompleted: true,
        endedAt,
      };
    }),
  removeArchivedProfile: (participantId) =>
    set((s) => ({
      archivedProfiles: s.archivedProfiles.filter(
        (p) => p.participantId !== participantId,
      ),
    })),
  resetSession: () =>
    set(() => ({
      consent: false,
      participantId: "",
      draftParticipantId: "",
      resumeCode: "",
      context: "",
      contextCustom: "",
      sociodemographic_data: emptySociodemographicData(),
      startedAt: null,
      endedAt: null,
      positions: [],
      continuum: {},
      narrativeColonization: {},
      scenarios: {
        s1: emptyScenario(),
        s2: emptyScenario(),
        s3: emptyScenario(),
      },
      sessionCompleted: false,
      continuumTouched: [],
      narrativesSeen: 0,
      narrativeOrder: shuffleNarratives(),
    })),
  isUsernameTaken: (name) => {
    const n = name.trim().toLowerCase();
    if (!n) return false;
    return get().archivedProfiles.some(
      (p) => p.participantId.trim().toLowerCase() === n,
    );
  },
  addPosition: (p) =>
    set((s) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      return {
        positions: [...s.positions, { ...p, id }],
        continuum: { ...s.continuum, [id]: { value: 50, narratives: [] } },
      };
    }),
  updatePositionDimension: (id, dimension) =>
    set((s) => ({
      positions: s.positions.map((p) =>
        p.id === id
          ? {
              ...p,
              dimension,
              radius:
                DIMENSIONS.find((d) => d.key === dimension)?.radius ??
                p.radius,
            }
          : p,
      ),
    })),
  removePosition: (id) =>
    set((s) => {
      const { [id]: _, ...rest } = s.continuum;
      const nc: Record<string, Record<string, ColonizationMode>> = {};
      for (const [k, modes] of Object.entries(s.narrativeColonization)) {
        const { [id]: _removed, ...others } = modes;
        nc[k] = others;
      }
      const scenarios = { ...s.scenarios };
      (Object.keys(scenarios) as ScenarioId[]).forEach((sid) => {
        scenarios[sid] = {
          ...scenarios[sid],
          winningVoiceIds: scenarios[sid].winningVoiceIds.filter(
            (x) => x !== id,
          ),
          losingVoiceIds: scenarios[sid].losingVoiceIds.filter(
            (x) => x !== id,
          ),
        };
      });
      return {
        positions: s.positions.filter((x) => x.id !== id),
        continuum: rest,
        narrativeColonization: nc,
        scenarios,
        continuumTouched: s.continuumTouched.filter((x) => x !== id),
      };
    }),
  setContinuumValue: (id, value) =>
    set((s) => ({
      continuum: {
        ...s.continuum,
        [id]: { value, narratives: s.continuum[id]?.narratives ?? [] },
      },
      continuumTouched: s.continuumTouched.includes(id)
        ? s.continuumTouched
        : [...s.continuumTouched, id],
    })),
  setColonization: (narrative, positionId, mode) =>
    set((s) => {
      const current = { ...(s.narrativeColonization[narrative] ?? {}) };
      if (mode === null) delete current[positionId];
      else current[positionId] = mode;
      return {
        narrativeColonization: {
          ...s.narrativeColonization,
          [narrative]: current,
        },
      };
    }),
  markNarrativeSeen: (index) =>
    set((s) => ({
      narrativesSeen: Math.max(s.narrativesSeen ?? 0, index),
    })),
  ensureNarrativeOrder: () =>
    set((s) => {
      const cur = s.narrativeOrder ?? [];
      const valid =
        cur.length === ALL_NARRATIVES.length &&
        ALL_NARRATIVES.every((n) => cur.includes(n));
      return valid ? {} : { narrativeOrder: shuffleNarratives() };
    }),
  setScenarioResponse: (id, text) =>
    set((s) => {
      if (s.scenarios[id].locked) return {};
      return {
        scenarios: {
          ...s.scenarios,
          [id]: { ...s.scenarios[id], openResponse: text },
        },
      };
    }),
  lockScenarioResponse: (id) =>
    set((s) => ({
      scenarios: { ...s.scenarios, [id]: { ...s.scenarios[id], locked: true } },
    })),
  setScenarioEmotion: (id, text) =>
    set((s) => ({
      scenarios: {
        ...s.scenarios,
        [id]: { ...s.scenarios[id], emotionalResponse: text },
      },
    })),
  toggleScenarioVoice: (id, kind, positionId) =>
    set((s) => {
      const entry = s.scenarios[id];
      const key = kind === "winning" ? "winningVoiceIds" : "losingVoiceIds";
      const list = entry[key];
      const has = list.includes(positionId);
      return {
        scenarios: {
          ...s.scenarios,
          [id]: {
            ...entry,
            [key]: has
              ? list.filter((x) => x !== positionId)
              : [...list, positionId],
          },
        },
      };
    }),
  setInterviewTranscript: (pid, transcript) =>
    set((s) => {
      const prev = s.interviews[pid] ?? { transcript: "", annotations: [] };
      return {
        interviews: {
          ...s.interviews,
          [pid]: { ...prev, transcript },
        },
      };
    }),
  addAnnotation: (pid, ann) =>
    set((s) => {
      const prev = s.interviews[pid] ?? { transcript: "", annotations: [] };
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      return {
        interviews: {
          ...s.interviews,
          [pid]: {
            ...prev,
            annotations: [...prev.annotations, { ...ann, id }],
          },
        },
      };
    }),
  updateAnnotation: (pid, annId, note) =>
    set((s) => {
      const prev = s.interviews[pid];
      if (!prev) return {};
      return {
        interviews: {
          ...s.interviews,
          [pid]: {
            ...prev,
            annotations: prev.annotations.map((a) =>
              a.id === annId ? { ...a, note } : a,
            ),
          },
        },
      };
    }),
  removeAnnotation: (pid, annId) =>
    set((s) => {
      const prev = s.interviews[pid];
      if (!prev) return {};
      return {
        interviews: {
          ...s.interviews,
          [pid]: {
            ...prev,
            annotations: prev.annotations.filter((a) => a.id !== annId),
          },
        },
      };
    }),
  setClinicalNote: (pid, sid, note) =>
    set((s) => {
      const prev = s.clinicalNotes[pid] ?? {};
      return {
        clinicalNotes: {
          ...s.clinicalNotes,
          [pid]: { ...prev, [sid]: note },
        },
      };
    }),
}),
    {
      name: "akrasia-survey-v1",
      storage: createJSONStorage(() =>
        typeof window !== "undefined" ? window.localStorage : noopStorage,
      ),
      version: 5,
      migrate: (persisted) => {
        // Migrazione non distruttiva: conserva le risposte compatibili e
        // completa soltanto i campi assenti nelle versioni precedenti.
        const s = (persisted ?? {}) as Record<string, unknown>;
        const previousScenarios = (s.scenarios ?? {}) as Partial<
          Record<ScenarioId, Partial<ScenarioEntry>>
        >;
        return {
          ...s,
          resumeCode: typeof s.resumeCode === "string" ? s.resumeCode : "",
          // Sessioni avviate prima del blocco dell'ID: la bozza esiste già se la
          // compilazione era stata avviata (startedAt impostato da "Continua").
          draftParticipantId:
            typeof s.draftParticipantId === "string"
              ? s.draftParticipantId
              : typeof s.startedAt === "number" && typeof s.participantId === "string"
                ? s.participantId.trim()
                : "",
          narrativeColonization: s.narrativeColonization ?? {},
          narrativesSeen:
            typeof s.narrativesSeen === "number" ? s.narrativesSeen : 0,
          scenarios: Object.fromEntries(
            SCENARIOS.map(({ id }) => [
              id,
              { ...emptyScenario(), ...previousScenarios[id] },
            ]),
          ),
        } as never;
      },
    },
  ),
);
