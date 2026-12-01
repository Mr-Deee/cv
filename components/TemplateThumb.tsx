"use client";

import ScaledResume from "./ScaledResume";
import { sampleResume, type ResumeData } from "@/lib/types";
import { getTemplateMeta } from "@/lib/templateMeta";

export default function TemplateThumb({
  template,
  accent,
  data,
}: {
  template: string;
  accent?: string;
  data?: ResumeData;
}) {
  return (
    <ScaledResume template={template} data={data ?? sampleResume} accent={accent ?? getTemplateMeta(template).defaultAccent} clip />
  );
}
