"use client";

import { useEffect, useRef, useState } from "react";
import { ResumeView } from "./cv/templates";
import { PAGE_H, PAGE_W } from "./cv/shared";
import type { ResumeData } from "@/lib/types";

/**
 * Renders a CV at true A4 size and scales it to fit the container width.
 * `clip` crops to the first page (used for thumbnails).
 */
export default function ScaledResume({
  template,
  data,
  accent,
  clip = false,
  showPageBreaks = false,
}: {
  template: string;
  data: ResumeData;
  accent: string;
  clip?: boolean;
  showPageBreaks?: boolean;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [height, setHeight] = useState(PAGE_H);

  useEffect(() => {
    const ro = new ResizeObserver(() => {
      if (outer.current) setScale(outer.current.clientWidth / PAGE_W);
      if (inner.current) setHeight(inner.current.scrollHeight);
    });
    if (outer.current) ro.observe(outer.current);
    if (inner.current) ro.observe(inner.current);
    return () => ro.disconnect();
  }, []);

  const h = clip ? PAGE_H : height;
  // Matches the print CSS: page 1 holds 285mm of content, later pages 273mm (12mm margins).
  const FIRST = 1077, NEXT = 1032;
  const breaks: number[] = [];
  for (let y = FIRST; y < height - 4; y += NEXT) breaks.push(y);

  return (
    <div ref={outer} style={{ width: "100%", height: scale ? h * scale : undefined, aspectRatio: scale ? undefined : `${PAGE_W}/${PAGE_H}`, overflow: "hidden", position: "relative" }}>
      <div
        ref={inner}
        style={{
          width: PAGE_W,
          transform: `scale(${scale || 0.0001})`,
          transformOrigin: "top left",
          position: "absolute",
          top: 0,
          left: 0,
          pointerEvents: clip ? "none" : undefined,
        }}
      >
        <ResumeView template={template} data={data} accent={accent} />
        {showPageBreaks &&
          breaks.map((top, i) => (
            <div
              key={i}
              style={{ position: "absolute", left: 0, right: 0, top, borderTop: "2px dashed #f87171", pointerEvents: "none" }}
            >
              <span style={{ position: "absolute", right: 8, top: 4, background: "#f87171", color: "#fff", fontSize: 11, padding: "1px 6px", borderRadius: 4, fontFamily: "sans-serif" }}>
                Page {i + 2}
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}
