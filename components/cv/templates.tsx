import React from "react";
import {
  Blocks,
  FONTS,
  Page,
  Photo,
  Stack,
  contactList,
  dateRange,
  Desc,
  fmtDate,
  has,
  interestsList,
  type TemplateProps,
  Columns,
  customSections,
} from "./shared";
import { MORE_TEMPLATES } from "./templates2";
import StyleMatch from "./styleTemplate";

const name = (d: TemplateProps["data"]) => d.personal.fullName || "Your Name";

/* 1. CLASSIC ---------------------------------------------------------------- */
function Classic({ data: d, accent }: TemplateProps) {
  const H = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontFamily: FONTS.serif, fontSize: 15, letterSpacing: 2, textTransform: "uppercase", color: accent, margin: 0, paddingBottom: 3, borderBottom: `1.5px solid ${accent}` }}>
      {children}
    </h2>
  );
  const b = Blocks(d, { H, accent, muted: "#555" });
  return (
    <Page font={FONTS.serif} style={{ padding: "48px 56px" }}>
      <header style={{ textAlign: "center", marginBottom: 20 }}>
        <h1 style={{ fontSize: 32, margin: 0, color: accent, letterSpacing: 1 }}>{name(d)}</h1>
        {d.personal.jobTitle && <div style={{ fontSize: 15, fontStyle: "italic", marginTop: 2 }}>{d.personal.jobTitle}</div>}
        <div style={{ marginTop: 8, fontSize: 12, color: "#444" }}>{contactList(d).map((c) => c.value).join("  |  ")}</div>
      </header>
      <Stack>
        {b.summary()}
        {b.experience()}
        {b.education()}
        {b.projects()}
        {b.certifications()}
        {b.skillsList()}
        {b.languages()}
        {b.interests()}
        {b.custom()}
        {b.references()}
      </Stack>
    </Page>
  );
}

/* 2. MODERN ----------------------------------------------------------------- */
function Modern({ data: d, accent }: TemplateProps) {
  const SH = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontSize: 12, letterSpacing: 2, textTransform: "uppercase", margin: 0, paddingBottom: 4, borderBottom: "1px solid rgba(255,255,255,.35)" }}>{children}</h2>
  );
  const MH = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontSize: 15, textTransform: "uppercase", letterSpacing: 1.5, color: accent, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ width: 18, height: 3, background: accent, display: "inline-block" }} />
      {children}
    </h2>
  );
  const side = Blocks(d, { H: SH, accent: "#fff", muted: "rgba(255,255,255,.75)" });
  const main = Blocks(d, { H: MH, accent });
  return (
    <Page style={{ display: "flex" }}>
      <aside style={{ width: 250, background: accent, color: "#fff", padding: "40px 24px", boxSizing: "border-box" }}>
        <Stack gap={22}>
          {d.personal.photo && (
            <div style={{ display: "flex", justifyContent: "center" }}>
              <Photo src={d.personal.photo} size={130} border="4px solid rgba(255,255,255,.4)" />
            </div>
          )}
          {contactList(d).length > 0 && (
            <section>
              <SH>Contact</SH>
              {contactList(d).map((c) => (
                <div key={c.key} style={{ marginTop: 7, fontSize: 12, wordBreak: "break-word" }}>
                  <div style={{ opacity: 0.7, fontSize: 10.5, textTransform: "uppercase", letterSpacing: 1 }}>{c.label}</div>
                  {c.value}
                </div>
              ))}
            </section>
          )}
          {side.skillsBars("#fff", "rgba(255,255,255,.25)")}
          {side.languages()}
          {side.interests()}
        </Stack>
      </aside>
      <main style={{ flex: 1, padding: "44px 36px" }}>
        <h1 style={{ fontSize: 34, margin: 0, color: "#111827", lineHeight: 1.1 }}>{name(d)}</h1>
        {d.personal.jobTitle && <div style={{ fontSize: 16, color: accent, fontWeight: 600, marginTop: 4 }}>{d.personal.jobTitle}</div>}
        <div style={{ height: 22 }} />
        <Stack>
          {main.summary()}
          {main.experience()}
          {main.education()}
          {main.projects()}
          {main.certifications()}
          {main.custom()}
          {main.references()}
        </Stack>
      </main>
    </Page>
  );
}

