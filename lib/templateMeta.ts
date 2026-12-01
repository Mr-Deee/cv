// Template catalogue (no React here so the server can import it too).

export type TemplateMeta = {
  id: string;
  name: string;
  description: string;
  category: "Professional" | "Modern" | "Creative" | "Simple" | "Academic";
  defaultAccent: string;
  photo: boolean; // shows a profile photo when one is uploaded
  /** Only offered for CVs whose design was read from an upload (not in the public gallery). */
  fromUpload?: boolean;
};

export const TEMPLATES: TemplateMeta[] = [
  { id: "mystyle", name: "My style", description: "Your own design — read from your uploaded CV or built in the style editor", category: "Professional", defaultAccent: "#1e3a8a", photo: true, fromUpload: true },
  { id: "classic", name: "Classic", description: "Timeless single column with serif headings", category: "Professional", defaultAccent: "#1f2937", photo: false },
  { id: "modern", name: "Modern", description: "Coloured sidebar with skills and contact", category: "Modern", defaultAccent: "#2563eb", photo: true },
  { id: "minimal", name: "Minimal", description: "Plenty of white space, quiet typography", category: "Simple", defaultAccent: "#111827", photo: false },
  { id: "professional", name: "Professional", description: "Bold header band and two-column body", category: "Professional", defaultAccent: "#0f766e", photo: true },
  { id: "executive", name: "Executive", description: "Senior-level layout with strong hierarchy", category: "Professional", defaultAccent: "#7c2d12", photo: false },
  { id: "creative", name: "Creative", description: "Large colour block header with photo", category: "Creative", defaultAccent: "#db2777", photo: true },
  { id: "compact", name: "Compact", description: "Fits a lot on one page, great for experience-heavy CVs", category: "Simple", defaultAccent: "#4338ca", photo: false },
  { id: "elegant", name: "Elegant", description: "Centred serif design with refined details", category: "Creative", defaultAccent: "#a16207", photo: false },
  { id: "tech", name: "Developer", description: "Monospace accents and skill tags for tech roles", category: "Modern", defaultAccent: "#059669", photo: false },
  { id: "timeline", name: "Timeline", description: "Experience shown along a vertical timeline", category: "Modern", defaultAccent: "#7c3aed", photo: true },
  { id: "corporate", name: "Corporate", description: "Dark right-hand sidebar, very structured", category: "Professional", defaultAccent: "#1e3a8a", photo: true },
  { id: "academic", name: "Academic", description: "Label column layout for research & teaching", category: "Academic", defaultAccent: "#334155", photo: false },
  { id: "bold", name: "Bold", description: "Big name, heavy section bars, high impact", category: "Creative", defaultAccent: "#dc2626", photo: false },
  { id: "ats", name: "ATS Friendly", description: "Plain, parser-safe format for online applications", category: "Simple", defaultAccent: "#000000", photo: false },
  { id: "sidebar", name: "Soft Sidebar", description: "Light grey sidebar with round photo", category: "Modern", defaultAccent: "#0891b2", photo: true },
  { id: "banner", name: "Banner", description: "Full-width banner header with photo", category: "Creative", defaultAccent: "#ea580c", photo: true },
  { id: "slate", name: "Slate", description: "Dark header strip with a skills sidebar", category: "Professional", defaultAccent: "#0ea5e9", photo: false },
  { id: "geometric", name: "Geometric", description: "Angled colour header and round photo", category: "Creative", defaultAccent: "#7c3aed", photo: true },
  { id: "twotone", name: "Two-Tone", description: "Split header with tinted side column", category: "Modern", defaultAccent: "#0f766e", photo: true },
  { id: "infographic", name: "Infographic", description: "Skill rings and icon contact tiles", category: "Creative", defaultAccent: "#2563eb", photo: true },
  { id: "magazine", name: "Magazine", description: "Editorial serif name and pull-quote profile", category: "Creative", defaultAccent: "#b91c1c", photo: false },
  { id: "swiss", name: "Swiss", description: "Strict grid with a label column, bold type", category: "Simple", defaultAccent: "#dc2626", photo: false },
  { id: "monogram", name: "Monogram", description: "Centred, refined, with an initials badge", category: "Professional", defaultAccent: "#a16207", photo: true },
  { id: "ribbon", name: "Ribbon", description: "Full-width coloured section ribbons", category: "Modern", defaultAccent: "#be123c", photo: false },
  { id: "nordic", name: "Nordic", description: "Airy and light with a details column", category: "Simple", defaultAccent: "#0891b2", photo: false },
  { id: "midnight", name: "Midnight", description: "Dark sidebar with photo or initials", category: "Modern", defaultAccent: "#f59e0b", photo: true },
  { id: "headline", name: "Headline", description: "Recruiter-friendly with a core skills grid", category: "Professional", defaultAccent: "#1d4ed8", photo: false },
  { id: "mosaic", name: "Mosaic", description: "Sections laid out as soft colour cards", category: "Modern", defaultAccent: "#9333ea", photo: true },
];

export const TEMPLATE_IDS = TEMPLATES.map((t) => t.id);
export const DEFAULT_TEMPLATE = "modern";
export const getTemplateMeta = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES.find((t) => t.id === DEFAULT_TEMPLATE)!;
/** Templates anyone can start from (excludes the per-upload "Your CV's style"). */
export const GALLERY_TEMPLATES = TEMPLATES.filter((t) => !t.fromUpload);

export const ACCENTS = [
  "#111827", "#1f2937", "#2563eb", "#1e3a8a", "#0891b2", "#0f766e",
  "#059669", "#65a30d", "#a16207", "#ea580c", "#dc2626", "#db2777",
  "#7c3aed", "#4338ca", "#7c2d12", "#334155",
];
