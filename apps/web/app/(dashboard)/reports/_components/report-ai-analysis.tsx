"use client"

import { api, type ReportFilters, type ReportKind } from "@/lib/api"
import { StreamedAnalysisDialog } from "@/components/ai/streamed-analysis-dialog"

/**
 * Owner/admin action inside a report page. The stream starts from the filters
 * the page is showing; the backend builds the data context itself.
 */
export function ReportAIAnalysis({
  canManage,
  kind,
  filters,
}: {
  canManage: boolean
  kind: ReportKind
  filters: ReportFilters
}) {
  if (!canManage) return null
  const noun = kind === "sale" ? "فروش" : "خرید"
  // A new filter set is a new conversation: remount instead of showing the
  // previous filters' report.
  const contextKey = [
    filters.period,
    filters.from_date,
    filters.to_date,
    filters.sale_type_id,
    filters.q,
    filters.view,
  ].join("|")
  return (
    <StreamedAnalysisDialog
      key={contextKey}
      triggerLabel="تحلیل با هوش مصنوعی"
      title={`تحلیل گزارش ${noun}`}
      description={`تحلیل داده‌های فیلترشده همین صفحه (${noun})؛ مبلغ‌ها به تومان است و این تحلیل جای تصمیم نهایی مدیر را نمی‌گیرد.`}
      start={(handlers, signal) =>
        api.streamReportAnalysis(kind, filters, handlers, signal)
      }
    />
  )
}
