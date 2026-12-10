import { AdminShell } from "@/app/admin/_components/admin-shell";
import { AdminPageHeader } from "@/app/admin/_components/admin-page-header";
import { EventForm } from "@/features/events/admin/components/event-form";
import { requireAdmin } from "@/lib/auth/admin";

export default async function NewEventPage() {
  const admin = await requireAdmin();
  return <AdminShell email={admin.email} current="events"><AdminPageHeader title="새 행사 등록" back={{ href: "/admin", label: "행사 목록" }} /><EventForm row={null} /></AdminShell>;
}
