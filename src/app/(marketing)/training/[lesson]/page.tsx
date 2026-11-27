import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Html } from "@/components/marketing/static-page";
import { LESSONS } from "@/config/training";

export const dynamicParams = false;

export function generateStaticParams() {
  return LESSONS.map((l) => ({ lesson: l.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ lesson: string }> }): Promise<Metadata> {
  const { lesson } = await params;
  const l = LESSONS.find((x) => x.slug === lesson);
  return { title: l ? `Đào tạo: ${l.title}` : "Đào tạo" };
}

export default async function LessonPage({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson } = await params;
  if (!LESSONS.some((l) => l.slug === lesson)) notFound();
  return <Html slug={`training-${lesson}`} />;
}
