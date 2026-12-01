// Templates 17–28. Same building blocks as templates.tsx.
import React from "react";
import {
  Blocks,
  Columns,
  Desc,
  FONTS,
  Page,
  Photo,
  SkillBar,
  Stack,
  contactList,
  customSections,
  dateRange,
  fmtDate,
  has,
  interestsList,
  type TemplateProps,
} from "./shared";

const name = (d: TemplateProps["data"]) => d.personal.fullName || "Your Name";
type Kids = { children: React.ReactNode };

function mix(hex: string, amount: number, to = 255) {
  const n = parseInt(hex.slice(1), 16);
  const m = (c: number) => Math.round(c + (to - c) * amount);
  const r = m((n >> 16) & 255), g = m((n >> 8) & 255), b = m(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
const tint = (hex: string, a = 0.88) => mix(hex, a);
const shade = (hex: string, a = 0.45) => mix(hex, a, 0);

const initials = (d: TemplateProps["data"]) =>
  (d.personal.fullName || "Your Name")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/* 17. SLATE — dark header, light right sidebar ------------------------------ */
function Slate({ data: d, accent }: TemplateProps) {
  const H = ({ children }: Kids) => (
    <h2 style={{ fontSize: 13, fontWeight: 800, letterSpacing: 2, textTransform: "uppercase", color: "#0f172a", margin: 0, paddingBottom: 5, borderBottom: `2px solid ${accent}` }}>{children}</h2>
  );
  const b = Blocks(d, { H, accent, muted: "#64748b" });
  return (
    <Page>
      <header style={{ background: "#0f172a", color: "#f8fafc", padding: "38px 48px 30px" }}>
        <h1 style={{ fontSize: 36, margin: 0, fontWeight: 800, letterSpacing: -0.5 }}>{name(d)}</h1>
        {d.personal.jobTitle && <div style={{ fontSize: 15, color: tint(accent, 0.35), marginTop: 4, fontWeight: 600 }}>{d.personal.jobTitle}</div>}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 20px", marginTop: 14, fontSize: 11.5, color: "#cbd5e1" }}>
          {contactList(d).map((c) => (
            <span key={c.key}><span style={{ color: accent === "#000000" ? "#fff" : tint(accent, 0.3) }}>{c.icon}</span> {c.value}</span>
          ))}
        </div>
      </header>
      <div style={{ height: 5, background: accent }} />
      <div style={{ padding: "28px 48px" }}>
        <Columns left={64} gap={30}>
          <Stack>
            {b.summary()}
            {b.experience()}
            {b.projects()}
          </Stack>
          <Stack>
            {b.education()}
            {b.skillsBars()}
            {b.languages()}
            {b.certifications()}
            {b.interests()}
          </Stack>
        </Columns>
        <div style={{ height: 18 }} />
        {b.custom()}
        {b.references()}
      </div>
    </Page>
  );
}

/* 18. GEOMETRIC — angled colour shape, photo -------------------------------- */
function Geometric({ data: d, accent }: TemplateProps) {
  const H = ({ children }: Kids) => (
    <h2 style={{ fontSize: 15, fontWeight: 800, color: accent, margin: 0, display: "flex", alignItems: "center", gap: 10 }}>
      <span style={{ width: 0, height: 0, borderLeft: `9px solid ${accent}`, borderTop: "6px solid transparent", borderBottom: "6px solid transparent" }} />
      {children}
    </h2>
  );
  const b = Blocks(d, { H, accent });
  return (
    <Page font={FONTS.display}>
      <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: 210, background: accent, clipPath: "polygon(0 0, 100% 0, 100% 55%, 0 100%)" }} />
      <div style={{ position: "absolute", top: 0, right: 0, width: 260, height: 210, background: shade(accent, 0.25), clipPath: "polygon(40% 0, 100% 0, 100% 55%)", opacity: 0.6 }} />
      <header style={{ position: "relative", padding: "40px 50px 0", color: "#fff", display: "flex", alignItems: "center", gap: 24, minHeight: 150 }}>
        <Photo src={d.personal.photo} size={118} border="5px solid #fff" />
        <div>
          <h1 style={{ fontSize: 36, margin: 0, lineHeight: 1.05 }}>{name(d)}</h1>
          {d.personal.jobTitle && <div style={{ fontSize: 16, marginTop: 6, opacity: 0.95, letterSpacing: 1 }}>{d.personal.jobTitle}</div>}
        </div>
      </header>
      <div style={{ position: "relative", padding: "68px 50px 40px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 22px", fontSize: 12, color: "#374151", marginBottom: 22 }}>
          {contactList(d).map((c) => (
            <span key={c.key}><b style={{ color: accent }}>{c.icon}</b> {c.value}</span>
          ))}
        </div>
        <Stack>
          {b.summary()}
          {b.experience()}
          <Columns left={52} gap={28}>
            <Stack>
              {b.education()}
              {b.certifications()}
            </Stack>
            <Stack>
              {b.skillsDots()}
              {b.languages()}
              {b.interests()}
            </Stack>
          </Columns>
          {b.projects()}
          {b.custom()}
          {b.references()}
        </Stack>
      </div>
    </Page>
  );
}

