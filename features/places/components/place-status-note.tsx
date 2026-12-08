"use client";

import { getVisibleStatusNote } from "@/features/places/model/place-status";
import { useCurrentTime } from "@/lib/use-current-time";

/**
 * 운영 안내(예: "12월 10일까지만 운영"). 정적 페이지(SSG)에서도 기한(statusNoteUntil)이 지나면
 * 브라우저 현재 시각으로 즉시 숨긴다(2026-12-08).
 */
export function PlaceStatusNote({
  statusNote,
  statusNoteUntil,
  renderedAt,
}: {
  statusNote: string | null;
  statusNoteUntil: string | null;
  renderedAt: string;
}) {
  const now = useCurrentTime(renderedAt);
  const visibleNote = getVisibleStatusNote({ statusNote, statusNoteUntil }, now);
  if (visibleNote === null) return null;
  return <p className="mt-3 rounded-control bg-surface-subtle px-4 py-3 text-label font-medium text-content-strong">{visibleNote}</p>;
}
