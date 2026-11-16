import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const pageHead = (title: string, description: string) => ({
  meta: [
    { title: `${title} — MANISH AI` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} — MANISH AI` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
});
