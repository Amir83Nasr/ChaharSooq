import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { PageHeader } from "@workspace/ui/layout/page-header"

import { getSessionAdmin } from "@/lib/auth"
import { isAdmin } from "@/lib/session"
import { SalesPlansView } from "./_components/sales-plans-view"

export const metadata: Metadata = { title: "چهارسوق | پلن‌های فروش" }

export default async function SalesPlansPage() {
  const user = await getSessionAdmin()
  if (!user) redirect("/login")
  return (
    <div className="flex flex-1 flex-col gap-4 sm:gap-6">
      <PageHeader
        title="پلن‌های فروش"
        subtitle="طرح‌های فروش دریافت‌شده از پارسینا و شرایط اقساط هر طرح"
      />
      <SalesPlansView canManage={isAdmin(user.role)} />
    </div>
  )
}
