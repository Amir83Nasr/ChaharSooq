"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { CalendarDaysIcon, Download } from "lucide-react"

import { EmptyState, ErrorState } from "@workspace/ui/feedback/state"
import { PageHeader } from "@workspace/ui/layout/page-header"
import { Badge } from "@workspace/ui/primitives/badge"
import { Button } from "@workspace/ui/primitives/button"
import { Card, CardContent } from "@workspace/ui/primitives/card"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/primitives/popover"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/primitives/select"
import { Separator } from "@workspace/ui/primitives/separator"
import { Skeleton } from "@workspace/ui/primitives/skeleton"
import { Spinner } from "@workspace/ui/primitives/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/primitives/table"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/primitives/tabs"
import { toast } from "@workspace/ui/primitives/sonner"
import {
  compareJalaliParts,
  formatJalaliParts,
  jalaliDaySpan,
  jalaliPartsToIsoDay,
  toJalaliParts,
  toJalaliPartsUtc,
  type JalaliParts,
} from "@workspace/ui/lib/jalali"
import { toPersianDigits } from "@workspace/ui/lib/number"
import { PersianNumber } from "@workspace/ui/persian/persian-number"
import { JalaliRangeCalendar } from "@workspace/ui/persian/persian-calendar"
import { Price } from "@workspace/ui/persian/price"

import {
  ApiRequestError,
  GENERIC_ERROR_MESSAGE,
  api,
  type CardexPeriod,
  type CardexPeriodKey,
  type ReportFilters,
  type ReportKind,
  type ReportOut,
  type ReportView,
} from "@/lib/api"
import { leaveToLogin } from "@/lib/auth-navigation"
import { downloadFile } from "@/lib/download"
import { useSession } from "@/components/auth/session-provider"
import {
  DataTableToolbar,
  SearchInput,
} from "@/components/data/data-table-toolbar"
import { ReportAIAnalysis } from "./report-ai-analysis"

const FALLBACK_PERIODS: CardexPeriod[] = [
  { key: "today", label: "امروز", from_date: "", to_date: "" },
  { key: "3_days", label: "۳ روز گذشته", from_date: "", to_date: "" },
  { key: "7_days", label: "۷ روز گذشته", from_date: "", to_date: "" },
  { key: "30_days", label: "۳۰ روز گذشته", from_date: "", to_date: "" },
]

const MAX_CUSTOM_RANGE_DAYS = 90
const CUSTOM_RANGE_LIMIT_HINT = "بازه دلخواه حداکثر ۹۰ روز است."
const CUSTOM_RANGE_TOO_LONG = "بازه انتخابی بیش از ۹۰ روز است."
const SEARCH_DEBOUNCE_MS = 400

type CustomRange = { from: string; to: string }

function isoDayToJalali(iso: string): JalaliParts {
  return toJalaliPartsUtc(new Date(`${iso}T00:00:00Z`))
}

function reportError(error: unknown): string {
  return error instanceof ApiRequestError
    ? error.message
    : GENERIC_ERROR_MESSAGE
}

function ReportSkeleton() {
  return (
    <div
      role="status"
      aria-label="در حال بارگذاری گزارش…"
      className="space-y-4"
    >
      <span className="sr-only">در حال بارگذاری گزارش…</span>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-12 w-64 max-w-full" />
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  )
}

function KpiCard({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-1 px-4 py-3.5 sm:px-5 sm:py-4">
        <p className="text-sm text-muted-foreground">{label}</p>
        <div className="text-xl font-bold sm:text-2xl">{value}</div>
      </CardContent>
    </Card>
  )
}

