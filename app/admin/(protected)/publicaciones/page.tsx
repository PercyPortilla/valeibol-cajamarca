import type { Metadata } from "next";
import { requireAdminContext } from "@/lib/auth/server";
import { businessTodayDateKey } from "@/lib/availability";
import { StoryStudio } from "@/components/admin/StoryStudio";
import "./story.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Historias · Caxas", robots: { index: false, follow: false } };

export default async function StoriesPage() {
  const context = await requireAdminContext();
  return <><header className="admin-topbar"><div><span className="eyebrow">COMUNICA TU DISPONIBILIDAD</span><h1>Crea tus historias</h1><p className="admin-subtitle">Diseños listos para compartir, con los horarios de tu pizarra.</p></div></header><StoryStudio today={businessTodayDateKey(new Date(), context.timezone)} /></>;
}
