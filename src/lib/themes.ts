export type ThemeId =
  | "terracotta"
  | "ocean"
  | "forest"
  | "amber"
  | "rose"
  | "indigo"
  | "teal"
  | "plum"
  | "espresso"
  | "slate";

export type ThemeMode = "light" | "dark";

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  lightSwatch: string;
  primarySwatch: string;
  darkSwatch: string;
}

export const DEFAULT_THEME_ID: ThemeId = "terracotta";
export const DEFAULT_THEME_MODE: ThemeMode = "light";

export const THEMES: ThemeDefinition[] = [
  {
    id: "terracotta",
    name: "Terracota",
    description: "Lino cálido y arcilla tostada",
    lightSwatch: "#FAF6F1",
    primarySwatch: "#C4552D",
    darkSwatch: "#1C1714",
  },
  {
    id: "ocean",
    name: "Océano Nórdico",
    description: "Pizarra clara y azul profundo",
    lightSwatch: "#F4F8FB",
    primarySwatch: "#1D6FA5",
    darkSwatch: "#101820",
  },
  {
    id: "forest",
    name: "Bosque Salvia",
    description: "Niebla botánica y verde pino",
    lightSwatch: "#F4F8F5",
    primarySwatch: "#26734D",
    darkSwatch: "#111A15",
  },
  {
    id: "amber",
    name: "Ámbar Miel",
    description: "Pergamino cálido y ocre dorado",
    lightSwatch: "#FCF9F2",
    primarySwatch: "#B86E14",
    darkSwatch: "#1B1710",
  },
  {
    id: "rose",
    name: "Rosa Empolvado",
    description: "Rubor suave y carmesí elegante",
    lightSwatch: "#FCF5F6",
    primarySwatch: "#BE3A56",
    darkSwatch: "#1C1316",
  },
  {
    id: "indigo",
    name: "Índigo Real",
    description: "Marfil limpio e índigo cobalto",
    lightSwatch: "#F5F6FC",
    primarySwatch: "#4348B8",
    darkSwatch: "#12131F",
  },
  {
    id: "teal",
    name: "Turquesa Costero",
    description: "Neutro marino y turquesa intenso",
    lightSwatch: "#F2F9F9",
    primarySwatch: "#147A7A",
    darkSwatch: "#0F1A1A",
  },
  {
    id: "plum",
    name: "Ciruela",
    description: "Perla cálida y berenjena sobria",
    lightSwatch: "#FAF5FA",
    primarySwatch: "#82388F",
    darkSwatch: "#1A131C",
  },
  {
    id: "espresso",
    name: "Espresso",
    description: "Avena cremosa y café tostado",
    lightSwatch: "#F9F6F2",
    primarySwatch: "#6F4E37",
    darkSwatch: "#191512",
  },
  {
    id: "slate",
    name: "Pizarra",
    description: "Minimalismo arquitectónico grafito",
    lightSwatch: "#F8F9FA",
    primarySwatch: "#334155",
    darkSwatch: "#121417",
  },
];

export const VALID_THEME_IDS = new Set<string>(THEMES.map((t) => t.id));