/** One invoice header with its product lines — each invoice gets its own table. */
function InvoiceTable({ report }: { report: ReportOut }) {
  return (
    <div className="space-y-3">
      {report.invoices.map((invoice) => (
        <div
          key={invoice.id}
          className="overflow-hidden rounded-2xl border bg-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5 md:px-4">
            <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold">
                فاکتور{" "}
                {invoice.number !== null ? (
                  <PersianNumber value={invoice.number} />
                ) : (
                  "—"
                )}
              </span>
              {invoice.date ? (
                <span className="text-xs text-muted-foreground">
                  {formatJalaliParts(isoDayToJalali(invoice.date))}
                </span>
              ) : null}
              {invoice.counterparty ? (
                <span className="text-xs text-muted-foreground">
                  {invoice.counterparty}
                </span>
              ) : null}
              {invoice.sale_type_title ? (
                <Badge variant="secondary">
                  {toPersianDigits(invoice.sale_type_title)}
                </Badge>
              ) : null}
            </div>
            <Price value={invoice.amount} className="text-sm font-semibold" />
          </div>
          {/* Fixed layout so every invoice card uses the same column widths. */}
          {invoice.lines.length > 0 ? (
            <Table
              containerClassName="rounded-none border-0"
              className="min-w-140 table-fixed"
            >
              <TableHeader>
                <TableRow>
                  <TableHead>کالا</TableHead>
                  <TableHead className="w-28 text-center">کد کالا</TableHead>
                  <TableHead className="w-20 text-center">تعداد</TableHead>
                  <TableHead className="w-40 text-center">مبلغ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoice.lines.map((line, index) => (
                  <TableRow key={`${invoice.id}-${index}`}>
                    <TableCell className="whitespace-normal">
                      {line.name}
                    </TableCell>
                    <TableCell className="text-center text-xs">
                      <span dir="ltr">{line.sku ?? "—"}</span>
                    </TableCell>
                    <TableCell className="text-center">
                      <PersianNumber value={line.quantity} />
                    </TableCell>
                    <TableCell className="text-center">
                      <Price value={line.amount} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="px-4 py-3 text-xs text-muted-foreground">
              جزئیات اقلام این فاکتور در دسترس نیست.
            </p>
          )}
        </div>
      ))}
    </div>
  )
}

function ProductTable({ report }: { report: ReportOut }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>کالا</TableHead>
          <TableHead className="text-center">کد کالا</TableHead>
          <TableHead>تعداد</TableHead>
          <TableHead>مبلغ</TableHead>
          <TableHead>تعداد فاکتور</TableHead>
          <TableHead>سهم مبلغ</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {report.products.map((product, index) => (
          <TableRow key={`${product.sku ?? "row"}-${index}`}>
            <TableCell className="whitespace-normal">{product.name}</TableCell>
            <TableCell className="text-center text-xs">
              <span dir="ltr">{product.sku ?? "—"}</span>
            </TableCell>
            <TableCell>
              <PersianNumber value={product.quantity} />
            </TableCell>
            <TableCell>
              <Price value={product.amount} />
            </TableCell>
            <TableCell>
              <PersianNumber value={product.invoice_count} />
            </TableCell>
            <TableCell>
              <PersianNumber value={product.share_percent} />٪
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/** The sales or purchase report page: filters, totals, and two table views. */
export function ReportDetail({
  kind,
  initialSaleTypeId = null,
}: {
  kind: ReportKind
  /** Deep link from the sales plans table; pre-applies the type filter. */
  initialSaleTypeId?: number | null
}) {
  const { canManage } = useSession()
  const noun = kind === "sale" ? "فروش" : "خرید"

  const [period, setPeriod] = useState<CardexPeriodKey>("30_days")
  const [customRange, setCustomRange] = useState<CustomRange | null>(null)
  const [saleTypeId, setSaleTypeId] = useState<number | null>(initialSaleTypeId)
  const [query, setQuery] = useState("")
  const [debouncedQuery, setDebouncedQuery] = useState("")
  // Purchases are usually reviewed per product; sales per invoice.
  const [view, setView] = useState<ReportView>(
    kind === "purchase" ? "product" : "invoice"
  )
  const [report, setReport] = useState<ReportOut | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [exporting, setExporting] = useState(false)

  const [pickerOpen, setPickerOpen] = useState(false)
  const [draftFrom, setDraftFrom] = useState<JalaliParts | null>(null)
  const [draftTo, setDraftTo] = useState<JalaliParts | null>(null)
  const [rangeError, setRangeError] = useState<string | null>(null)
  const previousPeriod = useRef<CardexPeriodKey>("30_days")
  const pickerAnchor = useRef<HTMLDivElement | null>(null)

  const today = useMemo(() => toJalaliParts(new Date()), [])
  const goLogin = useCallback(() => leaveToLogin(), [])

  useEffect(() => {
    const t = setTimeout(
      () => setDebouncedQuery(query.trim()),
      SEARCH_DEBOUNCE_MS
    )
    return () => clearTimeout(t)
  }, [query])

  const filters = useMemo<ReportFilters>(
    () => ({
      period,
      from_date: period === "custom" ? customRange?.from : undefined,
      to_date: period === "custom" ? customRange?.to : undefined,
      sale_type_id: saleTypeId ?? undefined,
      q: debouncedQuery,
      view,
    }),
    [period, customRange, saleTypeId, debouncedQuery, view]
  )

  useEffect(() => {
    if (period === "custom" && customRange === null) return
    let cancelled = false
    setLoading(true)
    setError(null)
    api
      .report(kind, filters)
      .then((data) => {
        if (!cancelled) setReport(data)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        if (err instanceof ApiRequestError && err.status === 401) {
          goLogin()
          return
        }
        setError(reportError(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [kind, filters, period, customRange, reloadKey, goLogin])

  const periods = report?.periods?.length ? report.periods : FALLBACK_PERIODS
  const refreshing = loading && report !== null

  function periodLabel(value: CardexPeriodKey | null): string {
    if (value === "custom") {
      return customRange
        ? `${formatJalaliParts(isoDayToJalali(customRange.from))} تا ${formatJalaliParts(isoDayToJalali(customRange.to))}`
        : "بازه دلخواه"
    }
    return periods.find((item) => item.key === value)?.label ?? "۳۰ روز گذشته"
  }

  function openCustomPicker() {
    setRangeError(null)
    setPickerOpen(true)
    if (customRange !== null) {
      setDraftFrom(isoDayToJalali(customRange.from))
      setDraftTo(isoDayToJalali(customRange.to))
      return
    }
    if (report !== null) {
      setDraftFrom(isoDayToJalali(report.from_date))
      setDraftTo(isoDayToJalali(report.to_date))
      return
    }
    setDraftFrom(null)
    setDraftTo(null)
  }

  function handlePeriodChange(value: CardexPeriodKey) {
    if (value === "custom") {
      if (period !== "custom") previousPeriod.current = period
      setPeriod("custom")
      openCustomPicker()
      return
    }
    setPickerOpen(false)
    setPeriod(value)
  }

  function handlePickerOpenChange(open: boolean) {
    setPickerOpen(open)
    if (!open && period === "custom" && customRange === null) {
      setPeriod(previousPeriod.current)
    }
  }

  function handleSelectDay(day: JalaliParts) {
    setRangeError(null)
    if (draftFrom === null || draftTo !== null) {
      setDraftFrom(day)
      setDraftTo(null)
      return
    }
    if (compareJalaliParts(day, draftFrom) < 0) {
      setDraftTo(draftFrom)
      setDraftFrom(day)
      return
    }
    setDraftTo(day)
  }

  function applyCustomRange() {
    if (draftFrom === null || draftTo === null) return
    if (jalaliDaySpan(draftFrom, draftTo) > MAX_CUSTOM_RANGE_DAYS) {
      setRangeError(CUSTOM_RANGE_TOO_LONG)
      return
    }
    setCustomRange({
      from: jalaliPartsToIsoDay(draftFrom),
      to: jalaliPartsToIsoDay(draftTo),
    })
    setPickerOpen(false)
  }

  function clearFilters() {
    setQuery("")
    setDebouncedQuery("")
    setSaleTypeId(null)
    setCustomRange(null)
    setPickerOpen(false)
    setPeriod("30_days")
  }

  async function exportCsv() {
    setExporting(true)
    try {
      await downloadFile(
        api.reportExportUrl(kind, filters),
        `report-${kind}.csv`,
        {
          onUnauthorized: goLogin,
        }
      )
    } catch (err: unknown) {
      if (err instanceof ApiRequestError && err.status === 401) return
      toast.error(
        err instanceof ApiRequestError
          ? err.message
          : "دانلود خروجی ناموفق بود. دوباره تلاش کنید."
      )
    } finally {
      setExporting(false)
    }
  }

  const totals = report?.totals
  const hasFilters =
    query.trim() !== "" || period !== "30_days" || saleTypeId !== null

  return (
    <>
      <PageHeader
        title={`گزارش ${noun}`}
        subtitle={`فاکتورهای ${noun} ثبت‌شده در پارسینا، با تفکیک فاکتور و کالا`}
        actions={
          <>
            <ReportAIAnalysis
              canManage={canManage}
              kind={kind}
              filters={filters}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => void exportCsv()}
              disabled={exporting}
              className="h-11 gap-2 md:h-8"
            >
              {exporting ? (
                <Spinner active />
              ) : (
                <Download className="size-4" aria-hidden="true" />
              )}
              خروجی اکسل
            </Button>
          </>
        }
      />

      <DataTableToolbar>
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="جست‌وجوی فاکتور، طرف حساب یا کالا"
          aria-label={`جست‌وجو در گزارش ${noun}`}
          className="max-md:h-11"
        />

        <div
          ref={pickerAnchor}
          className="flex w-full items-center gap-1 sm:w-auto"
        >
          <Popover open={pickerOpen} onOpenChange={handlePickerOpenChange}>
            <Select
              value={period}
              onValueChange={(value) =>
                handlePeriodChange(value as CardexPeriodKey)
              }
            >
              <SelectTrigger
                className="w-full sm:w-44"
                aria-label={`بازه زمانی گزارش ${noun}`}
              >
                <SelectValue>
                  {(value: string | null) =>
                    periodLabel(value as CardexPeriodKey | null)
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="start">
                <SelectGroup>
                  <SelectLabel>بازه گزارش</SelectLabel>
                  {periods.map((item) => (
                    <SelectItem key={item.key} value={item.key}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
                <SelectSeparator />
                <SelectGroup>
                  <SelectItem value="custom">بازه دلخواه…</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            {period === "custom" ? (
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label="تغییر بازه دلخواه"
                    className="max-md:size-11"
                  />
                }
              >
                <CalendarDaysIcon />
              </PopoverTrigger>
            ) : null}
            <PopoverContent
              anchor={pickerAnchor}
              align="start"
              className="w-78 p-3"
            >
              <JalaliRangeCalendar
                from={draftFrom}
                to={draftTo}
                maxDate={today}
                onSelect={handleSelectDay}
              />
              <Separator className="my-3" />
              <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span>
                  از: {draftFrom ? formatJalaliParts(draftFrom) : "—"}
                </span>
                <span>تا: {draftTo ? formatJalaliParts(draftTo) : "—"}</span>
              </div>
              <p className="mt-2 text-[11px] leading-4 text-muted-foreground">
                {CUSTOM_RANGE_LIMIT_HINT}
              </p>
              {rangeError ? (
                <p role="alert" className="mt-2 text-[11px] text-destructive">
                  {rangeError}
                </p>
              ) : null}
              <div className="mt-3 flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="flex-1"
                  disabled={draftFrom === null || draftTo === null}
                  onClick={applyCustomRange}
                >
                  اعمال بازه
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setPickerOpen(false)}
                >
                  بستن
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {kind === "sale" && report?.sale_types?.length ? (
          <Select
            value={saleTypeId === null ? "all" : String(saleTypeId)}
            onValueChange={(value) =>
              setSaleTypeId(value === "all" ? null : Number(value))
            }
          >
            <SelectTrigger className="w-full sm:w-44" aria-label="نوع فروش">
              <SelectValue>
                {(value: string | null) => {
                  const selected = report.sale_types.find(
                    (item) => String(item.id) === value
                  )
                  return value === null || value === "all" || !selected
                    ? "همه انواع فروش"
                    : toPersianDigits(selected.title)
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent align="start">
              <SelectItem value="all">همه انواع فروش</SelectItem>
              {report.sale_types.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>
                  {toPersianDigits(item.title)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}

        {refreshing ? (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Spinner active className="size-3.5" />
            در حال به‌روزرسانی…
          </span>
        ) : null}

        {hasFilters ? (
          <Button
            variant="destructive"
            size="sm"
            onClick={clearFilters}
            className="max-md:h-11 max-md:w-full"
          >
            پاک‌سازی فیلترها
          </Button>
        ) : null}
      </DataTableToolbar>

      {error && report === null ? (
        <ErrorState
          title={`خطا در بارگذاری گزارش ${noun}`}
          hint={error}
          action={
            <Button onClick={() => setReloadKey((value) => value + 1)}>
              تلاش مجدد
            </Button>
          }
        />
      ) : report === null ? (
        <ReportSkeleton />
      ) : (
        <>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label={`مبلغ ${noun}`}
              value={<Price value={totals?.amount ?? 0} />}
            />
            <KpiCard
              label={`تعداد ${noun}`}
              value={<PersianNumber value={totals?.quantity ?? 0} />}
            />
            <KpiCard
              label="تعداد کالا"
              value={<PersianNumber value={totals?.product_count ?? 0} />}
            />
            <KpiCard
              label="تعداد فاکتور"
              value={<PersianNumber value={totals?.invoice_count ?? 0} />}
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

          {report.configured === false ? (
            <p className="rounded-2xl border border-border/70 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              اتصال پارسینا برای نمایش گزارش {noun} تنظیم نشده است.
            </p>
          ) : report.partial ? (
            <p className="rounded-2xl border border-border/70 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              جزئیات اقلام بخشی از فاکتورها خوانده نشده است؛ جمع مبلغ بر اساس
              سرجمع فاکتورها و جدول کالاها بر اساس اقلام خوانده‌شده است.
            </p>
          ) : null}

          <Tabs
            value={view}
            onValueChange={(value) => setView(value as ReportView)}
          >
            <TabsList aria-label="نحوه نمایش گزارش">
              <TabsTrigger value="invoice">بر اساس فاکتور</TabsTrigger>
              <TabsTrigger value="product">بر اساس کالا</TabsTrigger>
            </TabsList>
            <TabsContent value="invoice">
              {report.invoices.length === 0 ? (
                <EmptyState
                  title={`${noun}ی در این بازه ثبت نشده است`}
                  hint="بازه زمانی یا فیلترها را تغییر دهید."
                />
              ) : (
                <InvoiceTable report={report} />
              )}
            </TabsContent>
            <TabsContent value="product">
              {report.products.length === 0 ? (
                <EmptyState
                  title="کالایی در این بازه ثبت نشده است"
                  hint="بازه زمانی یا فیلترها را تغییر دهید."
                />
              ) : (
                <ProductTable report={report} />
              )}
            </TabsContent>
          </Tabs>
        </>
      )}
    </>
  )
}