/* 3. MINIMAL ---------------------------------------------------------------- */
function Minimal({ data: d, accent }: TemplateProps) {
  const H = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontSize: 11, fontWeight: 600, letterSpacing: 3, textTransform: "uppercase", color: "#9ca3af", margin: 0 }}>{children}</h2>
  );
  const b = Blocks(d, { H, accent, gap: 12 });
  return (
    <Page style={{ padding: "64px 72px" }}>
      <h1 style={{ fontSize: 30, fontWeight: 300, margin: 0, color: accent, letterSpacing: -0.5 }}>{name(d)}</h1>
      {d.personal.jobTitle && <div style={{ fontSize: 14, color: "#6b7280", marginTop: 4 }}>{d.personal.jobTitle}</div>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 18px", marginTop: 12, fontSize: 12, color: "#4b5563" }}>
        {contactList(d).map((c) => (
          <span key={c.key}>{c.value}</span>
        ))}
      </div>
      <div style={{ height: 32 }} />
      <Stack gap={26}>
        {b.summary()}
        {b.experience()}
        {b.education()}
        {b.projects()}
        {b.skillsList()}
        {b.certifications()}
        {b.languages()}
        {b.interests()}
        {b.custom()}
        {b.references()}
      </Stack>
    </Page>
  );
}

/* 4. PROFESSIONAL ----------------------------------------------------------- */
function Professional({ data: d, accent }: TemplateProps) {
  const H = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontSize: 14, fontWeight: 700, color: accent, textTransform: "uppercase", letterSpacing: 1, margin: 0, borderBottom: "2px solid #e5e7eb", paddingBottom: 4 }}>
      {children}
    </h2>
  );
  const b = Blocks(d, { H, accent });
  return (
    <Page>
      <header style={{ background: accent, color: "#fff", padding: "34px 44px", display: "flex", alignItems: "center", gap: 24 }}>
        <Photo src={d.personal.photo} size={96} radius={10} border="3px solid rgba(255,255,255,.5)" />
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 32, margin: 0 }}>{name(d)}</h1>
          {d.personal.jobTitle && <div style={{ fontSize: 15, opacity: 0.9 }}>{d.personal.jobTitle}</div>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 16px", marginTop: 10, fontSize: 12 }}>
            {contactList(d).map((c) => (
              <span key={c.key}>
                <span style={{ opacity: 0.7 }}>{c.icon}</span> {c.value}
              </span>
            ))}
          </div>
        </div>
      </header>
      <div style={{ padding: "30px 44px" }}>
        <Columns left={65} gap={30}>
        <div>
          <Stack>
            {b.summary()}
            {b.experience()}
            {b.projects()}
            {b.custom()}
            {b.references()}
          </Stack>
        </div>
        <div>
          <Stack>
            {b.education()}
            {b.skillsDots()}
            {b.certifications()}
            {b.languages()}
            {b.interests()}
          </Stack>
        </div>
        </Columns>
      </div>
    </Page>
  );
}

/* 5. EXECUTIVE -------------------------------------------------------------- */
function Executive({ data: d, accent }: TemplateProps) {
  const H = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontFamily: FONTS.serif, fontSize: 17, fontWeight: 700, color: accent, margin: 0, display: "flex", alignItems: "center", gap: 12 }}>
      {children}
      <span style={{ flex: 1, height: 1, background: `${accent}55` }} />
    </h2>
  );
  const b = Blocks(d, { H, accent, muted: "#57534e" });
  return (
    <Page style={{ padding: "50px 56px", borderTop: `10px solid ${accent}` }}>
      <h1 style={{ fontFamily: FONTS.serif, fontSize: 38, margin: 0, color: "#1c1917", fontWeight: 700 }}>{name(d)}</h1>
      {d.personal.jobTitle && <div style={{ fontSize: 15, letterSpacing: 3, textTransform: "uppercase", color: accent, marginTop: 4 }}>{d.personal.jobTitle}</div>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 22px", marginTop: 12, fontSize: 12, color: "#44403c" }}>
        {contactList(d).map((c) => (
          <span key={c.key}>{c.value}</span>
        ))}
      </div>
      <div style={{ height: 26 }} />
      <Stack gap={20}>
        {b.summary()}
        {b.experience()}
        {b.education()}
        {has.skills(d) && (
          <section>
            <H>Core Competencies</H>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "4px 16px", marginTop: 8 }}>
              {d.skills.map((s) => (
                <div key={s.id}>▪ {s.name}</div>
              ))}
            </div>
          </section>
        )}
        {b.certifications()}
        {b.projects()}
        {b.languages()}
        {b.custom()}
        {b.references()}
      </Stack>
    </Page>
  );
}

