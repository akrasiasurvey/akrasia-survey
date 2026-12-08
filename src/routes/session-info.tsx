import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ProgressSteps } from "@/components/ProgressSteps";
import { useResearchStore, type Context } from "@/store/research";
import { StepGate } from "@/lib/stepGating";
import { generateResumeCode, getDraftSnapshot } from "@/lib/draft";
import {
  checkParticipantIdAvailable,
  saveDraftRemote,
} from "@/lib/sessionsRepo";
import { toast } from "sonner";

export const Route = createFileRoute("/session-info")({
  head: () => ({ meta: [{"title": "Informazioni della sessione — AKRASIA"}, {"name": "description", "content": "Informazioni iniziali per contestualizzare la sessione di ricerca sul Sé Dialogico."}, {"property": "og:title", "content": "Informazioni della sessione — AKRASIA"}, {"property": "og:description", "content": "Informazioni iniziali per contestualizzare la sessione di ricerca sul Sé Dialogico."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary"}] }),
  component: () => (
    <StepGate level={1}>
      <SessionInfo />
    </StepGate>
  ),
});

const CONTEXTS: { value: Context; label: string }[] = [
  { value: "home", label: "A casa / In un contesto privato di riposo" },
  { value: "workplace", label: "In ufficio / Sul posto di lavoro" },
  {
    value: "workplace_common",
    label: "In uno spazio comune / pausa all'interno del luogo di lavoro",
  },
  { value: "other", label: "Altro / Personalizzato (specifica qui sotto)" },
];

type Availability = "idle" | "checking" | "available" | "taken" | "error";

function SessionInfo() {
  const navigate = useNavigate();
  const {
    participantId,
    draftParticipantId,
    confirmDraftParticipantId,
    resumeCode,
    setParticipantId,
    setResumeCode,
    context,
    setContext,
    contextCustom,
    setContextCustom,
    startSession,
  } = useResearchStore();
  const [availability, setAvailability] = useState<Availability>("idle");
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const trimmedId = participantId.trim();
  const idLocked = draftParticipantId !== "";

  useEffect(() => {
    if (!resumeCode) setResumeCode(generateResumeCode());
  }, [resumeCode, setResumeCode]);

  useEffect(() => {
    if (!trimmedId || !resumeCode) {
      setAvailability("idle");
      return;
    }
    setAvailability("checking");
    let alive = true;
    const timer = window.setTimeout(() => {
      void checkParticipantIdAvailable(trimmedId, resumeCode)
        .then((available) => {
          if (alive) setAvailability(available ? "available" : "taken");
        })
        .catch((error: unknown) => {
          console.error("Verifica ID partecipante non riuscita", error);
          if (alive) setAvailability("error");
        });
    }, 450);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [trimmedId, resumeCode]);

  const validContext =
    context !== "" && (context !== "other" || contextCustom.trim().length > 0);
  const canProceed =
    trimmedId.length > 0 &&
    availability === "available" &&
    validContext &&
    !starting;

  async function copyResumeCode() {
    try {
      await navigator.clipboard.writeText(resumeCode);
      toast.success("Codice di ripresa copiato.");
    } catch {
      toast.error("Seleziona e copia manualmente il codice di ripresa.");
    }
  }

  async function submit() {
    if (!canProceed) return;
    setStarting(true);
    setStartError("");
    try {
      const stillAvailable = await checkParticipantIdAvailable(trimmedId, resumeCode);
      if (!stillAvailable) {
        setAvailability("taken");
        return;
      }
      startSession();
      await saveDraftRemote(getDraftSnapshot(), resumeCode, "/sociodemographic");
      confirmDraftParticipantId();
      await navigate({ to: "/sociodemographic" });
    } catch (error) {
      console.error("Avvio della bozza cloud non riuscito", error);
      setStartError(
        "Non è stato possibile attivare il salvataggio cloud. Controlla la connessione e riprova: le informazioni inserite non sono andate perse.",
      );
    } finally {
      setStarting(false);
    }
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <ProgressSteps current={1} />
      <div className="mx-auto max-w-2xl px-6 py-12">
        <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">
          REGISTRAZIONE SESSIONE
        </p>
        <h1 className="mt-3 font-serif text-3xl font-medium">
          Condizione ambientale
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Le seguenti informazioni sono utilizzate esclusivamente per
          contestualizzare le risposte.
        </p>

        <div className="mt-10 space-y-8">
          <div className="space-y-2">
            <Label htmlFor="pid" className="text-sm">
              ID Partecipante <span className="text-destructive">*</span>
            </Label>
            <Input
              id="pid"
              value={participantId}
              onChange={(e) => {
                setParticipantId(e.target.value);
                setStartError("");
              }}
              placeholder="es. P-A472"
              className={
                availability === "taken"
                  ? "max-w-xs border-destructive focus-visible:ring-destructive"
                  : "max-w-xs"
              }
              aria-invalid={availability === "taken" || undefined}
              autoComplete="off"
              readOnly={idLocked}
              aria-describedby={idLocked ? "pid-locked" : undefined}
            />
            {idLocked && (
              <p id="pid-locked" className="text-xs text-muted-foreground">
                ID confermato: non è più modificabile. Per usarne uno diverso avvia una nuova sessione dalla pagina iniziale.
              </p>
            )}
            {availability === "taken" && (
              <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                ID già utilizzato. Scegline uno diverso oppure riprendi la sessione dalla home con il relativo codice.
              </p>
            )}
            {availability === "checking" && !idLocked && (
              <p className="text-xs text-muted-foreground">Verifica dell'ID nel database…</p>
            )}
            {availability === "available" && !idLocked && (
              <p className="text-xs text-muted-foreground">ID disponibile.</p>
            )}
            {availability === "error" && (
              <p role="alert" className="text-xs text-destructive">
                Verifica non disponibile. Controlla la connessione prima di proseguire.
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Codice alfanumerico pseudonimo assegnato per questa sessione.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-muted/40 p-4">
            <Label htmlFor="resume-code" className="text-xs uppercase tracking-widest">
              Codice di ripresa
            </Label>
            <div className="mt-2 flex flex-wrap gap-2">
              <Input
                id="resume-code"
                value={resumeCode}
                readOnly
                className="min-w-0 flex-1 font-mono text-sm"
                aria-describedby="resume-code-help"
              />
              <Button type="button" variant="outline" onClick={copyResumeCode}>
                Copia
              </Button>
            </div>
            <p id="resume-code-help" className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Conservalo insieme all'ID: ti permette di riprendere questa bozza da un altro dispositivo. Non condividerlo con altre persone.
            </p>
          </div>

          <div className="space-y-3">
            <Label className="text-sm">
              Dove ti trovi in questo momento?{" "}
              <span className="text-destructive">*</span>
            </Label>
            <RadioGroup
              value={context}
              onValueChange={(v) => setContext(v as Context)}
              className="space-y-2"
            >
              {CONTEXTS.map((c) => (
                <label
                  key={c.value}
                  className="flex cursor-pointer items-center gap-3 rounded-md border border-border bg-card px-4 py-3 text-sm transition-colors hover:border-foreground/40 has-[[data-state=checked]]:border-foreground"
                >
                  <RadioGroupItem value={c.value} id={c.value} />
                  <span>{c.label}</span>
                </label>
              ))}
            </RadioGroup>
            {context === "other" && (
              <div className="mt-3 space-y-2">
                <Label htmlFor="ctx-custom" className="text-xs">
                  Descrivi il contesto ecologico{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="ctx-custom"
                  value={contextCustom}
                  onChange={(e) => setContextCustom(e.target.value)}
                  placeholder="es. in treno durante il tragitto casa-lavoro, in una sala d'attesa..."
                  rows={2}
                />
              </div>
            )}
          </div>
        </div>

        {startError && (
          <p role="alert" className="mt-6 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {startError}
          </p>
        )}

        <div className="mt-10 flex items-center justify-between">
          <Button variant="ghost" asChild>
            <Link to="/consent">← Indietro</Link>
          </Button>
          <Button disabled={!canProceed} onClick={() => void submit()}>
            {starting ? "Attivazione salvataggio…" : startError ? "Riprova →" : "Continua →"}
          </Button>
        </div>
      </div>
    </main>
  );
}
