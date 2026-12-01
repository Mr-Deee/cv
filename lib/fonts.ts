// Fonts offered in the style editor. Web-safe stacks only, so the preview and the printed PDF match
// without downloading anything (each stack falls back to a close look-alike).

export type FontChoice = { id: string; label: string; stack: string; kind: "sans" | "serif" | "mono" };

export const FONT_CHOICES: FontChoice[] = [
  { id: "helvetica", label: "Helvetica / Arial", stack: "Helvetica, Arial, 'Liberation Sans', sans-serif", kind: "sans" },
  { id: "inter", label: "Inter / System", stack: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", kind: "sans" },
  { id: "calibri", label: "Calibri", stack: "Calibri, Carlito, 'Segoe UI', Candara, sans-serif", kind: "sans" },
  { id: "verdana", label: "Verdana", stack: "Verdana, 'DejaVu Sans', Geneva, sans-serif", kind: "sans" },
  { id: "tahoma", label: "Tahoma", stack: "Tahoma, 'Segoe UI', Geneva, sans-serif", kind: "sans" },
  { id: "trebuchet", label: "Trebuchet", stack: "'Trebuchet MS', 'Lucida Grande', sans-serif", kind: "sans" },
  { id: "gill", label: "Gill Sans", stack: "'Gill Sans', 'Gill Sans MT', Calibri, sans-serif", kind: "sans" },
  { id: "avenir", label: "Avenir / Century Gothic", stack: "Avenir, 'Avenir Next', 'Century Gothic', Montserrat, sans-serif", kind: "sans" },
  { id: "optima", label: "Optima", stack: "Optima, Candara, 'Noto Sans', sans-serif", kind: "sans" },
  { id: "georgia", label: "Georgia", stack: "Georgia, 'DejaVu Serif', serif", kind: "serif" },
  { id: "times", label: "Times New Roman", stack: "'Times New Roman', Times, 'Liberation Serif', serif", kind: "serif" },
  { id: "garamond", label: "Garamond", stack: "Garamond, 'EB Garamond', 'Times New Roman', serif", kind: "serif" },
  { id: "palatino", label: "Palatino / Book Antiqua", stack: "Palatino, 'Palatino Linotype', 'Book Antiqua', serif", kind: "serif" },
  { id: "cambria", label: "Cambria", stack: "Cambria, Caladea, Georgia, serif", kind: "serif" },
  { id: "didot", label: "Didot / Bodoni", stack: "Didot, 'Bodoni MT', 'Bodoni 72', serif", kind: "serif" },
  { id: "courier", label: "Courier", stack: "'Courier New', Courier, monospace", kind: "mono" },
  { id: "mono", label: "Monospace (modern)", stack: "'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, monospace", kind: "mono" },
];

export const fontStack = (id: string | undefined, fallbackKind: "sans" | "serif" | "mono" = "sans") =>
  FONT_CHOICES.find((f) => f.id === id)?.stack ?? FONT_CHOICES.find((f) => f.kind === fallbackKind)!.stack;

/** Closest choice for a font name found in a PDF (e.g. "ABCDEF+Garamond-Bold"). */
export function matchFont(realName: string, kind: "sans" | "serif" | "mono"): string {
  const n = realName.toLowerCase();
  const rules: [RegExp, string][] = [
    [/garamond/, "garamond"], [/palatino|antiqua|book/, "palatino"], [/cambria|caladea/, "cambria"],
    [/didot|bodoni/, "didot"], [/georgia/, "georgia"], [/times|tinos|liberationserif/, "times"],
    [/calibri|carlito|candara/, "calibri"], [/verdana|dejavusans/, "verdana"], [/tahoma/, "tahoma"],
    [/trebuchet/, "trebuchet"], [/gill/, "gill"], [/avenir|century ?gothic|montserrat|futura/, "avenir"],
    [/optima/, "optima"], [/inter|segoe|roboto|sfpro|system|opensans|lato|sourcesans|noto ?sans/, "inter"],
    [/helvetica|arial|arimo|liberationsans|nimbus ?sans/, "helvetica"], [/courier|cousine/, "courier"],
    [/mono|consolas|menlo/, "mono"],
  ];
  for (const [re, id] of rules) if (re.test(n.replace(/[^a-z ]/g, ""))) return id;
  return kind === "serif" ? "georgia" : kind === "mono" ? "courier" : "helvetica";
}
