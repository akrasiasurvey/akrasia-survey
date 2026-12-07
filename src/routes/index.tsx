import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useResearchStore } from "@/store/research";
import { STEP_META, useMaxUnlockedLevel } from "@/lib/stepGating";
import { isDraftStep, parseDraftSnapshot } from "@/lib/draft";
import { resumeDraftRemote } from "@/lib/sessionsRepo";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{"title": "AKRASIA — Akrasia e Sé Dialogico"}, {"name": "description", "content": "Strumento per la ricerca qualitativa in psicologia sui processi decisionali akratici."}, {"property": "og:title", "content": "AKRASIA — Akrasia e Sé Dialogico"}, {"property": "og:description", "content": "Strumento per la ricerca qualitativa in psicologia sui processi decisionali akratici."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary"}] }),
  component: Welcome,
});

function Welcome() {
  const navigate = useNavigate();
  const participantId = useResearchStore((s) => s.participantId);
  const positions = useResearchStore((s) => s.positions);
  const sessionCompleted = useResearchStore((s) => s.sessionCompleted);
  const resetSession = useResearchStore((s) => s.resetSession);
  const restoreDraft = useResearchStore((s) => s.restoreDraft);
  const maxUnlocked = useMaxUnlockedLevel();
  const hasPending =
    !sessionCompleted &&
    (participantId.trim().length > 0 || positions.length > 0);
  const resumeTarget = STEP_META[Math.min(maxUnlocked, STEP_META.length - 1)].to;
  const [resumeId, setResumeId] = useState("");
  const [resumeCode, setResumeCode] = useState("");
  const [resuming, setResuming] = useState(false);
  const [resumeError, setResumeError] = useState("");

  async function resumeFromCloud() {
    if (!resumeId.trim() || !resumeCode.trim() || resuming) return;
    setResuming(true);
    setResumeError("");
    try {
      const result = await resumeDraftRemote(resumeId, resumeCode);
      restoreDraft(parseDraftSnapshot(result.payload), resumeCode.trim());
      await navigate({
        to: isDraftStep(result.currentStep) ? result.currentStep : "/session-info",
      });
    } catch (error) {
      console.error("Ripresa della bozza non riuscita", error);
      setResumeError(
        "Non è stato possibile riprendere la sessione. Verifica ID, codice e connessione, quindi riprova.",
      );
    } finally {
      setResuming(false);
    }
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
        <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">
          STRUMENTO DI RICERCA — AKRASIA E SÉ DIALOGICO
        </p>
        <h1 className="mt-4 text-4xl font-serif font-medium leading-tight tracking-tight sm:text-5xl">
          Analisi dialogica dei processi decisionali akratici
        </h1>
        <p className="mt-6 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Strumento per la ricerca qualitativa in psicologia. Seleziona la modalità di accesso.
          L'area del ricercatore è protetta da credenziali dedicate.
        </p>

        {hasPending && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-foreground/30 bg-muted/40 p-4">
            <div className="text-sm">
              <p className="font-medium">Sessione in sospeso rilevata</p>
              <p className="text-xs text-muted-foreground">
                {participantId ? `Partecipante: ${participantId}. ` : ""}
                Puoi riprendere dall'ultimo passaggio o iniziare da capo.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm">
                <Link to={resumeTarget}>Riprendi sessione →</Link>
              </Button>
              <Button size="sm" variant="outline" onClick={() => resetSession()}>
                Nuova sessione
              </Button>
            </div>
          </div>
        )}

        <div className="mt-12 grid gap-4 sm:grid-cols-2">
          <Link
            to="/consent"
            className="group"
            onClick={() => {
              if (sessionCompleted) resetSession();
            }}
          >
            <div className="flex h-full flex-col justify-between rounded-lg border border-border bg-card p-6 transition-colors group-hover:border-foreground/40">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  Area partecipante
                </p>
                <h2 className="mt-3 text-lg font-medium">
                  Accedi come Partecipante
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Avvia il test. Durata stimata: 15-20 minuti per la prima
                  parte e 15-20 minuti per l'intervista.
                </p>
              </div>
              <span className="mt-8 text-xs uppercase tracking-widest text-foreground">
                Avvia il test →
              </span>
            </div>
          </Link>

          <Link to="/researcher" className="group">
            <div className="flex h-full flex-col justify-between rounded-lg border border-border bg-card p-6 transition-colors group-hover:border-foreground/40">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  Area riservata
                </p>
                <h2 className="mt-3 text-lg font-medium">
                  Accedi come Ricercatore
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Accesso alla dashboard di analisi. Richiede password.
                </p>
              </div>
              <span className="mt-8 text-xs uppercase tracking-widest text-foreground">
                Entra →
              </span>
            </div>
          </Link>
        </div>

        <section className="mt-6 rounded-lg border border-border bg-card p-5" aria-labelledby="resume-title">
          <h2 id="resume-title" className="text-sm font-semibold">
            Riprendi una sessione da questo o da un altro dispositivo
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Inserisci l'ID partecipante e il codice di ripresa mostrato all'inizio del questionario.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="resume-id" className="text-xs">ID Partecipante</Label>
              <Input
                id="resume-id"
                value={resumeId}
                onChange={(event) => setResumeId(event.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="resume-secret" className="text-xs">Codice di ripresa</Label>
              <Input
                id="resume-secret"
                value={resumeCode}
                onChange={(event) => setResumeCode(event.target.value)}
                type="password"
                autoComplete="off"
              />
            </div>
          </div>
          {resumeError && (
            <p role="alert" className="mt-3 text-xs leading-relaxed text-destructive">
              {resumeError}
            </p>
          )}
          <Button
            className="mt-4"
            variant="outline"
            disabled={!resumeId.trim() || !resumeCode.trim() || resuming}
            onClick={() => void resumeFromCloud()}
          >
            {resuming ? "Recupero in corso…" : "Recupera la bozza →"}
          </Button>
        </section>

        <p className="mt-12 text-xs text-muted-foreground">
          I dati sono trattati in forma pseudonimizzata ai sensi del GDPR.
        </p>
      </div>
    </main>
  );
}