/* 19. TWO-TONE — split header, tinted left column --------------------------- */
function TwoTone({ data: d, accent }: TemplateProps) {
  const H = ({ children }: Kids) => (
    <h2 style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: 2.5, textTransform: "uppercase", color: accent, margin: 0 }}>{children}</h2>
  );
  const b = Blocks(d, { H, accent, dates: "below" });
  const main = Blocks(d, { H, accent });
  return (
    <Page style={{ display: "flex", flexDirection: "column" }}>
      <header style={{ display: "flex" }}>
        <div style={{ width: 280, background: accent, color: "#fff", padding: "36px 28px", boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12 }}>
          {d.personal.photo ? (
            <Photo src={d.personal.photo} size={120} border="4px solid rgba(255,255,255,.5)" />
          ) : (
            <div style={{ width: 96, height: 96, borderRadius: 96, border: "3px solid rgba(255,255,255,.6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 34, fontWeight: 800 }}>{initials(d)}</div>
          )}
        </div>
        <div style={{ flex: 1, padding: "40px 40px", background: tint(accent, 0.9) }}>
          <h1 style={{ fontSize: 38, margin: 0, lineHeight: 1.05, color: "#111827" }}>{name(d)}</h1>
          {d.personal.jobTitle && <div style={{ fontSize: 16, color: accent, marginTop: 6, fontWeight: 700 }}>{d.personal.jobTitle}</div>}
        </div>
      </header>
      <div style={{ display: "flex", flex: 1 }}>
        <aside style={{ width: 280, background: tint(accent, 0.94), padding: "26px 28px", boxSizing: "border-box" }}>
          <Stack gap={22}>
            {contactList(d).length > 0 && (
              <section>
                <H>Contact</H>
                {contactList(d).map((c) => (
                  <div key={c.key} style={{ marginTop: 7, fontSize: 12, wordBreak: "break-word" }}>{c.value}</div>
                ))}
              </section>
            )}
            {b.skillsBars(accent, "#fff")}
            {b.languages()}
            {b.education()}
            {b.certifications()}
            {b.interests()}
          </Stack>
        </aside>
        <main style={{ flex: 1, padding: "26px 36px" }}>
          <Stack>
            {main.summary()}
            {main.experience()}
            {main.projects()}
            {main.custom()}
            {main.referencesStack()}
          </Stack>
        </main>
      </div>
    </Page>
  );
}

/* 20. INFOGRAPHIC — rings for skills, icon contact strip -------------------- */
function Infographic({ data: d, accent }: TemplateProps) {
  const H = ({ children }: Kids) => (
    <h2 style={{ fontSize: 14, fontWeight: 800, textTransform: "uppercase", letterSpacing: 1.5, color: "#111827", margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ width: 22, height: 22, borderRadius: 22, background: accent, display: "inline-block" }} />
      {children}
    </h2>
  );
  const b = Blocks(d, { H, accent });
  const Ring = ({ level, label }: { level: number; label: string }) => {
    const pct = Math.max(1, Math.min(5, level)) / 5;
    return (
      <div style={{ width: 92, textAlign: "center", breakInside: "avoid" }}>
        <div style={{ width: 62, height: 62, margin: "0 auto", borderRadius: 62, background: `conic-gradient(${accent} ${pct * 360}deg, ${tint(accent, 0.85)} 0)`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ width: 46, height: 46, borderRadius: 46, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, color: accent }}>{Math.round(pct * 100)}%</div>
        </div>
        <div style={{ fontSize: 11, marginTop: 5, lineHeight: 1.2 }}>{label}</div>
      </div>
    );
  };
  return (
    <Page style={{ padding: "40px 46px" }}>
      <header style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <Photo src={d.personal.photo} size={104} border={`4px solid ${accent}`} />
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 34, margin: 0, lineHeight: 1.05 }}>{name(d)}</h1>
          {d.personal.jobTitle && <div style={{ display: "inline-block", marginTop: 8, background: accent, color: "#fff", padding: "3px 12px", borderRadius: 20, fontSize: 13, fontWeight: 700 }}>{d.personal.jobTitle}</div>}
        </div>
      </header>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, margin: "20px 0 24px" }}>
        {contactList(d).map((c) => (
          <div key={c.key} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11.5, background: tint(accent, 0.93), borderRadius: 8, padding: "6px 10px", wordBreak: "break-word" }}>
            <span style={{ width: 22, height: 22, borderRadius: 22, background: accent, color: "#fff", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700 }}>{c.icon}</span>
            {c.value}
          </div>
        ))}
      </div>
      <Stack>
        {b.summary()}
        {has.skills(d) && (
          <section>
            <H>Skills</H>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px 6px", marginTop: 12 }}>
              {d.skills.map((s) => <Ring key={s.id} level={s.level} label={s.name} />)}
            </div>
          </section>
        )}
        {b.experience()}
        <Columns left={50} gap={28}>
          <Stack>
            {b.education()}
            {b.certifications()}
          </Stack>
          <Stack>
            {b.languages()}
            {b.projects()}
            {b.interests()}
          </Stack>
        </Columns>
        {b.custom()}
        {b.references()}
      </Stack>
    </Page>
  );
}

