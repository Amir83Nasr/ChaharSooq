import type { Metadata } from "next"

import { ReportDetail } from "../_components/report-detail"

export const metadata: Metadata = { title: "چهارسوق | گزارش فروش" }

export default async function SalesReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const raw = typeof params.sale_type_id === "string" ? params.sale_type_id : ""
  const parsed = Number(raw)
  const initialSaleTypeId =
    Number.isInteger(parsed) && parsed > 0 ? parsed : null
  return (
    <div className="flex flex-1 flex-col gap-4 sm:gap-6">
      <ReportDetail
        key={initialSaleTypeId ?? "all"}
        kind="sale"
        initialSaleTypeId={initialSaleTypeId}
      />
    </div>
  )
}
