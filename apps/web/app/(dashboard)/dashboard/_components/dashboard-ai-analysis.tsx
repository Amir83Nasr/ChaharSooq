"use client"

import { api } from "@/lib/api"
import { StreamedAnalysisDialog } from "@/components/ai/streamed-analysis-dialog"

/**
 * Owner/admin action: streams a server-built daily analysis of the dashboard.
 * The report is intentionally ephemeral (regenerated on demand); viewers never
 * see the action because generation spends provider tokens.
 */
export function DashboardAIAnalysis({ canManage }: { canManage: boolean }) {
  if (!canManage) return null
  return (
    <StreamedAnalysisDialog
      triggerLabel="تحلیل روزانه هوش مصنوعی"
      title="تحلیل روزانه هوش مصنوعی"
      description="فروش، خرید، موجودی، ترکیب دسته‌بندی‌ها و اختلاف قیمت رقبا در هفت روز گذشته. این تحلیل بر پایه داده همین لحظه است و جای تصمیم نهایی مدیر را نمی‌گیرد. · بازه: هفت روز گذشته"
      start={(handlers, signal) =>
        api.streamDashboardAnalysis(handlers, signal)
      }
    />
  )
}
