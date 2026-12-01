// "Your CV's style": a template generated from the design read from an uploaded CV
// (colours, font, text sizes, header band, sidebar, heading lines and section placement).
import React from "react";
import type { DesignProfile } from "@/lib/types";
import { Blocks, Page, Photo, Stack, contactList, has, type TemplateProps } from "./shared";
import { fontStack } from "@/lib/fonts";

export const DEFAULT_DESIGN: DesignProfile = {
  source: "pdf",
  font: "sans",
  pageBg: "#ffffff",
  text: "#222222",
  muted: "#6b7280",
  sub: "#2563eb",
  heading: "#1e3a8a",
  sizes: { name: 34, title: 16, heading: 14, body: 13, small: 11.5 },
  nameColor: "#111827",
  titleColor: "#2563eb",
  nameBold: true,
  nameAlign: "left",
  headingBold: true,
  headingUpper: true,
  headingRule: { color: "#1e3a8a", thickness: 2 },
  header: null,
  sidebar: null,
  contactIn: "top",
  sideSections: [],
  order: ["summary", "experience", "education", "skills", "projects", "certifications", "languages", "custom", "interests", "references"],
};

const ALL = ["summary", "experience", "education", "skills", "projects", "certifications", "languages", "custom", "interests", "references"];

function lum(hex: string) {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

export default function StyleMatch({ data: d, accent }: TemplateProps) {
  const s = d.design ?? DEFAULT_DESIGN;
  // The colour picker drives the heading colour, so users can still recolour their own style.
  const headingColor = accent || s.heading;
  const name = d.personal.fullName || "Your Name";
  const bodyFont = fontStack(s.fontFamily, s.font);
  const headFont = fontStack(s.headingFamily ?? s.fontFamily, s.font);
  const hSpacing = s.headingSpacing ?? (s.headingUpper ? 1 : 0);
  const gap = s.sectionGap ?? 16;
  const photoRadius = s.photoShape === "square" ? 0 : s.photoShape === "rounded" ? 12 : "50%";

  const mkH = (color: string, rule: DesignProfile["headingRule"], size = s.sizes.heading) =>
    function H({ children }: { children: React.ReactNode }) {
      return (
        <h2
          style={{
            fontSize: size,
            fontFamily: headFont,
            fontWeight: s.headingBold ? 700 : 500,
            color,
            margin: 0,
            textTransform: s.headingUpper ? "uppercase" : "none",
            letterSpacing: hSpacing,
            paddingBottom: rule ? 3 : 0,
            borderBottom: rule ? `${rule.thickness}px solid ${rule.color === s.heading ? color : rule.color}` : undefined,
          }}
        >
          {children}
        </h2>
      );
    };

  const sb = s.sidebar;
  const sideOnDark = sb ? lum(sb.color) < 0.45 : false;
  const MainH = mkH(headingColor, s.headingRule);
  const SideH = mkH(sb ? (sb.heading === s.heading ? headingColor : sb.heading) : headingColor, s.headingRule ? { ...s.headingRule, color: sideOnDark ? sb!.text : s.headingRule.color } : null);
  const main = Blocks(d, { H: MainH, accent: s.sub, muted: s.muted, gap: 9 });
  const side = Blocks(d, { H: SideH, accent: sideOnDark ? sb!.text : s.sub, muted: sideOnDark ? sb!.text : s.muted, dates: "below", gap: 8 });

  const block = (b: ReturnType<typeof Blocks>, key: string, inSide: boolean): React.ReactNode => {
    switch (key) {
      case "summary": return b.summary();
      case "experience": return b.experience();
      case "education": return b.education();
      case "skills":
        if (!inSide) return b.skillsList();
        return has.skills(d) && (
          <section key="skills">
            <SideH>Skills</SideH>
            {d.skills.map((x) => <div key={x.id} style={{ marginTop: 4 }}>{x.name}</div>)}
          </section>
        );
      case "languages": return b.languages();
      case "certifications": return b.certifications();
      case "projects": return b.projects();
      case "references": return inSide ? b.referencesStack() : b.references();
      case "interests": return b.interests();
      case "custom": return b.custom();
      default: return null;
    }
  };

  const sideKeys = sb ? s.sideSections.filter((k) => ALL.includes(k)) : [];
  const mainKeys = [...s.order.filter((k) => ALL.includes(k) && !sideKeys.includes(k))];
  for (const k of ALL) if (!mainKeys.includes(k) && !sideKeys.includes(k)) mainKeys.push(k);

  const contacts = contactList(d);
  const contactLine = (color: string) =>
    contacts.length > 0 && (
      <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 16px", marginTop: 8, fontSize: s.sizes.small + 0.5, color, justifyContent: s.nameAlign === "center" ? "center" : "flex-start" }}>
        {contacts.map((c) => <span key={c.key}>{c.value}</span>)}
      </div>
    );

  const head = (onBand: boolean) => (
    <div style={{ display: "flex", alignItems: "center", gap: 20, justifyContent: s.nameAlign === "center" ? "center" : "flex-start", textAlign: s.nameAlign }}>
      {d.personal.photo && <Photo src={d.personal.photo} size={Math.round(s.sizes.name * 2.6)} radius={photoRadius} border={onBand ? "3px solid rgba(255,255,255,.6)" : undefined} />}
      <div>
        <h1 style={{ margin: 0, fontFamily: headFont, fontSize: s.sizes.name, fontWeight: s.nameBold ? 700 : 400, color: s.nameColor, lineHeight: 1.1, letterSpacing: s.nameSpacing ?? 0 }}>{name}</h1>
        {d.personal.jobTitle && <div style={{ fontSize: s.sizes.title, color: s.titleColor, marginTop: 4 }}>{d.personal.jobTitle}</div>}
        {s.contactIn !== "sidebar" && contactLine(onBand ? s.titleColor : s.muted)}
      </div>
    </div>
  );

  const sideContent = sb && (
    <Stack gap={Math.max(10, gap + 2)}>
      {s.contactIn === "sidebar" && contacts.length > 0 && (
        <section>
          <SideH>Contact</SideH>
          {contacts.map((c) => <div key={c.key} style={{ marginTop: 5, wordBreak: "break-word" }}>{c.value}</div>)}
        </section>
      )}
      {sideKeys.map((k) => block(side, k, true))}
    </Stack>
  );
  const mainContent = <Stack gap={gap}>{mainKeys.map((k) => block(main, k, false))}</Stack>;

  const headerEl = s.header ? (
    <header style={{ background: s.header.color, minHeight: s.header.height, padding: "28px 40px", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: s.nameAlign === "center" ? "center" : "flex-start" }}>
      {head(true)}
    </header>
  ) : null;

  const sideEl = sb && (
    <aside style={{ width: sb.width, flexShrink: 0, background: sb.color, color: sb.text, padding: "24px 22px", boxSizing: "border-box", fontSize: s.sizes.body - 1 }}>
      {sideContent}
    </aside>
  );

  return (
    <Page font={bodyFont} style={{ background: s.pageBg, color: s.text, fontSize: s.sizes.body, lineHeight: s.lineHeight ?? 1.45 }}>
      {sb?.full ? (
        <div style={{ display: "flex", flexDirection: sb.side === "left" ? "row" : "row-reverse", minHeight: 1123 }}>
          {sideEl}
          <div style={{ flex: 1, minWidth: 0 }}>
            {headerEl ?? <div style={{ padding: "36px 36px 8px" }}>{head(false)}</div>}
            <div style={{ padding: "20px 36px 36px" }}>{mainContent}</div>
          </div>
        </div>
      ) : (
        <>
          {headerEl ?? <div style={{ padding: "40px 44px 6px" }}>{head(false)}</div>}
          {sb ? (
            <div style={{ display: "flex", flexDirection: sb.side === "left" ? "row" : "row-reverse", minHeight: 1123 - (s.header?.height ?? 120) }}>
              {sideEl}
              <div style={{ flex: 1, minWidth: 0, padding: "24px 34px" }}>{mainContent}</div>
            </div>
          ) : (
            <div style={{ padding: "22px 44px 40px" }}>{mainContent}</div>
          )}
        </>
      )}
    </Page>
  );
}
