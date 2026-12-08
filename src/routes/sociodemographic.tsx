import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ProgressSteps } from "@/components/ProgressSteps";
import { useResearchStore } from "@/store/research";
import { StepGate } from "@/lib/stepGating";
import { SOCIODEMOGRAPHIC_QUESTIONS } from "@/lib/sociodemographic";

export const Route = createFileRoute("/sociodemographic")({
  head: () => ({
    meta: [
      { title: "Informazioni sociodemografiche — AKRASIA" },
      {
        name: "description",
        content:
          "Domande sociodemografiche facoltative che precedono il questionario sul Sé Dialogico.",
      },
      { property: "og:title", content: "Informazioni sociodemografiche — AKRASIA" },
      {
        property: "og:description",
        content:
          "Domande sociodemografiche facoltative che precedono il questionario sul Sé Dialogico.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <StepGate level={2}>
      <Sociodemographic />
    </StepGate>
  ),
});

function Sociodemographic() {
  const answers = useResearchStore((s) => s.sociodemographic_data);
  const setAnswer = useResearchStore((s) => s.setSociodemographicAnswer);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <ProgressSteps current={2} />
      <div className="mx-auto max-w-2xl px-6 py-12">
        <p className="text-xs uppercase tracking-[0.25em] text-muted-foreground">
          DATI GENERALI
        </p>
        <h1 className="mt-3 font-serif text-3xl font-medium">
          Informazioni sociodemografiche
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Le risposte sono facoltative: puoi lasciare vuota qualsiasi domanda e
          proseguire.
        </p>

        <div className="mt-10 space-y-10">
          {SOCIODEMOGRAPHIC_QUESTIONS.map((question) => {
            const value = answers[question.key];
            const labelId = `socio-${question.key}-label`;
            if (question.type === "text") {
              const helpId = `socio-${question.key}-help`;
              return (
                <div key={question.key} className="space-y-2">
                  <Label htmlFor={`socio-${question.key}`} className="text-sm">
                    {question.title}
                  </Label>
                  <p id={helpId} className="text-xs text-muted-foreground">
                    {question.help}
                  </p>
                  <Input
                    id={`socio-${question.key}`}
                    value={value}
                    onChange={(e) => setAnswer(question.key, e.target.value)}
                    placeholder={question.placeholder}
                    maxLength={200}
                    autoComplete="off"
                    aria-describedby={helpId}
                  />
                </div>
              );
            }
            return (
              <div key={question.key} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <Label id={labelId} className="text-sm">
                    {question.title}
                  </Label>
                  {value !== "" && (
                    <button
                      type="button"
                      onClick={() => setAnswer(question.key, "")}
                      className="text-xs text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
                    >
                      Rimuovi risposta
                    </button>
                  )}
                </div>
                <RadioGroup
                  value={value}
                  onValueChange={(v) => setAnswer(question.key, v)}
                  aria-labelledby={labelId}
                  className="space-y-2"
                >
                  {question.options.map((option, index) => (
                    <label
                      key={option}
                      className="flex cursor-pointer items-center gap-3 rounded-md border border-border bg-card px-4 py-3 text-sm transition-colors hover:border-foreground/40 has-[[data-state=checked]]:border-foreground"
                    >
                      <RadioGroupItem
                        value={option}
                        id={`socio-${question.key}-${index}`}
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </RadioGroup>
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex items-center justify-between">
          <Button variant="ghost" asChild>
            <Link to="/session-info">← Indietro</Link>
          </Button>
          <Button asChild>
            <Link to="/step1">Inizia il Test →</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