/* 6. CREATIVE --------------------------------------------------------------- */
function Creative({ data: d, accent }: TemplateProps) {
  const H = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontFamily: FONTS.display, fontSize: 18, margin: 0, color: "#111" }}>
      <span style={{ background: `linear-gradient(transparent 60%, ${accent}55 60%)`, padding: "0 2px" }}>{children}</span>
    </h2>
  );
  const b = Blocks(d, { H, accent, bullet: "›" });
  return (
    <Page>
      <header style={{ background: accent, color: "#fff", padding: "40px 48px 56px", position: "relative" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
          <Photo src={d.personal.photo} size={120} border="5px solid #fff" />
          <div>
            <h1 style={{ fontFamily: FONTS.display, fontSize: 40, margin: 0, lineHeight: 1 }}>{name(d)}</h1>
            {d.personal.jobTitle && <div style={{ fontSize: 17, marginTop: 6, opacity: 0.95 }}>{d.personal.jobTitle}</div>}
          </div>
        </div>
      </header>
      <div style={{ margin: "-26px 48px 0", background: "#fff", borderRadius: 10, boxShadow: "0 4px 18px rgba(0,0,0,.08)", padding: "12px 18px", display: "flex", flexWrap: "wrap", gap: "4px 20px", fontSize: 12, position: "relative" }}>
        {contactList(d).map((c) => (
          <span key={c.key}>
            <b style={{ color: accent }}>{c.icon}</b> {c.value}
          </span>
        ))}
      </div>
      <div style={{ padding: "26px 48px 40px" }}>
        <Columns left={64} gap={30}>
        <div>
          <Stack>
            {b.summary()}
            {b.experience()}
            {b.projects()}
          </Stack>
        </div>
        <div>
          <Stack>
            {b.skillsTags({ borderRadius: 20 })}
            {b.education()}
            {b.languages()}
            {b.certifications()}
            {b.interests()}
            {b.custom()}
            {b.referencesStack()}
          </Stack>
        </div>
        </Columns>
      </div>
    </Page>
  );
}

/* 7. COMPACT ---------------------------------------------------------------- */
function Compact({ data: d, accent }: TemplateProps) {
  const H = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: 1.5, color: "#fff", background: accent, margin: 0, padding: "3px 8px", borderRadius: 3 }}>{children}</h2>
  );
  const b = Blocks(d, { H, accent, gap: 7 });
  return (
    <Page style={{ padding: "34px 40px", fontSize: 12, lineHeight: 1.38 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", borderBottom: `3px solid ${accent}`, paddingBottom: 10 }}>
        <div>
          <h1 style={{ fontSize: 28, margin: 0, color: accent }}>{name(d)}</h1>
          {d.personal.jobTitle && <div style={{ fontWeight: 600 }}>{d.personal.jobTitle}</div>}
        </div>
        <div style={{ textAlign: "right", fontSize: 11.5, color: "#374151" }}>
          {contactList(d).map((c) => (
            <div key={c.key}>{c.value}</div>
          ))}
        </div>
      </div>
      <div style={{ height: 14 }} />
      <Stack gap={13}>
        {b.summary()}
        {b.experience()}
        <Columns left={50} gap={18}>
          <Stack gap={13}>
            {b.education()}
            {b.certifications()}
          </Stack>
          <Stack gap={13}>
            {b.skillsDots()}
            {b.languages()}
            {b.interests()}
          </Stack>
        </Columns>
        {b.projects()}
        {b.custom()}
        {b.references()}
      </Stack>
    </Page>
  );
}

/* 8. ELEGANT ---------------------------------------------------------------- */
function Elegant({ data: d, accent }: TemplateProps) {
  const H = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontFamily: FONTS.serif, fontWeight: 400, fontSize: 16, letterSpacing: 4, textTransform: "uppercase", textAlign: "center", color: "#292524", margin: 0, display: "flex", alignItems: "center", gap: 14 }}>
      <span style={{ flex: 1, height: 1, background: accent }} />
      <span style={{ color: accent }}>◆</span>
      {children}
      <span style={{ color: accent }}>◆</span>
      <span style={{ flex: 1, height: 1, background: accent }} />
    </h2>
  );
  const b = Blocks(d, { H, accent, muted: "#78716c" });
  return (
    <Page font={FONTS.serif} style={{ padding: "54px 60px", border: `1px solid ${accent}`, outline: `6px solid #fff`, outlineOffset: -14 }}>
      <header style={{ textAlign: "center" }}>
        {d.personal.photo && (
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
            <Photo src={d.personal.photo} size={100} border={`2px solid ${accent}`} />
          </div>
        )}
        <h1 style={{ fontSize: 36, fontWeight: 400, letterSpacing: 6, textTransform: "uppercase", margin: 0 }}>{name(d)}</h1>
        {d.personal.jobTitle && <div style={{ fontStyle: "italic", color: accent, fontSize: 15, marginTop: 4 }}>{d.personal.jobTitle}</div>}
        <div style={{ fontSize: 12, color: "#57534e", marginTop: 10 }}>{contactList(d).map((c) => c.value).join("  ◦  ")}</div>
      </header>
      <div style={{ height: 24 }} />
      <Stack gap={20}>
        {b.summary()}
        {b.experience()}
        {b.education()}
        {b.skillsList()}
        {b.certifications()}
        {b.projects()}
        {b.languages()}
        {b.interests()}
        {b.custom()}
        {b.references()}
      </Stack>
    </Page>
  );
}

