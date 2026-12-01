// Shared CV data model used by the editor, the templates and the API.

export type Personal = {
  fullName: string;
  jobTitle: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
  photo: string; // data URL (resized client-side) or ""
};

export type Experience = {
  id: string;
  jobTitle: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
};

export type Education = {
  id: string;
  degree: string;
  school: string;
  location: string;
  startDate: string;
  endDate: string;
  description: string;
};

export type Skill = { id: string; name: string; level: number }; // level 1–5
export type Language = { id: string; name: string; level: string };
export type Certification = { id: string; name: string; issuer: string; date: string };
export type Project = { id: string; name: string; link: string; description: string };
export type Reference = { id: string; name: string; position: string; company: string; contact: string };

/** A section the user adds themselves (Awards, Volunteering, Publications…). */
export type CustomItem = { id: string; title: string; subtitle: string; date: string; description: string };
export type CustomSection = { id: string; title: string; items: CustomItem[] };

/** Design read from an uploaded CV, used by the "Your CV's style" template. Sizes are px on a 794px-wide A4 page. */
export type DesignProfile = {
  source: "pdf" | "docx";
  font: "sans" | "serif" | "mono";
  pageBg: string;
  text: string; // body text colour
  muted: string; // dates, small print
  sub: string; // secondary lines (employer, school)
  heading: string; // section heading colour (main column)
  sizes: { name: number; title: number; heading: number; body: number; small: number };
  nameColor: string;
  titleColor: string;
  nameBold: boolean;
  nameAlign: "left" | "center";
  headingBold: boolean;
  headingUpper: boolean;
  headingRule: { color: string; thickness: number } | null;
  header: { color: string; height: number } | null;
  sidebar: { side: "left" | "right"; color: string; width: number; text: string; heading: string; full: boolean } | null;
  contactIn: "header" | "sidebar" | "top";
  sideSections: string[]; // section keys shown in the sidebar
  order: string[]; // section keys in the main column, in order
  // Fine-tuning from the style editor (optional so older saved designs keep working).
  fontFamily?: string; // FONT_CHOICES id for body text
  headingFamily?: string; // FONT_CHOICES id for name and headings
  headingSpacing?: number; // letter spacing of headings, px
  nameSpacing?: number; // letter spacing of the name, px
  sectionGap?: number; // space between sections, px
  lineHeight?: number; // body line height
  photoShape?: "circle" | "rounded" | "square";
};

export type ResumeData = {
  personal: Personal;
  summary: string;
  experience: Experience[];
  education: Education[];
  skills: Skill[];
  languages: Language[];
  certifications: Certification[];
  projects: Project[];
  references: Reference[];
  interests: string;
  /** Plain text of an uploaded CV, kept so the editor can show the original side by side. "" if not imported. */
  source: string;
  custom: CustomSection[];
  design: DesignProfile | null;
  /** The design as first read from the upload, so the style editor can reset to it. */
  designOriginal: DesignProfile | null;
};

export type ResumeRecord = {
  id: string;
  title: string;
  template: string;
  accent: string;
  data: ResumeData;
  createdAt: string;
  updatedAt: string;
};

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export const emptyResume = (): ResumeData => ({
  personal: {
    fullName: "",
    jobTitle: "",
    email: "",
    phone: "",
    location: "",
    website: "",
    linkedin: "",
    github: "",
    photo: "",
  },
  summary: "",
  experience: [],
  education: [],
  skills: [],
  languages: [],
  certifications: [],
  projects: [],
  references: [],
  interests: "",
  source: "",
  custom: [],
  design: null,
  designOriginal: null,
});

