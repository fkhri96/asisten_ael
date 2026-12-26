"use client";

import { useParams } from "next/navigation";
import { Workspace } from "@/components/workspace";

export function SessionView() {
  const { id } = useParams<{ id: string }>();
  return <Workspace key={id} sessionId={id} />;
}