/* 9. DEVELOPER -------------------------------------------------------------- */
function Tech({ data: d, accent }: TemplateProps) {
  const H = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontFamily: FONTS.mono, fontSize: 14, margin: 0, color: accent }}>
      <span style={{ color: "#9ca3af" }}>## </span>
      {String(children).toLowerCase()}
    </h2>
  );
  const b = Blocks(d, { H, accent, bullet: "▹" });
  return (
    <Page style={{ padding: "44px 50px" }}>
      <div style={{ fontFamily: FONTS.mono, color: "#9ca3af", fontSize: 12 }}>{"// hello, world"}</div>
      <h1 style={{ fontFamily: FONTS.mono, fontSize: 30, margin: "2px 0 0", color: "#111827" }}>
        {name(d)}
        <span style={{ color: accent }}>_</span>
      </h1>
      {d.personal.jobTitle && <div style={{ fontSize: 15, color: accent, fontWeight: 600 }}>{d.personal.jobTitle}</div>}
      <div style={{ fontFamily: FONTS.mono, display: "flex", flexWrap: "wrap", gap: "2px 18px", marginTop: 10, fontSize: 11.5, color: "#374151" }}>
        {contactList(d).map((c) => (
          <span key={c.key}>
            <span style={{ color: accent }}>{c.key}:</span> {c.value}
          </span>
        ))}
      </div>
      <div style={{ height: 22 }} />
      <Stack>
        {b.summary()}
        {b.skillsTags({ fontFamily: FONTS.mono, fontWeight: 500, border: `1px solid ${accent}55`, background: `${accent}0d` })}
        {b.experience()}
        {b.projects()}
        {b.education()}
        {b.certifications()}
        {b.languages()}
        {b.interests()}
        {b.custom()}
        {b.references()}
      </Stack>
    </Page>
  );
}

