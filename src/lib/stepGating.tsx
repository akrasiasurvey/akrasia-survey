import type { ReactNode } from "react";
import { Link, Navigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ALL_NARRATIVES, useResearchStore } from "@/store/research";

export const STEP_META = [
  { label: "Consenso", to: "/consent" as const },
  { label: "Info Sessione", to: "/session-info" as const },
  { label: "Informazioni sociodemografiche", to: "/sociodemographic" as const },
  { label: "Step 1: Mappa delle Voci", to: "/step1" as const },
  { label: "Step 2: La Scala dei Valori", to: "/step2" as const },
  { label: "STEP 3: CONVINZIONI DIFFUSE", to: "/step3" as const },
  { label: "Step 4: Vignette", to: "/step4" as const },
];

export type StepPath = (typeof STEP_META)[number]["to"];

export function getMaxUnlockedLevel({
  consent, participantId, draftParticipantId, context, contextCustom, positions,
  continuumTouched, narrativesSeen,
}: {
  consent: boolean;
  participantId: string;
  draftParticipantId: string;
  context: string;
  contextCustom: string;
  positions: { id: string }[];
  continuumTouched: string[];
  narrativesSeen: number;
}): number {
  if (!consent) return 0;
  if (!participantId.trim() || !context || (context === "other" && !contextCustom.trim())) return 1;
  // L'ID va confermato con "Continua" in Info Sessione: è lì che nasce l'unica
  // bozza cloud, quindi l'intestazione non può saltare quel passaggio.
  if (draftParticipantId !== participantId.trim()) return 1;
  // Le domande sociodemografiche (livello 2) sono tutte facoltative: completata
  // Info Sessione si sbloccano insieme allo Step 1 (livello 3).
  if (positions.length === 0) return 3;
  if (!positions.every((p) => continuumTouched.includes(p.id))) return 4;
  if (narrativesSeen < ALL_NARRATIVES.length - 1) return 5;
  return 6;
}

export function useMaxUnlockedLevel(): number {
  const consent = useResearchStore((s) => s.consent);
  const participantId = useResearchStore((s) => s.participantId);
  const draftParticipantId = useResearchStore((s) => s.draftParticipantId ?? "");
  const context = useResearchStore((s) => s.context);
  const contextCustom = useResearchStore((s) => s.contextCustom);
  const positions = useResearchStore((s) => s.positions);
  const continuumTouched = useResearchStore((s) => s.continuumTouched);
  const narrativesSeen = useResearchStore((s) => s.narrativesSeen ?? 0);

  return getMaxUnlockedLevel({ consent, participantId, draftParticipantId, context, contextCustom,
    positions, continuumTouched, narrativesSeen });
}

export function StepGate({
  level,
  children,
}: {
  level: number;
  children: ReactNode;
}) {
  const max = useMaxUnlockedLevel();
  const sessionCompleted = useResearchStore((s) => s.sessionCompleted);
  // Test già inviato: gli step non sono più accessibili (nemmeno con il tasto
  // "indietro" del browser).
  if (sessionCompleted) return <Navigate to="/grazie" replace />;
  if (level <= max) return <>{children}</>;
  const target = STEP_META[Math.min(max, STEP_META.length - 1)];
  const message =
    max === 5
      ? "Per accedere allo Step 4 è necessario aver preso visione di tutte le affermazioni presenti nello Step 3."
      : "Non è possibile accedere a questa sezione prima di aver completato le informazioni e le risposte dello step precedente.";
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-16">
        <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">
          SEZIONE BLOCCATA
        </p>
        <h1 className="mt-4 font-serif text-3xl font-medium">Attenzione</h1>
        <p className="mt-6 text-base leading-relaxed text-foreground/90">
          {message}
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          Passaggio da completare:{" "}
          <span className="font-medium text-foreground">{target.label}</span>.
        </p>
        <div className="mt-10 flex justify-center">
          <Button asChild size="lg">
            <Link to={target.to}>Torna allo step da completare →</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}