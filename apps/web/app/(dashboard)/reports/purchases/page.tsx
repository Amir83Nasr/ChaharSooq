import type { Metadata } from "next"

import { ReportDetail } from "../_components/report-detail"

export const metadata: Metadata = { title: "چهارسوق | گزارش خرید" }

export default function PurchasesReportPage() {
  return (
    <div className="flex flex-1 flex-col gap-4 sm:gap-6">
      <ReportDetail kind="purchase" />
    </div>
  )
}