/* 10. TIMELINE -------------------------------------------------------------- */
function Timeline({ data: d, accent }: TemplateProps) {
  const H = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontSize: 15, fontWeight: 800, textTransform: "uppercase", letterSpacing: 1.5, color: accent, margin: 0 }}>{children}</h2>
  );
  const b = Blocks(d, { H, accent });
  const Track = ({ items }: { items: { id: string; title: string; sub: string; date: string; desc: string }[] }) => (
    <div style={{ marginTop: 10, borderLeft: `2px solid ${accent}40`, marginLeft: 6, paddingLeft: 20 }}>
      {items.map((it) => (
        <div key={it.id} style={{ position: "relative", marginBottom: 14, breakInside: "avoid" }}>
          <span style={{ position: "absolute", left: -28, top: 3, width: 12, height: 12, borderRadius: 12, background: "#fff", border: `3px solid ${accent}` }} />
          <div style={{ fontSize: 11.5, fontWeight: 700, color: accent }}>{it.date}</div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{it.title}</div>
          <div style={{ color: "#6b7280" }}>{it.sub}</div>
          <Desc text={it.desc} />
        </div>
      ))}
    </div>
  );
  return (
    <Page style={{ padding: "44px 50px" }}>
      <header style={{ display: "flex", alignItems: "center", gap: 22, paddingBottom: 18, borderBottom: "1px solid #e5e7eb" }}>
        <Photo src={d.personal.photo} size={90} />
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 32, margin: 0 }}>{name(d)}</h1>
          {d.personal.jobTitle && <div style={{ fontSize: 15, color: accent, fontWeight: 600 }}>{d.personal.jobTitle}</div>}
        </div>
        <div style={{ fontSize: 11.5, textAlign: "right", color: "#4b5563" }}>
          {contactList(d).map((c) => (
            <div key={c.key}>{c.value}</div>
          ))}
        </div>
      </header>
      <div style={{ height: 20 }} />
      <Stack>
        {b.summary()}
        {has.experience(d) && (
          <section>
            <H>Experience</H>
            <Track
              items={d.experience.map((e) => ({
                id: e.id,
                title: e.jobTitle,
                sub: [e.company, e.location].filter(Boolean).join(" · "),
                date: dateRange(e.startDate, e.endDate, e.current),
                desc: e.description,
              }))}
            />
          </section>
        )}
        {has.education(d) && (
          <section>
            <H>Education</H>
            <Track
              items={d.education.map((e) => ({
                id: e.id,
                title: e.degree,
                sub: [e.school, e.location].filter(Boolean).join(" · "),
                date: dateRange(e.startDate, e.endDate),
                desc: e.description,
              }))}
            />
          </section>
        )}
        <Columns left={50} gap={24}>
          <Stack>
            {b.skillsBars()}
            {b.interests()}
          </Stack>
          <Stack>
            {b.languages()}
            {b.certifications()}
          </Stack>
        </Columns>
        {b.projects()}
        {b.custom()}
        {b.references()}
      </Stack>
    </Page>
  );
}

/* 11. CORPORATE ------------------------------------------------------------- */
function Corporate({ data: d, accent }: TemplateProps) {
  const MH = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontSize: 14, fontWeight: 800, textTransform: "uppercase", letterSpacing: 1.2, color: accent, margin: 0, paddingLeft: 10, borderLeft: `4px solid ${accent}` }}>{children}</h2>
  );
  const SH = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, color: "#fff", margin: 0, opacity: 0.9 }}>{children}</h2>
  );
  const main = Blocks(d, { H: MH, accent });
  const side = Blocks(d, { H: SH, accent: "#e5e7eb", muted: "#cbd5e1" });
  return (
    <Page style={{ display: "flex" }}>
      <main style={{ flex: 1, padding: "44px 34px 40px 44px" }}>
        <h1 style={{ fontSize: 34, margin: 0, color: "#0f172a", lineHeight: 1.1 }}>{name(d)}</h1>
        {d.personal.jobTitle && <div style={{ fontSize: 15, color: accent, fontWeight: 700, marginTop: 4, textTransform: "uppercase", letterSpacing: 1 }}>{d.personal.jobTitle}</div>}
        <div style={{ height: 22 }} />
        <Stack>
          {main.summary()}
          {main.experience()}
          {main.education()}
          {main.projects()}
          {main.custom()}
          {main.references()}
        </Stack>
      </main>
      <aside style={{ width: 240, background: "#0f172a", color: "#e2e8f0", padding: "40px 22px", boxSizing: "border-box" }}>
        <Stack gap={22}>
          {d.personal.photo && (
            <div style={{ display: "flex", justifyContent: "center" }}>
              <Photo src={d.personal.photo} size={120} radius={8} border={`3px solid ${accent}`} />
            </div>
          )}
          {contactList(d).length > 0 && (
            <section>
              <SH>Contact</SH>
              {contactList(d).map((c) => (
                <div key={c.key} style={{ marginTop: 8, fontSize: 12, wordBreak: "break-word" }}>
                  <span style={{ color: "#94a3b8" }}>{c.label}</span>
                  <br />
                  {c.value}
                </div>
              ))}
            </section>
          )}
          {side.skillsBars(accent === "#000000" ? "#fff" : lighten(accent), "#334155")}
          {side.certifications()}
          {side.languages()}
          {side.interests()}
        </Stack>
      </aside>
    </Page>
  );
}

