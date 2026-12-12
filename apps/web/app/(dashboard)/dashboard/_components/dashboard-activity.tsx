"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ShoppingCart, Truck, Wallet } from "lucide-react"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/primitives/select"
import { Card, CardContent } from "@workspace/ui/primitives/card"
import { Skeleton } from "@workspace/ui/primitives/skeleton"
import { Price } from "@workspace/ui/persian/price"

import {
  ApiRequestError,
  GENERIC_ERROR_MESSAGE,
  api,
  type CardexPeriodKey,
  type DashboardActivity,
  type DashboardOverview,
} from "@/lib/api"
import { leaveToLogin } from "@/lib/auth-navigation"
import { DashboardAlerts } from "./dashboard-alerts"
import { DashboardCategoryChart } from "./dashboard-category-chart"
import { DashboardTrendChart } from "./dashboard-trend-chart"

const DEFAULT_PERIOD: CardexPeriodKey = "7_days"

const FALLBACK_PERIODS: { key: CardexPeriodKey; label: string }[] = [
  { key: "today", label: "امروز" },
  { key: "3_days", label: "۳ روز گذشته" },
  { key: "7_days", label: "۷ روز گذشته" },
  { key: "30_days", label: "۳۰ روز گذشته" },
]

function KpiCard({
  icon,
  label,
  hint,
  value,
  loading,
}: {
  icon: React.ReactNode
  label: string
  hint: string
  value: number
  loading: boolean
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-1 px-4 py-3.5 sm:px-5 sm:py-4">
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {icon}
          {label}
        </p>
        {loading ? (
          <Skeleton className="h-8 w-32" />
        ) : (
          <Price value={value} className="text-xl font-bold sm:text-2xl" />
        )}
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  )
}

/**
 * The dashboard's top section: sales/purchases/stock value, the aggregate
 * trend and category charts, and the actionable alerts.
 */
export function DashboardActivitySection({
  overview,
  threshold,
}: {
  overview: DashboardOverview
  threshold: number
}) {
  const [period, setPeriod] = useState<CardexPeriodKey>(DEFAULT_PERIOD)
  const [activity, setActivity] = useState<DashboardActivity | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    api
      .dashboardActivity(period)
      .then((data) => {
        if (!cancelled) setActivity(data)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (err instanceof ApiRequestError && err.status === 401) {
          leaveToLogin()
          return
        }
        setError(
          err instanceof ApiRequestError ? err.message : GENERIC_ERROR_MESSAGE
        )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [period])

  const periods = activity?.periods?.length
    ? activity.periods
    : FALLBACK_PERIODS
  const periodLabel =
    periods.find((item) => item.key === period)?.label ?? "۷ روز گذشته"
  const showActivity = activity !== null

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">فروش و خرید</h2>
          <p className="text-xs text-muted-foreground">
            جمع عملکرد در بازه انتخابی و ترکیب فروش بخش‌ها
          </p>
        </div>
        <Select
          value={period}
          onValueChange={(value) => setPeriod(value as CardexPeriodKey)}
        >
          <SelectTrigger
            className="h-11 sm:h-8"
            aria-label="بازه زمانی داشبورد"
          >
            <SelectValue>
              {(value: string | null) =>
                periods.find((item) => item.key === value)?.label ?? periodLabel
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent align="start">
            {periods.map((item) => (
              <SelectItem key={item.key} value={item.key}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        <KpiCard
          icon={<ShoppingCart className="size-4" aria-hidden="true" />}
          label="فروش کل"
          hint={`در ${periodLabel}`}
          value={activity?.sale_total ?? 0}
          loading={loading && !showActivity}
        />
        <KpiCard
          icon={<Truck className="size-4" aria-hidden="true" />}
          label="خرید کل"
          hint={`در ${periodLabel}`}
          value={activity?.purchase_total ?? 0}
          loading={loading && !showActivity}
        />
        <KpiCard
          icon={<Wallet className="size-4" aria-hidden="true" />}
          label="ارزش موجودی"
          hint="مجموع قیمت × موجودی"
          value={overview.stock_value}
          loading={false}
        />
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
        >
          {error}
        </p>
      ) : null}

      {showActivity && activity.configured === false ? (
        <p className="rounded-2xl border border-border/70 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          اتصال پارسینا برای نمایش فروش و خرید تنظیم نشده است.{" "}
          <Link href="/settings/sync" className="underline underline-offset-4">
            تنظیم همگام‌سازی
          </Link>
        </p>
      ) : null}

      {showActivity ? (
        <>
          {/* The trend is the decision-making chart: it spans the full
              dashboard width, with the category split and alerts below. */}
          <DashboardTrendChart series={activity.series} />
          <div className="grid gap-4 lg:grid-cols-2">
            <DashboardCategoryChart
              categories={activity.categories}
              partial={activity.categories_partial}
            />
            <DashboardAlerts overview={overview} threshold={threshold} />
          </div>
        </>
      ) : loading ? (
        <>
          <Skeleton className="h-96 rounded-2xl" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-72 rounded-2xl" />
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        </>
      ) : (
        <DashboardAlerts overview={overview} threshold={threshold} />
      )}
    </section>
  )
}
