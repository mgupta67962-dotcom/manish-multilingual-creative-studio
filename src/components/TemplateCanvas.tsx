import { useEffect, useRef } from "react";
import { artColours, loadDesignImages, renderTemplate } from "@/lib/template-renderer";
import type { TemplateDesign } from "@/lib/templates";
export function TemplateCanvas({ design, time = 0, thumbnail = false }: { design: TemplateDesign; time?: number; thumbnail?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    void loadDesignImages(design).then(images => { const ctx = ref.current?.getContext("2d"); if (active && ctx) renderTemplate(ctx, design, time, images, artColours(design)); }).catch(() => undefined);
    return () => { active = false; };
  }, [design, time]);
  const scale = thumbnail ? 360 / design.width : 1;
  return <canvas ref={ref} width={Math.round(design.width * scale)} height={Math.round(design.height * scale)} className={thumbnail ? "block h-full w-full object-contain" : "studio-preview block"} aria-label={thumbnail ? `${design.name} template preview` : "Live design preview"} />;
}