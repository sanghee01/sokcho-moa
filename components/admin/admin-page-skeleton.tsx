type SkeletonVariant = "dashboard" | "form" | "import";

const pulse = "animate-pulse rounded-control bg-skeleton motion-reduce:animate-none";

function AdminHeaderSkeleton() {
  return (
    <>
      {/* 실제 화면(app/admin/_components/admin-shell.tsx)처럼 헤더에는 계정·로그아웃, 아래에 메뉴 두 묶음을 둔다(2026-12-09). */}
      <header className="mb-4 flex items-center justify-between gap-4 rounded-card bg-surface-subtle p-5 ring-1 ring-line">
        <div className="space-y-2"><div className={`${pulse} h-4 w-28`} /><div className={`${pulse} h-4 w-40`} /></div>
        <div className={`${pulse} h-11 w-20`} />
      </header>
      <div className="mb-8 flex flex-col gap-4 rounded-card bg-surface p-4 ring-1 ring-line lg:flex-row lg:gap-0">
        {[4, 2].map((count, groupIndex) => (
          <div key={count} className={`flex flex-col gap-2 ${groupIndex === 0 ? "lg:pr-6" : "border-t border-line pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6"}`}>
            <div className={`${pulse} h-4 w-14`} />
            <div className="flex flex-wrap gap-2">{Array.from({ length: count }, (_, index) => <div key={index} className={`${pulse} h-11 w-16`} />)}</div>
          </div>
        ))}
      </div>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <section className="space-y-4"><div className={`${pulse} h-8 w-32`} /><div className="flex gap-2">{Array.from({ length: 4 }, (_, index) => <div key={index} className={`${pulse} h-9 w-20 rounded-full`} />)}</div><div className={`${pulse} h-80 w-full rounded-card`} /></section>
      <section className="mt-10 space-y-4"><div className={`${pulse} h-8 w-44`} /><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <div key={index} className={`${pulse} h-28`} />)}</div></section>
    </>
  );
}

function FormSkeleton() {
  return (
    <>
      <div className={`${pulse} mb-5 h-8 w-36`} />
      <div className="grid gap-5 rounded-card bg-surface p-5 ring-1 ring-line sm:grid-cols-2 sm:p-8">
        {Array.from({ length: 12 }, (_, index) => (
          <div key={index} className={index === 4 || index === 5 ? "sm:col-span-2" : ""}>
            <div className={`${pulse} h-4 w-20`} />
            <div className={`${pulse} mt-2 ${index === 4 || index === 5 ? "h-24" : "h-11"} w-full`} />
          </div>
        ))}
      </div>
    </>
  );
}

function ImportSkeleton() {
  return (
    <>
      <div className={`${pulse} h-4 w-44`} />
      <div className={`${pulse} mt-3 h-8 w-64`} />
      <div className={`${pulse} mt-5 h-16 max-w-3xl`} />
      <div className="mt-6 rounded-card bg-surface p-5 ring-1 ring-line sm:p-8"><div className={`${pulse} h-128 w-full`} /></div>
    </>
  );
}

export function AdminPageSkeleton({ variant = "dashboard" }: { variant?: SkeletonVariant }) {
  return (
    <main id="main-content" aria-busy="true" aria-label="운영자 화면을 불러오는 중" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <AdminHeaderSkeleton />
      {variant === "dashboard" && <DashboardSkeleton />}
      {variant === "form" && <FormSkeleton />}
      {variant === "import" && <ImportSkeleton />}
      <span className="sr-only" role="status">운영자 화면을 불러오고 있습니다.</span>
    </main>
  );
}
