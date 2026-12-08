/**
 * Sezione "Informazioni sociodemografiche": struttura autonoma, salvata nel
 * payload della sessione sotto la chiave `sociodemographic_data`.
 * Una stringa vuota indica una domanda lasciata senza risposta.
 */
export interface SociodemographicData {
  gender: string;
  age_range: string;
  residence: string;
  education: string;
  employment_status: string;
  economic_situation: string;
  dependents: string;
}

export type SociodemographicKey = keyof SociodemographicData;

export type SociodemographicQuestion =
  | {
      key: SociodemographicKey;
      title: string;
      type: "choice";
      options: readonly string[];
    }
  | {
      key: SociodemographicKey;
      title: string;
      type: "text";
      placeholder: string;
      help: string;
    };

export const SOCIODEMOGRAPHIC_QUESTIONS: readonly SociodemographicQuestion[] = [
  {
    key: "gender",
    title: "Genere",
    type: "choice",
    options: [
      "Maschile",
      "Femminile",
      "Non binario",
      "Altro",
      "Preferisco non specificare",
    ],
  },
  {
    key: "age_range",
    title: "Età",
    type: "choice",
    options: [
      "18–24",
      "25–29",
      "30–34",
      "35–39",
      "40–44",
      "45–49",
      "50–54",
      "55–59",
      "60–64",
      "65 o più",
      "Preferisco non specificare",
    ],
  },
  {
    key: "residence",
    title: "Dove risiedi attualmente?",
    type: "text",
    placeholder: "Es. Veneto / Italia / Inghilterra",
    help: "Indica la regione se risiedi in Italia, oppure il Paese se risiedi all'estero.",
  },
  {
    key: "education",
    title: "Qual è il tuo titolo di studio?",
    type: "choice",
    options: [
      "Nessun titolo / licenza elementare",
      "Licenza media",
      "Diploma di scuola superiore",
      "Laurea triennale",
      "Laurea magistrale o ciclo unico",
      "Dottorato o altro titolo post-lauream",
      "Altro",
      "Preferisco non specificare",
    ],
  },
  {
    key: "employment_status",
    title: "Qual è la tua attuale condizione occupazionale?",
    type: "choice",
    options: [
      "Lavoratore/trice dipendente a tempo indeterminato",
      "Lavoratore/trice dipendente a tempo determinato",
      "Lavoratore/trice autonomo/a o libero/a professionista",
      "Imprenditore/trice",
      "Studente/studentessa",
      "Studente/studentessa - lavoratore/trice",
      "Disoccupato/a in cerca di lavoro",
      "Non occupato/a (non in cerca di lavoro)",
      "Pensionato/a",
      "Altro",
      "Preferisco non specificare",
    ],
  },
  {
    key: "economic_situation",
    title: "Come valuteresti attualmente la tua situazione economica?",
    type: "choice",
    options: [
      "Riesco a sostenere agevolmente le spese e a risparmiare",
      "Riesco a sostenere le spese senza particolari difficoltà",
      "Riesco a sostenere le spese, ma con qualche difficoltà",
      "Incontro frequentemente difficoltà nel sostenere le spese",
      "Ho difficoltà significative nel sostenere le necessità economiche",
      "Preferisco non specificare",
    ],
  },
  {
    key: "dependents",
    title: "Quante persone dipendono economicamente o materialmente da te?",
    type: "choice",
    options: [
      "Nessuna",
      "Una",
      "Due",
      "Tre",
      "Quattro o più",
      "Preferisco non specificare",
    ],
  },
];

export function emptySociodemographicData(): SociodemographicData {
  return {
    gender: "",
    age_range: "",
    residence: "",
    education: "",
    employment_status: "",
    economic_situation: "",
    dependents: "",
  };
}

/**
 * Normalizza i dati letti dal cloud o dall'archivio locale: le sessioni
 * precedenti all'introduzione della sezione restano valide, con risposte vuote.
 */
export function parseSociodemographicData(input: unknown): SociodemographicData {
  const value =
    input !== null && typeof input === "object" && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : {};
  const data = emptySociodemographicData();
  for (const question of SOCIODEMOGRAPHIC_QUESTIONS) {
    const answer = value[question.key];
    if (typeof answer !== "string") continue;
    if (question.type === "text") data[question.key] = answer.slice(0, 200);
    else if (question.options.includes(answer)) data[question.key] = answer;
  }
  return data;
}
