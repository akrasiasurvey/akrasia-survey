import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";
import { getDraftSnapshot, isDraftStep } from "@/lib/draft";
import { saveDraftRemote } from "@/lib/sessionsRepo";
import { useResearchStore } from "@/store/research";

/** Salva la bozza dopo le modifiche e a ogni cambio di passaggio. */
export function CloudDraftSync() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const state = useResearchStore();

  useEffect(() => {
    const basePath = import.meta.env.BASE_URL ?? "/";
    const routePath = pathname.startsWith(basePath) && basePath !== "/"
      ? `/${pathname.slice(basePath.length)}`
      : pathname;
    if (
      !isDraftStep(routePath) ||
      !state.consent ||
      !state.participantId.trim() ||
      !state.context ||
      !state.resumeCode ||
      state.sessionCompleted
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      void saveDraftRemote(getDraftSnapshot(), state.resumeCode, routePath)
        .then(() => toast.dismiss("cloud-draft-error"))
        .catch((error: unknown) => {
          console.error("Salvataggio della bozza non riuscito", error);
          toast.error(
            "La bozza non è stata sincronizzata. Le risposte restano su questo dispositivo; verrà effettuato un nuovo tentativo.",
            { id: "cloud-draft-error", duration: 6000 },
          );
        });
    }, 800);

    return () => window.clearTimeout(timer);
  }, [pathname, state]);

  return null;
}
