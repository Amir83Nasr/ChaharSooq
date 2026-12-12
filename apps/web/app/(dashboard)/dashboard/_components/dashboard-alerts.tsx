import Link from "next/link"
import { PackageMinus, Scale } from "lucide-react"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/primitives/card"
import { PersianNumber } from "@workspace/ui/persian/persian-number"

import type { DashboardOverview } from "@/lib/api"

const CARD_CLASS =
  "flex items-start gap-3 rounded-2xl border border-border/70 bg-muted/20 p-3.5"

/** Actionable dashboard alerts: low stock and competitor price gaps. */
export function DashboardAlerts({
  overview,
  threshold,
}: {
  overview: DashboardOverview
  threshold: number
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>اقدامات و هشدارهای مهم</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/products?stock=low"
          className={`${CARD_CLASS} transition-colors hover:border-foreground/25 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none`}
          aria-label="مشاهده محصولات با موجودی رو به اتمام"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-500">
            <PackageMinus className="size-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-rose-600 dark:text-rose-500">
              موجودی رو به اتمام
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">
              <PersianNumber value={overview.low} /> کالا · آستانه{" "}
              <PersianNumber value={threshold} /> قلم
            </span>
          </span>
        </Link>

        <Link
          href="/products?price_alert=1"
          className={`${CARD_CLASS} transition-colors hover:border-foreground/25 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none`}
          aria-label="مشاهده محصولات دارای اختلاف قیمت با رقیب"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-500">
            <Scale className="size-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-sky-600 dark:text-sky-500">
              اختلاف قیمت رقبا
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">
              <PersianNumber value={overview.price_alerts} /> کالا · اختلاف بیش از{" "}
              <PersianNumber value={overview.price_alert_percent} />٪ با قیمت
              رقیب
            </span>
          </span>
        </Link>
      </CardContent>
    </Card>
  )
}