/* 21. MAGAZINE — big serif name, pull-quote profile ------------------------- */
function Magazine({ data: d, accent }: TemplateProps) {
  const H = ({ children }: Kids) => (
    <h2 style={{ fontFamily: FONTS.sans, fontSize: 11, fontWeight: 800, letterSpacing: 3, textTransform: "uppercase", color: accent, margin: 0, paddingTop: 6, borderTop: "3px solid #111827" }}>{children}</h2>
  );
  const b = Blocks(d, { H, accent, muted: "#57534e" });
  return (
    <Page font={FONTS.serif} style={{ padding: "50px 56px", color: "#1c1917" }}>
      <header style={{ borderBottom: "1px solid #d6d3d1", paddingBottom: 14 }}>
        <h1 style={{ fontSize: 54, margin: 0, lineHeight: 0.95, fontWeight: 400, letterSpacing: -1.5 }}>{name(d)}</h1>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 20, marginTop: 10, fontFamily: FONTS.sans }}>
          <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", color: accent }}>{d.personal.jobTitle}</div>
          <div style={{ fontSize: 11, color: "#57534e", textAlign: "right" }}>{contactList(d).map((c) => c.value).join("  ·  ")}</div>
        </div>
      </header>
      {has.summary(d) && (
        <p style={{ fontSize: 17, lineHeight: 1.5, fontStyle: "italic", margin: "22px 0 24px", paddingLeft: 18, borderLeft: `4px solid ${accent}` }}>{d.summary}</p>
      )}
      <Columns left={63} gap={30}>
        <Stack>
          {b.experience()}
          {b.projects()}
        </Stack>
        <div style={{ fontFamily: FONTS.sans, fontSize: 12.5 }}>
          <Stack>
            {b.education()}
            {b.skillsList()}
            {b.languages()}
            {b.certifications()}
            {b.interests()}
            {b.custom()}
            {b.referencesStack()}
          </Stack>
        </div>
      </Columns>
    </Page>
  );
}

