"use client"

import Link from "next/link"
import { useRef, useState } from "react"
import { Copy, RefreshCw, Sparkles, Square } from "lucide-react"

import { Button } from "@workspace/ui/primitives/button"
import { Spinner } from "@workspace/ui/primitives/spinner"
import { toast } from "@workspace/ui/primitives/sonner"
import { formatPersianDate } from "@workspace/ui/lib/date"
import { formatPersianNumber } from "@workspace/ui/lib/number"
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "@workspace/ui/primitives/responsive-dialog"

import { api, type AIStreamDone } from "@/lib/api"

const GENERATE_ERROR = "تحلیل روزانه انجام نشد. دوباره تلاش کنید."

type Phase = "idle" | "reading" | "writing"

/**
 * Owner/admin action: streams a server-built daily analysis of the dashboard.
 * The report is intentionally ephemeral (regenerated on demand); viewers never
 * see the action because generation spends provider tokens.
 */
export function DashboardAIAnalysis({ canManage }: { canManage: boolean }) {
  const [open, setOpen] = useState(false)
  const [report, setReport] = useState("")
  const [done, setDone] = useState<AIStreamDone | null>(null)
  const [generatedAt, setGeneratedAt] = useState<Date | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>("idle")
  const controllerRef = useRef<AbortController | null>(null)
  const busy = phase !== "idle"

  async function start() {
    if (!canManage || busy) return
    const controller = new AbortController()
    controllerRef.current = controller
    const startedAt = new Date()
    let firstChunk = true
    setPhase("reading")
    setError(null)
    setDone(null)
    try {
      await api.streamDashboardAnalysis(
        {
          onDelta: (chunk) => {
            setPhase("writing")
            // Keep the previous report visible while the new one is being
            // generated; replace it only when the new text starts arriving.
            if (firstChunk) {
              firstChunk = false
              setGeneratedAt(startedAt)
              setReport(chunk)
              return
            }
            setReport((previous) => previous + chunk)
          },
          onDone: setDone,
        },
        controller.signal
      )
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return
      setError(err instanceof Error ? err.message : GENERATE_ERROR)
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null
      setPhase("idle")
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      controllerRef.current?.abort()
      setOpen(false)
      return
    }
    setOpen(true)
    // One click starts the daily analysis; reopen keeps the previous text.
    if (report === "" && !busy) void start()
  }

  function stop() {
    controllerRef.current?.abort()
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(report)
      toast.success("تحلیل کپی شد.")
    } catch {
      toast.error("کپی تحلیل انجام نشد.")
    }
  }

  if (!canManage) return null

  return (
    <>
      <Button
        type="button"
        onClick={() => handleOpenChange(true)}
        className="h-11 gap-2 md:h-8"
      >
        <Sparkles className="size-4" aria-hidden="true" />
        تحلیل روزانه هوش مصنوعی
      </Button>

      <ResponsiveDialog open={open} onOpenChange={handleOpenChange}>
        <ResponsiveDialogContent
          aria-label="تحلیل روزانه هوش مصنوعی"
          className="sm:max-w-4xl"
        >
          <ResponsiveDialogHeader className="pe-8">
            <ResponsiveDialogTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" aria-hidden="true" />
              تحلیل روزانه هوش مصنوعی
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              فروش، خرید، موجودی، ترکیب دسته‌بندی‌ها و اختلاف قیمت رقبا در هفت روز
              گذشته. این تحلیل بر پایهٔ دادهٔ همین لحظه است و جای تصمیم نهایی مدیر
              را نمی‌گیرد.
              <span className="mt-1 block text-xs">
                تاریخ تحلیل:{" "}
                {generatedAt ? formatPersianDate(generatedAt) : "—"} · بازه: هفت
                روز گذشته
              </span>
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>

          <div className="max-h-[65vh] min-h-24 overflow-y-auto rounded-2xl border border-border/70 bg-muted/20 p-3">
            {busy ? (
              <p
                role="status"
                className="flex items-center gap-2 text-xs text-muted-foreground"
              >
                <Spinner active />
                {phase === "reading"
                  ? "در حال تحلیل داده‌ها… (ممکن است تا یک دقیقه طول بکشد)"
                  : "در حال نوشتن تحلیل…"}
              </p>
            ) : null}

            {error ? (
              <div className="space-y-2">
                <p role="alert" className="text-xs leading-6 text-destructive">
                  {error}
                </p>
                <p className="text-[11px] leading-5 text-muted-foreground">
                  اگر مدل هوش مصنوعی تنظیم نشده است، از{" "}
                  <Link
                    href="/settings/ai"
                    className="underline underline-offset-4"
                  >
                    تنظیمات هوش مصنوعی
                  </Link>{" "}
                  آن را کامل کنید.
                </p>
              </div>
            ) : null}

            {report !== "" ? (
              <div
                dir="rtl"
                className="text-[13px] leading-7 whitespace-pre-wrap"
              >
                {report}
                {busy ? (
                  <span
                    aria-hidden="true"
                    className="ms-0.5 inline-block h-4 w-1 animate-pulse bg-primary align-middle"
                  />
                ) : null}
              </div>
            ) : null}

            {!busy && report === "" && error === null ? (
              <p className="text-xs text-muted-foreground">
                در حال آماده‌سازی تحلیل…
              </p>
            ) : null}
          </div>

          <ResponsiveDialogFooter className="sm:justify-between">
            <p className="text-[11px] leading-5 text-muted-foreground">
              {done
                ? `${done.model} · ${formatPersianNumber(done.latency_ms)} میلی‌ثانیه`
                : "تولید تحلیل ممکن است تا یک دقیقه طول بکشد."}
            </p>
            <div className="flex items-center gap-2">
              {busy ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={stop}
                  className="h-11 gap-1.5 sm:h-8"
                >
                  <Square className="size-3" aria-hidden="true" />
                  توقف
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void start()}
                    className="h-11 gap-1.5 sm:h-8"
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    تولید مجدد
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => void copy()}
                    disabled={report === ""}
                    className="h-11 gap-1.5 sm:h-8"
                  >
                    <Copy className="size-3.5" aria-hidden="true" />
                    کپی
                  </Button>
                </>
              )}
            </div>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  )
}