function lighten(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * 0.35);
  const r = mix((n >> 16) & 255), g = mix((n >> 8) & 255), b = mix(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/* 12. ACADEMIC -------------------------------------------------------------- */
function Academic({ data: d, accent }: TemplateProps) {
  const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <section style={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: 18, borderTop: "1px solid #e2e8f0", paddingTop: 12 }}>
      <h2 style={{ fontFamily: FONTS.serif, fontSize: 14, fontWeight: 700, color: accent, margin: 0 }}>{label}</h2>
      <div>{children}</div>
    </section>
  );
  const Dated = ({ date, title, sub, desc }: { date: string; title: string; sub: string; desc: string }) => (
    <div style={{ marginBottom: 10, breakInside: "avoid" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
        <b>{title}</b>
        <span style={{ color: "#64748b", fontSize: 12, whiteSpace: "nowrap" }}>{date}</span>
      </div>
      <div style={{ fontStyle: "italic", color: "#475569" }}>{sub}</div>
      <Desc text={desc} />
    </div>
  );
  return (
    <Page font={FONTS.serif} style={{ padding: "50px 56px" }}>
      <h1 style={{ fontSize: 30, margin: 0, color: "#0f172a" }}>{name(d)}</h1>
      {d.personal.jobTitle && <div style={{ fontSize: 15, color: accent }}>{d.personal.jobTitle}</div>}
      <div style={{ fontSize: 12, color: "#475569", marginTop: 8 }}>{contactList(d).map((c) => c.value).join(" · ")}</div>
      <div style={{ height: 22 }} />
      <Stack gap={14}>
        {has.summary(d) && <Row label="Profile">{d.summary}</Row>}
        {has.education(d) && (
          <Row label="Education">
            {d.education.map((e) => (
              <Dated key={e.id} date={dateRange(e.startDate, e.endDate)} title={e.degree} sub={[e.school, e.location].filter(Boolean).join(", ")} desc={e.description} />
            ))}
          </Row>
        )}
        {has.experience(d) && (
          <Row label="Experience">
            {d.experience.map((e) => (
              <Dated key={e.id} date={dateRange(e.startDate, e.endDate, e.current)} title={e.jobTitle} sub={[e.company, e.location].filter(Boolean).join(", ")} desc={e.description} />
            ))}
          </Row>
        )}
        {has.projects(d) && (
          <Row label="Research & Projects">
            {d.projects.map((p) => (
              <Dated key={p.id} date="" title={p.name} sub={p.link} desc={p.description} />
            ))}
          </Row>
        )}
        {has.certifications(d) && (
          <Row label="Certifications">
            {d.certifications.map((c) => (
              <div key={c.id}>
                {c.name}
                {c.issuer && `, ${c.issuer}`} {c.date && <span style={{ color: "#64748b" }}>({fmtDate(c.date)})</span>}
              </div>
            ))}
          </Row>
        )}
        {has.skills(d) && <Row label="Skills">{d.skills.map((s) => s.name).join(", ")}</Row>}
        {has.languages(d) && <Row label="Languages">{d.languages.map((l) => `${l.name}${l.level ? ` (${l.level})` : ""}`).join(", ")}</Row>}
        {has.interests(d) && <Row label="Interests">{interestsList(d).join(", ")}</Row>}
        {customSections(d).map((sec) => (
          <Row key={sec.id} label={sec.title || "Additional"}>
            {sec.items.map((it) => (
              <Dated key={it.id} date={fmtDate(it.date)} title={it.title} sub={it.subtitle} desc={it.description} />
            ))}
          </Row>
        ))}
        {has.references(d) && (
          <Row label="Referees">
            {d.references.map((r) => (
              <div key={r.id} style={{ marginBottom: 6 }}>
                <b>{r.name}</b>, {[r.position, r.company].filter(Boolean).join(", ")}
                {r.contact && <div style={{ fontSize: 12, color: "#475569" }}>{r.contact}</div>}
              </div>
            ))}
          </Row>
        )}
      </Stack>
    </Page>
  );
}

/* 13. BOLD ------------------------------------------------------------------ */
function Bold({ data: d, accent }: TemplateProps) {
  const H = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontFamily: FONTS.display, fontSize: 16, fontWeight: 900, textTransform: "uppercase", color: "#fff", background: "#111", margin: 0, padding: "5px 12px", display: "inline-block", borderLeft: `8px solid ${accent}` }}>
      {children}
    </h2>
  );
  const b = Blocks(d, { H, accent, bullet: "■" });
  return (
    <Page style={{ padding: "44px 50px" }}>
      <h1 style={{ fontFamily: FONTS.display, fontSize: 52, fontWeight: 900, margin: 0, lineHeight: 0.95, textTransform: "uppercase", color: "#111" }}>
        {(d.personal.fullName || "Your Name").split(" ").map((w, i, a) => (
          <span key={i} style={{ color: i === a.length - 1 ? accent : undefined }}>
            {w}
            {i < a.length - 1 ? " " : ""}
          </span>
        ))}
      </h1>
      {d.personal.jobTitle && <div style={{ fontSize: 17, fontWeight: 700, marginTop: 8, letterSpacing: 1 }}>{d.personal.jobTitle}</div>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 18px", marginTop: 10, fontSize: 12, fontWeight: 600 }}>
        {contactList(d).map((c) => (
          <span key={c.key}>{c.value}</span>
        ))}
      </div>
      <div style={{ height: 6, background: accent, margin: "18px 0 22px" }} />
      <Stack>
        {b.summary()}
        {b.experience()}
        <Columns left={50} gap={24}>
          <Stack>
            {b.education()}
            {b.certifications()}
          </Stack>
          <Stack>
            {b.skillsDots(accent)}
            {b.languages()}
          </Stack>
        </Columns>
        {b.projects()}
        {b.interests()}
        {b.custom()}
        {b.references()}
      </Stack>
    </Page>
  );
}

