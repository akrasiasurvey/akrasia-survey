import {
  ALL_NARRATIVES,
  COLONIZATION_BADGE,
  SCENARIOS,
  contextLabel,
  narrativeDomain,
  type Profile,
  type ResearcherMaterial,
} from "@/store/research";
import { SOCIODEMOGRAPHIC_QUESTIONS } from "@/lib/sociodemographic";

export type ExportMaterials = Record<string, ResearcherMaterial>;
export type TableRows = (string | number)[][];

const emptyMaterial: ResearcherMaterial = {
  interview: { transcript: "", annotations: [] },
  clinicalNotes: {},
};

function iso(timestamp: number | undefined): string {
  return timestamp ? new Date(timestamp).toISOString() : "";
}

function materialFor(
  materials: ExportMaterials,
  participantId: string,
): ResearcherMaterial {
  return materials[participantId] ?? emptyMaterial;
}

function voiceLabels(profile: Profile, ids: string[]): string {
  return ids
    .map((id) => profile.positions.find((position) => position.id === id)?.label)
    .filter((label): label is string => Boolean(label))
    .join(" | ");
}

export function buildSessionTable(
  profiles: Profile[],
  materials: ExportMaterials,
): TableRows {
  const scenarioColumns = SCENARIOS.flatMap((scenario) => [
    `${scenario.title} — Risposta aperta`,
    `${scenario.title} — Vissuto emotivo`,
    `${scenario.title} — Voci alleate vincenti`,
    `${scenario.title} — Voci contrarie sconfitte`,
    `${scenario.title} — Note ricercatore`,
  ]);
  return [
    [
      "ID Partecipante",
      "Contesto",
      ...SOCIODEMOGRAPHIC_QUESTIONS.map((question) => question.title),
      "Inizio",
      "Fine",
      "Durata (minuti)",
      "Numero voci",
      ...scenarioColumns,
      "Trascrizione intervista",
      "Numero annotazioni",
    ],
    ...profiles.map((profile) => {
      const material = materialFor(materials, profile.participantId);
      const scenarioValues = SCENARIOS.flatMap((scenario) => {
        const entry = profile.scenarios[scenario.id];
        return [
          entry?.openResponse ?? "",
          entry?.emotionalResponse ?? "",
          voiceLabels(profile, entry?.winningVoiceIds ?? []),
          voiceLabels(profile, entry?.losingVoiceIds ?? []),
          material.clinicalNotes[scenario.id] ?? "",
        ];
      });
      const endedAt = profile.endedAt ?? profile.startedAt;
      return [
        profile.participantId,
        contextLabel(profile.context, profile.contextCustom),
        ...SOCIODEMOGRAPHIC_QUESTIONS.map(
          (question) => profile.sociodemographic_data?.[question.key] ?? "",
        ),
        iso(profile.startedAt),
        iso(endedAt),
        Math.max(0, Math.round((endedAt - profile.startedAt) / 60000)),
        profile.positions.length,
        ...scenarioValues,
        material.interview.transcript,
        material.interview.annotations.length,
      ];
    }),
  ];
}

export function buildVoicesTable(profiles: Profile[]): TableRows {
  return [
    ["ID Partecipante", "ID voce", "Voce", "Tipo", "Centralità", "Valore scala (0-100)"],
    ...profiles.flatMap((profile) =>
      profile.positions.map((position) => [
        profile.participantId,
        position.id,
        position.label,
        position.belonging === "internal" ? "Interna" : "Esterna",
        position.dimension,
        profile.continuum[position.id]?.value ?? 50,
      ]),
    ),
  ];
}

export function buildNarrativesTable(profiles: Profile[]): TableRows {
  return [
    ["ID Partecipante", "Affermazione", "Polo", "ID voce", "Voce", "Reazione"],
    ...profiles.flatMap((profile) =>
      ALL_NARRATIVES.flatMap((narrative) => {
        const modes = profile.narrativeColonization[narrative] ?? {};
        return Object.entries(modes).map(([positionId, mode]) => [
          profile.participantId,
          narrative,
          narrativeDomain(narrative),
          positionId,
          profile.positions.find((position) => position.id === positionId)?.label ?? "",
          COLONIZATION_BADGE[mode],
        ]);
      }),
    ),
  ];
}

export function buildAnnotationsTable(
  profiles: Profile[],
  materials: ExportMaterials,
): TableRows {
  return [
    ["ID Partecipante", "ID annotazione", "Inizio", "Fine", "Citazione", "Nota"],
    ...profiles.flatMap((profile) =>
      materialFor(materials, profile.participantId).interview.annotations.map(
        (annotation) => [
          profile.participantId,
          annotation.id,
          annotation.start,
          annotation.end,
          annotation.quote,
          annotation.note,
        ],
      ),
    ),
  ];
}

function csvCell(value: string | number): string {
  let text = String(value);
  // Impedisce l'interpretazione come formula quando il CSV viene aperto in Excel.
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function buildCsv(rows: TableRows): string {
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
}

function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function exportResearchCsv(
  profiles: Profile[],
  materials: ExportMaterials,
  filename: string,
): void {
  downloadBlob(
    filename,
    new Blob([buildCsv(buildSessionTable(profiles, materials))], {
      type: "text/csv;charset=utf-8",
    }),
  );
}

export async function exportResearchExcel(
  profiles: Profile[],
  materials: ExportMaterials,
  filename: string,
): Promise<void> {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const sheets = [
    { sheet: "Sessioni", data: buildSessionTable(profiles, materials) },
    { sheet: "Voci", data: buildVoicesTable(profiles) },
    { sheet: "Convinzioni", data: buildNarrativesTable(profiles) },
    { sheet: "Annotazioni", data: buildAnnotationsTable(profiles, materials) },
  ];
  await writeXlsxFile(sheets).toFile(filename);
}

export function collectExportMaterials(
  interviews: Record<string, ResearcherMaterial["interview"]>,
  clinicalNotes: Record<string, ResearcherMaterial["clinicalNotes"]>,
  participantIds?: string[],
): ExportMaterials {
  const ids = participantIds ?? Array.from(new Set([...Object.keys(interviews), ...Object.keys(clinicalNotes)]));
  return Object.fromEntries(
    ids.map((id) => [
      id,
      {
        interview: interviews[id] ?? { transcript: "", annotations: [] },
        clinicalNotes: clinicalNotes[id] ?? {},
      },
    ]),
  );
}
