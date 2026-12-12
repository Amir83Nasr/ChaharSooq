"use client"

import { Cell, Pie, PieChart } from "recharts"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/primitives/card"
import { ChartContainer, ChartTooltip } from "@workspace/ui/primitives/chart"
import { formatPersianNumber } from "@workspace/ui/lib/number"
import { PersianNumber } from "@workspace/ui/persian/persian-number"
import { Price } from "@workspace/ui/persian/price"

import type { ActivityCategory } from "@/lib/api"

type CategoryDatum = {
  key: string
  label: string
  amount: number
  percent: number
  color: string
}

function dataOf(categories: ActivityCategory[]): CategoryDatum[] {
  return categories.slice(0, 5).map((category, index) => ({
    key: `slot${index + 1}`,
    label: category.top_group,
    amount: category.amount,
    percent: category.percent,
    color: `var(--chart-${index + 1})`,
  }))
}

/** Sale share of each catalog section for the selected window. */
export function DashboardCategoryChart({
  categories,
  partial,
}: {
  categories: ActivityCategory[]
  partial: boolean
}) {
  const data = dataOf(categories)
  return (
    <Card>
      <CardHeader>
        <CardTitle>ترکیب فروش دسته‌بندی‌ها</CardTitle>
        {partial ? (
          <p className="text-[11px] leading-5 text-muted-foreground">
            سهم بخش‌ها بر اساس بخشی از فاکتورهای بازه محاسبه شده است.
          </p>
        ) : null}
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="rounded-2xl border border-border/70 bg-muted/30 px-3 py-10 text-center text-xs text-muted-foreground">
            در این بازه فروشی برای تفکیک دسته‌بندی ثبت نشده است.
          </p>
        ) : (
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <ChartContainer
              config={{}}
              dir="rtl"
              className="aspect-square h-44 w-44 shrink-0"
            >
              <PieChart>
                <Pie
                  data={data}
                  dataKey="amount"
                  nameKey="label"
                  innerRadius="58%"
                  outerRadius="88%"
                  strokeWidth={0}
                  paddingAngle={2}
                >
                  {data.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Pie>
                <ChartTooltip
                  cursor={false}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const datum = payload[0]?.payload as CategoryDatum
                    if (!datum) return null
                    return (
                      <div className="rounded-lg border border-border/50 bg-background px-2.5 py-2 text-xs shadow-xl">
                        <p className="font-medium">{datum.label}</p>
                        <p className="mt-1 flex items-center gap-2 text-muted-foreground">
                          <span>{formatPersianNumber(datum.percent)}٪</span>
                          <Price value={datum.amount} className="font-medium" />
                        </p>
                      </div>
                    )
                  }}
                />
              </PieChart>
            </ChartContainer>
            <ul className="flex w-full min-w-0 flex-col gap-2">
              {data.map((entry) => (
                <li key={entry.key} className="flex items-center gap-2 text-xs">
                  <span
                    aria-hidden="true"
                    className="size-2 shrink-0 rounded-[2px]"
                    style={{ backgroundColor: entry.color }}
                  />
                  <span className="min-w-0 flex-1 truncate">{entry.label}</span>
                  <span className="shrink-0 font-medium tabular-nums">
                    <PersianNumber value={entry.percent} />٪
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
