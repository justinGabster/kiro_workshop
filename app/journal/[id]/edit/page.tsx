import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Editor } from "@/components/editor/Editor";
import { getEntry } from "@/lib/data";

export const metadata: Metadata = { title: "Edit entry" };

export default async function EditEntryPage({ params }: PageProps<"/journal/[id]/edit">) {
  const { id } = await params;
  const result = await getEntry(id);
  if (!result) notFound();
  return <Editor key={result.entry.id} entry={result.entry} media={result.media} />;
}
