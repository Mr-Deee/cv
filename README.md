# CVPro — CV maker with accounts and 28 templates

Create an account, build as many CVs as you like, and come back to edit them anytime.
Switch between 28 templates and any colour without retyping anything, then download a print-ready A4 PDF.

## Features

- **Accounts** — sign up / log in with email + password (passwords hashed with bcrypt, 30-day secure session cookie)
- **Dashboard** — all your CVs with live thumbnails; edit, rename, duplicate, delete, download PDF
- **Editor** — form on the left, live A4 preview on the right, **autosaves** as you type
  - Sections: personal details (+ photo), profile, experience, education, skills (with levels), languages,
    certifications, projects, references, interests. Reorder entries with ↑ ↓. Empty sections are hidden.
  - Each line in a description becomes a bullet point
  - Page-break markers show where page 2 starts
- **28 templates** — Classic, Modern, Minimal, Professional, Executive, Creative, Compact, Elegant, Developer,
  Timeline, Corporate, Academic, Bold, ATS Friendly, Soft Sidebar, Banner, Slate, Geometric, Two-Tone, Infographic,
  Magazine, Swiss, Monogram, Ribbon, Nordic, Midnight, Headline, Mosaic (13 support a profile photo)
- **Upload an existing CV** — PDF, Word (.docx), RTF or text. It's split into sections (contact details, experience,
  education, skills, languages…) and opened in the editor, fully editable. Set `ANTHROPIC_API_KEY` for AI-powered
  parsing (more accurate, also reads scanned/designed PDFs); without it a built-in parser is used.
- **Edit the uploaded file itself** — “✏️ Edit the original file” in the editor. PDF: every text line is detected and
  editable on the real page; the old text is removed from the PDF and the new text drawn in its place (same position,
  size and colour; closest standard font). Word: every paragraph is editable and the .docx keeps all its formatting.
  The upload is never modified — edits are stored separately (“Undo all” restores it) and applied on download.
- **“Your CV's style” template** — after an upload the app reads the file's design (page/header/sidebar colours and
  sizes, heading colour, size, capitals and underline, name/title/body/date text sizes and colours, font family, which
  sections sit in the sidebar) and renders your editable CV in that style. Re-read it anytime under Design & templates.
- **Add your own sections** — Awards, Volunteering, Publications or any name; they appear in every template.
- **16 preset colours + custom colour picker**
- **PDF export** — opens a print view; choose “Save as PDF”

## Run it

Requires Node.js 18.18+ (20 or 22 recommended).

```bash
npm install
npm run dev          # http://localhost:3000
```

The database (`data/cvpro.db`, SQLite) is created automatically on first run — no setup needed.

### Production

```bash
cp .env.example .env.local     # then set AUTH_SECRET
npm run build
npm start
```

Generate a secret with `openssl rand -hex 32`. The app refuses to start in production without `AUTH_SECRET`.

**Hosting note:** SQLite needs a persistent disk, so host on a VPS, Render, Railway or Fly.io (with a volume),
not on Vercel/Netlify serverless. To move to Postgres/Supabase/Firebase later, only `lib/db.ts` needs changing.
Set `CVPRO_DATA_DIR` to put the database somewhere else (e.g. a mounted volume).

## Project layout

```
app/
  page.tsx                 landing page
  login/ signup/           auth pages
  dashboard/               "My CVs"
  templates/               template gallery
  editor/[id]/             CV editor
  print/[id]/              print / PDF view
  api/auth/*               signup, login, logout
  api/resumes/*            list, create, read, update, delete, duplicate (always scoped to the signed-in user)
components/
  cv/templates.tsx         the 28 templates
  cv/shared.tsx            shared building blocks (sections, dates, skill bars…)
  editor/                  editor UI
lib/
  db.ts                    SQLite database
  cvImport.ts              CV upload: text extraction + parsing
  originals.ts             stored uploads + applying in-place edits (PDF, Word)
  pdfTextRemove.ts         removes replaced text from PDF content streams
  auth.ts, session.ts      sessions
  types.ts                 CV data model + sample CV
  templateMeta.ts          template list & colours
```

### Adding a template

1. Write a component in `components/cv/templates.tsx` (copy an existing one — most are ~40 lines using `Blocks()`)
2. Add it to `TEMPLATE_COMPONENTS` at the bottom of that file
3. Add an entry to `TEMPLATES` in `lib/templateMeta.ts`
