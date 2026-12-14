import type { Metadata } from "next";
import { Editor } from "@/components/editor/Editor";

export const metadata: Metadata = { title: "New entry" };

// The entry row is created on the first keystroke or attachment, so leaving an untouched
// editor leaves no empty entry behind.
export default function NewEntryPage() {
  return <Editor entry={null} media={[]} />;
}
