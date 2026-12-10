import { AdminShell } from "@/app/admin/_components/admin-shell";
import { AdminPageHeader } from "@/app/admin/_components/admin-page-header";
import { NoticeForm } from "@/features/notices/admin/components/notice-form";
import { requireAdmin } from "@/lib/auth/admin";

export default async function NewNoticePage() {
  const admin = await requireAdmin();
  return <AdminShell email={admin.email} current="notices"><AdminPageHeader title="새 공지 쓰기" back={{ href: "/admin?tab=notices", label: "공지 목록" }} /><NoticeForm row={null} /></AdminShell>;
}