/* 14. ATS FRIENDLY ---------------------------------------------------------- */
function Ats({ data: d, accent }: TemplateProps) {
  const H = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontSize: 13, fontWeight: 700, textTransform: "uppercase", margin: 0, color: accent, borderBottom: "1px solid #000" }}>{children}</h2>
  );
  const b = Blocks(d, { H, accent: "#000", muted: "#000", bullet: "•" });
  return (
    <Page font="'Times New Roman', Times, serif" style={{ padding: "48px 56px", color: "#000", fontSize: 13 }}>
      <h1 style={{ fontSize: 24, margin: 0, textAlign: "center", textTransform: "uppercase" }}>{name(d)}</h1>
      {d.personal.jobTitle && <div style={{ textAlign: "center" }}>{d.personal.jobTitle}</div>}
      <div style={{ textAlign: "center", fontSize: 12, marginTop: 4 }}>{contactList(d).map((c) => c.value).join(" | ")}</div>
      <div style={{ height: 16 }} />
      <Stack gap={14}>
        {has.summary(d) && (
          <section>
            <H>Summary</H>
            <p style={{ margin: "4px 0 0" }}>{d.summary}</p>
          </section>
        )}
        {b.experience()}
        {b.education()}
        {b.skillsList()}
        {b.certifications()}
        {b.projects()}
        {b.languages()}
        {b.interests()}
        {b.custom()}
        {b.references()}
      </Stack>
    </Page>
  );
}