/* 22. SWISS — strict grid, label column, bold sans -------------------------- */
function Swiss({ data: d, accent }: TemplateProps) {
  const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <section style={{ display: "grid", gridTemplateColumns: "140px 1fr", gap: 22, paddingTop: 12, borderTop: "1px solid #111" }}>
      <h2 style={{ fontSize: 12, fontWeight: 800, color: accent, margin: 0, textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</h2>
      <div>{children}</div>
    </section>
  );
  const Item = ({ title, sub, date, desc }: { title: string; sub: string; date: string; desc: string }) => (
    <div style={{ marginBottom: 12, breakInside: "avoid" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
        <b style={{ fontSize: 13.5 }}>{title}</b>
        <span style={{ fontSize: 11.5, fontWeight: 700, whiteSpace: "nowrap" }}>{date}</span>
      </div>
      {sub && <div style={{ color: "#555" }}>{sub}</div>}
      <Desc text={desc} bullet="—" />
    </div>
  );
  return (
    <Page font="'Helvetica Neue', Helvetica, Arial, sans-serif" style={{ padding: "50px 56px", color: "#111" }}>
      <header style={{ display: "grid", gridTemplateColumns: "140px 1fr", gap: 22, marginBottom: 26 }}>
        <div style={{ width: 48, height: 48, background: accent }} />
        <div>
          <h1 style={{ fontSize: 40, margin: 0, fontWeight: 800, lineHeight: 1, letterSpacing: -1.5 }}>{name(d)}</h1>
          {d.personal.jobTitle && <div style={{ fontSize: 16, marginTop: 6 }}>{d.personal.jobTitle}</div>}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2px 20px", marginTop: 12, fontSize: 11.5 }}>
            {contactList(d).map((c) => (
              <span key={c.key}><b>{c.label}</b> {c.value}</span>
            ))}
          </div>
        </div>
      </header>
      <Stack gap={14}>
        {has.summary(d) && <Row label="Profile"><p style={{ margin: 0 }}>{d.summary}</p></Row>}
        {has.experience(d) && (
          <Row label="Experience">
            {d.experience.map((e) => (
              <Item key={e.id} title={e.jobTitle} sub={[e.company, e.location].filter(Boolean).join(", ")} date={dateRange(e.startDate, e.endDate, e.current)} desc={e.description} />
            ))}
          </Row>
        )}
        {has.education(d) && (
          <Row label="Education">
            {d.education.map((e) => (
              <Item key={e.id} title={e.degree} sub={[e.school, e.location].filter(Boolean).join(", ")} date={dateRange(e.startDate, e.endDate)} desc={e.description} />
            ))}
          </Row>
        )}
        {has.projects(d) && (
          <Row label="Projects">
            {d.projects.map((p) => <Item key={p.id} title={p.name} sub={p.link} date="" desc={p.description} />)}
          </Row>
        )}
        {has.skills(d) && (
          <Row label="Skills">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "4px 16px" }}>
              {d.skills.map((s) => <span key={s.id}>{s.name}</span>)}
            </div>
          </Row>
        )}
        {has.languages(d) && <Row label="Languages">{d.languages.map((l) => [l.name, l.level].filter(Boolean).join(" — ")).join(" · ")}</Row>}
        {has.certifications(d) && (
          <Row label="Certificates">
            {d.certifications.map((c) => (
              <div key={c.id}>{[c.name, c.issuer, c.date].filter(Boolean).join(", ")}</div>
            ))}
          </Row>
        )}
        {has.interests(d) && <Row label="Interests">{interestsList(d).join(", ")}</Row>}
        {customSections(d).map((sec) => (
          <Row key={sec.id} label={sec.title || "Additional"}>
            {sec.items.map((it) => <Item key={it.id} title={it.title} sub={it.subtitle} date={fmtDate(it.date)} desc={it.description} />)}
          </Row>
        ))}
        {has.references(d) && (
          <Row label="References">
            {d.references.map((r) => (
              <div key={r.id} style={{ marginBottom: 6 }}><b>{r.name}</b>, {[r.position, r.company, r.contact].filter(Boolean).join(", ")}</div>
            ))}
          </Row>
        )}
      </Stack>
    </Page>
  );
}

/* 23. MONOGRAM — initials badge, centred and refined ------------------------ */
function Monogram({ data: d, accent }: TemplateProps) {
  const H = ({ children }: Kids) => (
    <h2 style={{ fontSize: 12, fontWeight: 600, letterSpacing: 4, textTransform: "uppercase", color: accent, margin: 0, textAlign: "center", display: "flex", alignItems: "center", gap: 12 }}>
      <span style={{ flex: 1, height: 1, background: tint(accent, 0.6) }} />
      {children}
      <span style={{ flex: 1, height: 1, background: tint(accent, 0.6) }} />
    </h2>
  );
  const b = Blocks(d, { H, accent, muted: "#6b7280" });
  return (
    <Page font={FONTS.serif} style={{ padding: "44px 60px" }}>
      <header style={{ textAlign: "center", marginBottom: 26 }}>
        {d.personal.photo ? (
          <div style={{ display: "flex", justifyContent: "center" }}><Photo src={d.personal.photo} size={96} border={`2px solid ${accent}`} /></div>
        ) : (
          <div style={{ width: 74, height: 74, margin: "0 auto", border: `2px solid ${accent}`, transform: "rotate(45deg)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <span style={{ transform: "rotate(-45deg)", fontSize: 24, color: accent, letterSpacing: 1 }}>{initials(d)}</span>
          </div>
        )}
        <h1 style={{ fontSize: 32, fontWeight: 400, margin: "18px 0 0", letterSpacing: 6, textTransform: "uppercase" }}>{name(d)}</h1>
        {d.personal.jobTitle && <div style={{ fontSize: 13, letterSpacing: 3, textTransform: "uppercase", color: accent, marginTop: 6, fontFamily: FONTS.sans }}>{d.personal.jobTitle}</div>}
        <div style={{ marginTop: 12, fontSize: 11.5, color: "#4b5563", fontFamily: FONTS.sans }}>{contactList(d).map((c) => c.value).join("   ◆   ")}</div>
      </header>
      <Stack gap={22}>
        {b.summary()}
        {b.experience()}
        {b.education()}
        <Columns left={50} gap={30}>
          <Stack>
            {b.skillsDots()}
            {b.certifications()}
          </Stack>
          <Stack>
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

/* 24. RIBBON — full-width coloured section ribbons -------------------------- */
function Ribbon({ data: d, accent }: TemplateProps) {
  const H = ({ children }: Kids) => (
    <h2 style={{ fontSize: 13, fontWeight: 800, letterSpacing: 2, textTransform: "uppercase", color: "#fff", background: accent, margin: "0 -48px", padding: "5px 48px", position: "relative" }}>{children}</h2>
  );
  const b = Blocks(d, { H, accent });
  return (
    <Page style={{ padding: "0 48px 40px" }}>
      <header style={{ padding: "40px 0 22px", display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 24 }}>
        <div>
          <h1 style={{ fontSize: 38, margin: 0, color: accent, lineHeight: 1 }}>{name(d)}</h1>
          {d.personal.jobTitle && <div style={{ fontSize: 16, marginTop: 6, color: "#374151", fontWeight: 600 }}>{d.personal.jobTitle}</div>}
        </div>
        <div style={{ fontSize: 11.5, textAlign: "right", color: "#4b5563", lineHeight: 1.6 }}>
          {contactList(d).map((c) => <div key={c.key}>{c.value}</div>)}
        </div>
      </header>
      <Stack gap={20}>
        {b.summary()}
        {b.experience()}
        {b.education()}
        {b.skillsTags()}
        {b.projects()}
        {b.certifications()}
        {b.languages()}
        {b.interests()}
        {b.custom()}
        {b.references()}
      </Stack>
    </Page>
  );
}

/* 25. NORDIC — airy, thin rules, right-hand details column ------------------ */
function Nordic({ data: d, accent }: TemplateProps) {
  const H = ({ children }: Kids) => (
    <h2 style={{ fontSize: 11, fontWeight: 700, letterSpacing: 2.5, textTransform: "uppercase", color: accent, margin: 0, paddingBottom: 6, borderBottom: "1px solid #e5e7eb" }}>{children}</h2>
  );
  const b = Blocks(d, { H, accent, muted: "#94a3b8", gap: 12 });
  return (
    <Page style={{ padding: "56px 56px", color: "#334155", background: "#fff" }}>
      <header style={{ marginBottom: 30 }}>
        <h1 style={{ fontSize: 34, margin: 0, fontWeight: 300, color: "#0f172a", letterSpacing: -0.5 }}>
          {name(d)}
          <span style={{ color: accent }}>.</span>
        </h1>
        {d.personal.jobTitle && <div style={{ fontSize: 14, color: "#64748b", marginTop: 4 }}>{d.personal.jobTitle}</div>}
      </header>
      <Columns left={66} gap={34}>
        <Stack gap={24}>
          {b.summary()}
          {b.experience()}
          {b.projects()}
        </Stack>
        <Stack gap={24}>
          {contactList(d).length > 0 && (
            <section>
              <H>Details</H>
              {contactList(d).map((c) => (
                <div key={c.key} style={{ marginTop: 8, fontSize: 12, wordBreak: "break-word" }}>
                  <div style={{ fontSize: 10, color: "#94a3b8", textTransform: "uppercase", letterSpacing: 1 }}>{c.label}</div>
                  {c.value}
                </div>
              ))}
            </section>
          )}
          {b.education()}
          {b.skillsList()}
          {b.languages()}
          {b.certifications()}
          {b.interests()}
          {b.custom()}
          {b.referencesStack()}
        </Stack>
      </Columns>
    </Page>
  );
}

/* 26. MIDNIGHT — dark full-height sidebar with photo ------------------------ */
function Midnight({ data: d, accent }: TemplateProps) {
  const bright = accent === "#000000" || accent === "#111827" ? "#e5e7eb" : tint(accent, 0.25);
  const SH = ({ children }: Kids) => (
    <h2 style={{ fontSize: 12, letterSpacing: 2, textTransform: "uppercase", margin: 0, color: bright, fontWeight: 700 }}>{children}</h2>
  );
  const MH = ({ children }: Kids) => (
    <h2 style={{ fontSize: 16, fontWeight: 800, color: "#111827", margin: 0, paddingLeft: 10, borderLeft: `4px solid ${accent}` }}>{children}</h2>
  );
  const side = Blocks(d, { H: SH, accent: "#fff", muted: "#9ca3af" });
  const main = Blocks(d, { H: MH, accent });
  return (
    <Page style={{ display: "flex" }}>
      <aside style={{ width: 255, background: "#111827", color: "#e5e7eb", padding: "40px 24px", boxSizing: "border-box" }}>
        <Stack gap={24}>
          <div style={{ textAlign: "center" }}>
            {d.personal.photo ? (
              <div style={{ display: "flex", justifyContent: "center" }}><Photo src={d.personal.photo} size={128} border={`3px solid ${accent}`} /></div>
            ) : (
              <div style={{ width: 90, height: 90, borderRadius: 90, margin: "0 auto", background: accent, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, fontWeight: 800 }}>{initials(d)}</div>
            )}
          </div>
          {contactList(d).length > 0 && (
            <section>
              <SH>Contact</SH>
              {contactList(d).map((c) => (
                <div key={c.key} style={{ marginTop: 8, fontSize: 11.5, display: "flex", gap: 8, wordBreak: "break-word" }}>
                  <span style={{ width: 18, flexShrink: 0, color: bright, fontWeight: 700, fontSize: 10.5 }}>{c.icon}</span>
                  <span>{c.value}</span>
                </div>
              ))}
            </section>
          )}
          {has.skills(d) && (
            <section>
              <SH>Skills</SH>
              {d.skills.map((s) => (
                <div key={s.id} style={{ marginTop: 7, fontSize: 12 }}>
                  {s.name}
                  <SkillBar level={s.level} color={accent === "#000000" ? "#fff" : accent} track="#374151" />
                </div>
              ))}
            </section>
          )}
          {side.languages()}
          {side.interests()}
        </Stack>
      </aside>
      <main style={{ flex: 1, padding: "44px 36px" }}>
        <h1 style={{ fontSize: 36, margin: 0, lineHeight: 1.05, color: "#111827", fontWeight: 900 }}>{name(d)}</h1>
        {d.personal.jobTitle && <div style={{ fontSize: 15, color: accent, fontWeight: 700, marginTop: 6, letterSpacing: 1, textTransform: "uppercase" }}>{d.personal.jobTitle}</div>}
        <div style={{ height: 24 }} />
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

/* 27. HEADLINE — centred header rule, two-column skills, recruiter friendly - */
function Headline({ data: d, accent }: TemplateProps) {
  const H = ({ children }: Kids) => (
    <h2 style={{ fontSize: 14, fontWeight: 800, color: accent, margin: 0, textTransform: "uppercase", letterSpacing: 1, display: "flex", alignItems: "center", gap: 10 }}>
      {children}
      <span style={{ flex: 1, height: 1.5, background: tint(accent, 0.7) }} />
    </h2>
  );
  const b = Blocks(d, { H, accent });
  return (
    <Page style={{ padding: "42px 52px" }}>
      <header style={{ textAlign: "center", paddingBottom: 14, borderBottom: `3px double ${accent}`, marginBottom: 20 }}>
        <h1 style={{ fontSize: 34, margin: 0, fontWeight: 800, letterSpacing: 0.5 }}>{name(d)}</h1>
        {d.personal.jobTitle && <div style={{ fontSize: 15, color: accent, fontWeight: 700, marginTop: 3 }}>{d.personal.jobTitle}</div>}
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "3px 16px", marginTop: 10, fontSize: 12, color: "#374151" }}>
          {contactList(d).map((c) => <span key={c.key}>{c.value}</span>)}
        </div>
      </header>
      <Stack>
        {b.summary()}
        {has.skills(d) && (
          <section>
            <H>Core skills</H>
            <div style={{ columns: 3, columnGap: 20, marginTop: 8 }}>
              {d.skills.map((s) => (
                <div key={s.id} style={{ breakInside: "avoid", display: "flex", gap: 6 }}>
                  <span style={{ color: accent }}>✓</span>{s.name}
                </div>
              ))}
            </div>
          </section>
        )}
        {b.experience()}
        {b.education()}
        {b.projects()}
        {b.certifications()}
        <Columns left={50} gap={28}>
          <Stack>{b.languages()}</Stack>
          <Stack>{b.interests()}</Stack>
        </Columns>
        {b.custom()}
        {b.references()}
      </Stack>
    </Page>
  );
}

/* 28. MOSAIC — sections as soft cards --------------------------------------- */
function Mosaic({ data: d, accent }: TemplateProps) {
  const H = ({ children }: Kids) => (
    <h2 style={{ fontSize: 13, fontWeight: 800, color: accent, margin: 0, textTransform: "uppercase", letterSpacing: 1.5 }}>{children}</h2>
  );
  const b = Blocks(d, { H, accent });
  const Card = ({ children }: Kids) =>
    children ? <div style={{ background: tint(accent, 0.94), borderRadius: 12, padding: "14px 18px" }}>{children}</div> : null;
  const card = (node: React.ReactNode) => (node ? <Card>{node}</Card> : null);
  return (
    <Page style={{ padding: "36px 40px", background: "#fff" }}>
      <header style={{ display: "flex", alignItems: "center", gap: 22, background: accent, color: "#fff", borderRadius: 16, padding: "24px 28px", marginBottom: 16 }}>
        <Photo src={d.personal.photo} size={96} border="3px solid rgba(255,255,255,.7)" radius={16} />
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 32, margin: 0, lineHeight: 1.05 }}>{name(d)}</h1>
          {d.personal.jobTitle && <div style={{ fontSize: 15, opacity: 0.95, marginTop: 4 }}>{d.personal.jobTitle}</div>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 16px", marginTop: 10, fontSize: 11.5, opacity: 0.95 }}>
            {contactList(d).map((c) => <span key={c.key}>{c.icon} {c.value}</span>)}
          </div>
        </div>
      </header>
      <Stack gap={14}>
        {card(b.summary())}
        {card(b.experience())}
        <Columns left={55} gap={14}>
          <Stack gap={14}>
            {card(b.education())}
            {card(b.projects())}
          </Stack>
          <Stack gap={14}>
            {card(b.skillsTags({ background: "#fff" }))}
            {card(b.languages())}
            {card(b.certifications())}
            {card(b.interests())}
          </Stack>
        </Columns>
        {b.custom().map((sec) => card(sec))}
        {card(b.references())}
      </Stack>
    </Page>
  );
}

export const MORE_TEMPLATES: Record<string, (p: TemplateProps) => React.ReactElement> = {
  slate: Slate,
  geometric: Geometric,
  twotone: TwoTone,
  infographic: Infographic,
  magazine: Magazine,
  swiss: Swiss,
  monogram: Monogram,
  ribbon: Ribbon,
  nordic: Nordic,
  midnight: Midnight,
  headline: Headline,
  mosaic: Mosaic,
};