/** Fills in any missing keys so older saved CVs keep working as the model grows. */
export function normalizeResume(input: unknown): ResumeData {
  const base = emptyResume();
  if (!input || typeof input !== "object") return base;
  const d = input as Partial<ResumeData>;
  const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  return {
    personal: { ...base.personal, ...(d.personal ?? {}) },
    summary: typeof d.summary === "string" ? d.summary : "",
    experience: arr(d.experience),
    education: arr(d.education),
    skills: arr(d.skills),
    languages: arr(d.languages),
    certifications: arr(d.certifications),
    projects: arr(d.projects),
    references: arr(d.references),
    interests: typeof d.interests === "string" ? d.interests : "",
    source: typeof d.source === "string" ? d.source.slice(0, 200_000) : "",
    custom: arr<CustomSection>(d.custom)
      .filter((c) => c && typeof c === "object")
      .map((c) => ({ id: String(c.id || uid()), title: String(c.title ?? ""), items: arr<CustomItem>(c.items) })),
    design: d.design && typeof d.design === "object" ? (d.design as DesignProfile) : null,
    designOriginal: d.designOriginal && typeof d.designOriginal === "object" ? (d.designOriginal as DesignProfile) : null,
  };
}

/** Sample content used for template previews and as a starting point. */
export const sampleResume: ResumeData = {
  personal: {
    fullName: "Ama Mensah",
    jobTitle: "Senior Product Manager",
    email: "ama.mensah@email.com",
    phone: "+233 24 123 4567",
    location: "Accra, Ghana",
    website: "amamensah.com",
    linkedin: "linkedin.com/in/amamensah",
    github: "",
    photo: "",
  },
  summary:
    "Product manager with 8+ years building digital banking and payments products used by over two million customers across West Africa. Known for turning customer research into clear roadmaps and shipping on time with cross-functional teams.",
  experience: [
    {
      id: "e1",
      jobTitle: "Senior Product Manager",
      company: "Volta Digital Bank",
      location: "Accra",
      startDate: "2021-03",
      endDate: "",
      current: true,
      description:
        "Led the mobile app relaunch, growing monthly active users by 64%\nIntroduced mobile money interoperability, cutting transfer failures by 40%\nManaged a team of 3 PMs and 18 engineers across two squads",
    },
    {
      id: "e2",
      jobTitle: "Product Manager",
      company: "PaySwift Ghana",
      location: "Accra",
      startDate: "2018-01",
      endDate: "2021-02",
      current: false,
      description:
        "Launched merchant QR payments in 6 months, onboarding 12,000 merchants\nOwned pricing experiments that lifted revenue per merchant by 22%",
    },
    {
      id: "e3",
      jobTitle: "Business Analyst",
      company: "Gold Coast Consulting",
      location: "Kumasi",
      startDate: "2015-06",
      endDate: "2017-12",
      current: false,
      description: "Mapped processes and requirements for core-banking migrations at three banks",
    },
  ],
  education: [
    {
      id: "ed1",
      degree: "MBA, Strategy & Innovation",
      school: "University of Ghana Business School",
      location: "Legon",
      startDate: "2019",
      endDate: "2021",
      description: "",
    },
    {
      id: "ed2",
      degree: "BSc Computer Science",
      school: "KNUST",
      location: "Kumasi",
      startDate: "2011",
      endDate: "2015",
      description: "First Class Honours",
    },
  ],
  skills: [
    { id: "s1", name: "Product strategy", level: 5 },
    { id: "s2", name: "User research", level: 4 },
    { id: "s3", name: "Data analysis & SQL", level: 4 },
    { id: "s4", name: "Agile / Scrum", level: 5 },
    { id: "s5", name: "Payments & fintech", level: 5 },
    { id: "s6", name: "Stakeholder management", level: 4 },
  ],
  languages: [
    { id: "l1", name: "English", level: "Fluent" },
    { id: "l2", name: "Twi", level: "Native" },
    { id: "l3", name: "French", level: "Intermediate" },
  ],
  certifications: [
    { id: "c1", name: "Certified Scrum Product Owner", issuer: "Scrum Alliance", date: "2020" },
    { id: "c2", name: "Google Data Analytics", issuer: "Google", date: "2022" },
  ],
  projects: [
    {
      id: "p1",
      name: "Susu Savings Feature",
      link: "",
      description: "Digital version of traditional group savings; 150k users in first year",
    },
  ],
  references: [
    {
      id: "r1",
      name: "Kwame Owusu",
      position: "Chief Product Officer",
      company: "Volta Digital Bank",
      contact: "kwame.owusu@email.com",
    },
  ],
  interests: "Mentoring, Highlife music, Hiking, Chess",
  source: "",
  custom: [],
  design: null,
  designOriginal: null,
};
