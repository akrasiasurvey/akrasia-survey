import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  fetchResearcherMaterialsRemote,
  saveResearcherMaterialRemote,
} from "@/lib/sessionsRepo";
import {
  useResearchStore,
  type ResearcherMaterial,
} from "@/store/research";

function hasLocalMaterial(material: ResearcherMaterial): boolean {
  return (
    material.interview.transcript.length > 0 ||
    material.interview.annotations.length > 0 ||
    Object.values(material.clinicalNotes).some((note) => Boolean(note?.trim()))
  );
}

/** Migra i vecchi materiali locali e sincronizza soltanto le sessioni concluse. */
export function useResearcherCloudMaterials(
  password: string,
  completedParticipantIds: string[],
): boolean {
  const [ready, setReady] = useState(false);
  const remoteRef = useRef<Record<string, ResearcherMaterial>>({});
  const idsRef = useRef(completedParticipantIds);
  const timersRef = useRef(new Map<string, number>());
  const completedKey = completedParticipantIds.join("\u0000");
  idsRef.current = completedParticipantIds;

  useEffect(() => {
    let alive = true;
    setReady(false);
    void fetchResearcherMaterialsRemote(password)
      .then((remote) => {
        if (!alive) return;
        remoteRef.current = remote;
        for (const [participantId, material] of Object.entries(remote)) {
          useResearchStore.getState().mergeResearcherMaterial(participantId, material);
        }
        setReady(true);
      })
      .catch((error: unknown) => {
        console.error("Lettura dei materiali del ricercatore non riuscita", error);
        toast.error(
          "Note e trascrizioni cloud non sono disponibili. Ricarica la dashboard per riprovare.",
          { id: "researcher-materials-load" },
        );
      });
    return () => {
      alive = false;
    };
  }, [password]);

  // Carica una prima volta i materiali creati prima della sincronizzazione cloud.
  useEffect(() => {
    if (!ready) return;
    for (const participantId of completedParticipantIds) {
      if (remoteRef.current[participantId]) continue;
      const state = useResearchStore.getState();
      const material: ResearcherMaterial = {
        interview: state.interviews[participantId] ?? { transcript: "", annotations: [] },
        clinicalNotes: state.clinicalNotes[participantId] ?? {},
      };
      if (!hasLocalMaterial(material)) continue;
      void saveResearcherMaterialRemote(participantId, material, password)
        .then(() => {
          remoteRef.current[participantId] = material;
          toast.dismiss("researcher-material-save");
        })
        .catch((error: unknown) => {
          console.error("Migrazione del materiale locale non riuscita", error);
          toast.error(
            `Il materiale locale di ${participantId} non è stato copiato nel cloud.`,
            { id: "researcher-material-save" },
          );
        });
    }
  }, [ready, completedKey, completedParticipantIds, password]);

  // Una modifica locale programma il salvataggio del solo profilo interessato.
  useEffect(() => {
    if (!ready) return;
    const unsubscribe = useResearchStore.subscribe((state, previous) => {
      for (const participantId of idsRef.current) {
        if (
          state.interviews[participantId] === previous.interviews[participantId] &&
          state.clinicalNotes[participantId] === previous.clinicalNotes[participantId]
        ) {
          continue;
        }
        const material: ResearcherMaterial = {
          interview: state.interviews[participantId] ?? { transcript: "", annotations: [] },
          clinicalNotes: state.clinicalNotes[participantId] ?? {},
        };
        const existingTimer = timersRef.current.get(participantId);
        if (existingTimer) window.clearTimeout(existingTimer);
        const timer = window.setTimeout(() => {
          timersRef.current.delete(participantId);
          void saveResearcherMaterialRemote(participantId, material, password)
            .then(() => {
              remoteRef.current[participantId] = material;
              toast.dismiss("researcher-material-save");
            })
            .catch((error: unknown) => {
              console.error("Salvataggio del materiale non riuscito", error);
              toast.error(
                `Salvataggio cloud non riuscito per ${participantId}. La copia locale resta disponibile; una nuova modifica attiverà un altro tentativo.`,
                { id: "researcher-material-save", duration: 7000 },
              );
            });
        }, 700);
        timersRef.current.set(participantId, timer);
      }
    });
    const timers = timersRef.current;
    return () => {
      unsubscribe();
      for (const timer of timers.values()) window.clearTimeout(timer);
      timers.clear();
    };
  }, [ready, password]);

  return ready;
}