/* 15. SOFT SIDEBAR ---------------------------------------------------------- */
function Sidebar({ data: d, accent }: TemplateProps) {
  const H = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontSize: 13, fontWeight: 800, textTransform: "uppercase", letterSpacing: 2, color: accent, margin: 0 }}>{children}</h2>
  );
  const b = Blocks(d, { H, accent });
  return (
    <Page style={{ display: "flex" }}>
      <aside style={{ width: 260, background: "#f3f4f6", padding: "40px 26px", boxSizing: "border-box" }}>
        <Stack gap={22}>
          {d.personal.photo && (
            <div style={{ display: "flex", justifyContent: "center" }}>
              <Photo src={d.personal.photo} size={140} border={`4px solid ${accent}`} />
            </div>
          )}
          {contactList(d).length > 0 && (
            <section>
              <H>Contact</H>
              {contactList(d).map((c) => (
                <div key={c.key} style={{ marginTop: 8, fontSize: 12, display: "flex", gap: 8, wordBreak: "break-word" }}>
                  <span style={{ width: 22, flexShrink: 0, color: accent, fontWeight: 700, fontSize: 11 }}>{c.icon}</span>
                  <span>{c.value}</span>
                </div>
              ))}
            </section>
          )}
          {b.skillsDots(accent, "#d1d5db")}
          {b.languages()}
          {b.certifications()}
          {b.interests()}
        </Stack>
      </aside>
      <main style={{ flex: 1, padding: "46px 36px" }}>
        <h1 style={{ fontSize: 34, fontWeight: 300, margin: 0, lineHeight: 1.1 }}>
          {(d.personal.fullName || "Your Name").split(" ").map((w, i) => (
            <span key={i} style={{ fontWeight: i === 0 ? 300 : 800 }}>
              {w}{" "}
            </span>
          ))}
        </h1>
        {d.personal.jobTitle && <div style={{ fontSize: 15, color: accent, marginTop: 4, letterSpacing: 1 }}>{d.personal.jobTitle}</div>}
        <div style={{ width: 50, height: 3, background: accent, margin: "16px 0 22px" }} />
        <Stack>
          {b.summary()}
          {b.experience()}
          {b.education()}
          {b.projects()}
          {b.custom()}
          {b.references()}
        </Stack>
      </main>
    </Page>
  );
}

/* 16. BANNER ---------------------------------------------------------------- */
function Banner({ data: d, accent }: TemplateProps) {
  const H = ({ children }: { children: React.ReactNode }) => (
    <h2 style={{ fontSize: 14, fontWeight: 800, color: "#111827", margin: 0, display: "flex", alignItems: "center", gap: 8, textTransform: "uppercase", letterSpacing: 1 }}>
      <span style={{ width: 10, height: 10, background: accent, transform: "rotate(45deg)", display: "inline-block" }} />
      {children}
    </h2>
  );
  const b = Blocks(d, { H, accent });
  return (
    <Page>
      <header style={{ background: `linear-gradient(135deg, ${accent}, ${lighten(accent)})`, color: "#fff", padding: "36px 48px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24 }}>
        <div>
          <h1 style={{ fontSize: 36, margin: 0, lineHeight: 1.05 }}>{name(d)}</h1>
          {d.personal.jobTitle && <div style={{ fontSize: 16, marginTop: 6, opacity: 0.95 }}>{d.personal.jobTitle}</div>}
        </div>
        <Photo src={d.personal.photo} size={110} border="4px solid rgba(255,255,255,.7)" />
      </header>
      <div style={{ background: "#111827", color: "#f9fafb", padding: "9px 48px", display: "flex", flexWrap: "wrap", gap: "2px 22px", fontSize: 12 }}>
        {contactList(d).map((c) => (
          <span key={c.key}>
            <span style={{ color: lighten(accent) }}>{c.icon}</span> {c.value}
          </span>
        ))}
      </div>
      <div style={{ padding: "28px 48px" }}>
        <Stack>
          {b.summary()}
          {b.experience()}
          <Columns left={54} gap={28}>
            <Stack>
              {b.education()}
              {b.projects()}
            </Stack>
            <Stack>
              {b.skillsBars()}
              {b.languages()}
              {b.certifications()}
            </Stack>
          </Columns>
          {b.interests()}
          {b.custom()}
          {b.references()}
        </Stack>
      </div>
    </Page>
  );
}

export const TEMPLATE_COMPONENTS: Record<string, (p: TemplateProps) => React.ReactElement> = {
  classic: Classic,
  modern: Modern,
  minimal: Minimal,
  professional: Professional,
  executive: Executive,
  creative: Creative,
  compact: Compact,
  elegant: Elegant,
  tech: Tech,
  timeline: Timeline,
  corporate: Corporate,
  academic: Academic,
  bold: Bold,
  ats: Ats,
  sidebar: Sidebar,
  banner: Banner,
  ...MORE_TEMPLATES,
  mystyle: StyleMatch,
};

export function ResumeView({ template, data, accent }: { template: string } & TemplateProps) {
  const C = TEMPLATE_COMPONENTS[template] ?? Modern;
  return <C data={data} accent={accent} />;
}

