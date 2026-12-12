"use client"

import { useMemo, useState } from "react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts"

import { Button } from "@workspace/ui/primitives/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/primitives/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@workspace/ui/primitives/chart"
import { formatPersianDate } from "@workspace/ui/lib/date"
import { Price } from "@workspace/ui/persian/price"
import { cn } from "@workspace/ui/lib/utils"

import type { ActivityPoint } from "@/lib/api"

type Direction = "all" | "sale" | "purchase"
type Variant = "bar" | "line"

const chartConfig = {
  sale: { label: "فروش", color: "var(--chart-1)" },
  purchase: { label: "خرید", color: "var(--chart-2)" },
} satisfies ChartConfig

const DIRECTIONS: { value: Direction; label: string }[] = [
  { value: "all", label: "هر دو" },
  { value: "sale", label: "فروش" },
  { value: "purchase", label: "خرید" },
]

const VARIANTS: { value: Variant; label: string }[] = [
  { value: "bar", label: "میله‌ای" },
  { value: "line", label: "خطی" },
]

function SegmentedFilter<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex h-8 items-center rounded-2xl border border-border/70 bg-muted/40 p-0.5"
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <Button
            key={option.value}
            type="button"
            variant="ghost"
            size="xs"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-full rounded-xl px-2.5 text-xs",
              active
                ? "bg-background text-foreground shadow-xs hover:bg-background"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {option.label}
          </Button>
        )
      })}
    </div>
  )
}

function pointsOf(series: ActivityPoint[]) {
  return series.map((point) => ({
    label: formatPersianDate(new Date(`${point.date.slice(0, 10)}T12:00:00Z`)),
    sale: point.sale,
    purchase: point.purchase,
  }))
}

/** Aggregate purchase/sale trend for the whole catalog, with view controls. */
export function DashboardTrendChart({ series }: { series: ActivityPoint[] }) {
  const [direction, setDirection] = useState<Direction>("all")
  const [variant, setVariant] = useState<Variant>("line")
  const points = useMemo(() => pointsOf(series), [series])
  const hasData = series.some((point) => point.sale > 0 || point.purchase > 0)
  const visibleKinds: ("sale" | "purchase")[] =
    direction === "all" ? ["sale", "purchase"] : [direction]

  const tooltipContent = (
    <ChartTooltipContent
      formatter={(value, name) => {
        const numeric = typeof value === "number" ? value : Number(value)
        const key = name === "sale" ? "sale" : "purchase"
        return (
          <div className="flex w-full items-center gap-2">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-[2px]"
              style={{ backgroundColor: chartConfig[key].color }}
            />
            <span className="text-muted-foreground">
              {chartConfig[key].label}
            </span>
            <span className="ms-auto font-medium tabular-nums">
              <Price
                value={Number.isFinite(numeric) ? Math.round(numeric) : 0}
              />
            </span>
          </div>
        )
      }}
    />
  )

  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>روند خرید و فروش</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedFilter
              label="نوع تراکنش"
              value={direction}
              options={DIRECTIONS}
              onChange={setDirection}
            />
            <SegmentedFilter
              label="نحوه نمایش"
              value={variant}
              options={VARIANTS}
              onChange={setVariant}
            />
          </div>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          {visibleKinds.map((key) => (
            <span key={key} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="size-2 rounded-[2px]"
                style={{ backgroundColor: chartConfig[key].color }}
              />
              {chartConfig[key].label}
            </span>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <p className="rounded-2xl border border-border/70 bg-muted/30 px-3 py-10 text-center text-xs text-muted-foreground">
            برای این بازه خرید یا فروشی ثبت نشده است.
          </p>
        ) : (
          <ChartContainer
            config={chartConfig}
            dir="rtl"
            className="aspect-auto h-72 w-full sm:h-80"
          >
            {variant === "line" ? (
              <AreaChart
                accessibilityLayer
                data={points}
                margin={{ top: 12, right: 8, left: 8, bottom: 0 }}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  fontSize={10}
                  interval="preserveStartEnd"
                  minTickGap={8}
                />
                <YAxis hide />
                <ChartTooltip cursor={false} content={tooltipContent} />
                {visibleKinds.map((key) => (
                  <Area
                    key={key}
                    dataKey={key}
                    type="linear"
                    fill={`var(--color-${key})`}
                    fillOpacity={0.25}
                    stroke={`var(--color-${key})`}
                    strokeWidth={2}
                  />
                ))}
              </AreaChart>
            ) : (
              <BarChart
                accessibilityLayer
                data={points}
                margin={{ top: 12, right: 8, left: 8, bottom: 0 }}
                barCategoryGap="26%"
                barGap={2}
              >
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  fontSize={10}
                  interval="preserveStartEnd"
                  minTickGap={8}
                />
                <YAxis hide />
                <ChartTooltip cursor={false} content={tooltipContent} />
                {visibleKinds.map((key) => (
                  <Bar
                    key={key}
                    dataKey={key}
                    fill={`var(--color-${key})`}
                    radius={[6, 6, 0, 0]}
                  />
                ))}
              </BarChart>
            )}
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}
