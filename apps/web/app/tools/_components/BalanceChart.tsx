"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface BalanceSeries {
  key: string;
  label: string;
  /** CSS colour, e.g. var(--chart-1). */
  color: string;
  dashed?: boolean;
  /** Value at month 0..n (minor units). Shorter series are treated as 0 after they end. */
  values: bigint[];
}

const HEIGHT = 240;
const PAD = { top: 12, right: 12, bottom: 28, left: 56 };

/** Accessible line chart of total balance over time, with hover crosshair and a table view. */
export function BalanceChart({
  series,
  formatValue,
  formatAxis,
  monthLabel,
  summary,
}: {
  series: BalanceSeries[];
  formatValue: (minor: bigint) => string;
  formatAxis: (minor: number) => string;
  /** Month offset → label for tooltips/table ("Month 14 · Dec 2027"). */
  monthLabel: (month: number) => string;
  /** Plain-language description for screen readers. */
  summary: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(280, Math.round(entry.contentRect.width)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const months = Math.max(1, ...series.map((s) => s.values.length - 1));
  const valueAt = (s: BalanceSeries, m: number) => (m < s.values.length ? Number(s.values[m]) : 0);
  const maxVal = Math.max(1, ...series.flatMap((s) => s.values.map(Number)));

  const ticks = useMemo(() => niceTicks(maxVal), [maxVal]);
  const yMax = ticks[ticks.length - 1] ?? maxVal;
  const innerW = width - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (m: number) => PAD.left + (m / months) * innerW;
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;

  const xTicks = useMemo(() => monthTicks(months, innerW), [months, innerW]);

  const paths = series.map((s) => {
    let d = "";
    for (let m = 0; m < s.values.length; m++) d += `${m === 0 ? "M" : "L"}${x(m).toFixed(1)},${y(Number(s.values[m])).toFixed(1)}`;
    return d;
  });

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const m = Math.round(((e.clientX - rect.left) / rect.width) * months);
    setHover(Math.max(0, Math.min(months, m)));
  };

  // Yearly rows (plus the final month) for the table view.
  const tableMonths = useMemo(() => {
    const step = months > 36 ? 12 : months > 12 ? 6 : 1;
    const list: number[] = [];
    for (let m = 0; m <= months; m += step) list.push(m);
    if (list[list.length - 1] !== months) list.push(months);
    return list;
  }, [months]);

  const tipLeft = hover === null ? 0 : x(hover);
  const tipOnRight = tipLeft < width / 2;

  return (
    <div className="space-y-3">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-fg-2" aria-label="Legend">
        {series.map((s) => (
          <li key={s.key} className="inline-flex items-center gap-2">
            <svg width="22" height="8" aria-hidden>
              <line x1="1" y1="4" x2="21" y2="4" stroke={s.color} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={s.dashed ? "4 4" : undefined} />
            </svg>
            {s.label}
          </li>
        ))}
      </ul>

      <div ref={wrapRef} className="relative w-full">
        <svg width={width} height={HEIGHT} role="img" aria-label={summary} className="block max-w-full overflow-visible">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle" className="fill-fg-3 text-[11px]">
                {formatAxis(t)}
              </text>
            </g>
          ))}
          {xTicks.map((m) => (
            <text key={m} x={x(m)} y={HEIGHT - 8} textAnchor="middle" className="fill-fg-3 text-[11px]">
              {m === 0 ? "Now" : m % 12 === 0 ? `${m / 12}y` : `${m}m`}
            </text>
          ))}
          {series.map((s, i) => (
            <path
              key={s.key}
              d={paths[i]}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={s.dashed ? "6 5" : undefined}
            />
          ))}
          {hover !== null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} stroke="var(--border-strong)" strokeWidth={1} />
              {series.map((s) => (
                <circle key={s.key} cx={x(hover)} cy={y(valueAt(s, hover))} r={4.5} fill={s.color} stroke="var(--surface)" strokeWidth={2} />
              ))}
            </g>
          )}
          <rect
            x={PAD.left}
            y={PAD.top}
            width={innerW}
            height={innerH}
            fill="transparent"
            onPointerMove={onMove}
            onPointerDown={onMove}
            onPointerLeave={() => setHover(null)}
          />
        </svg>

        {hover !== null && (
          <div
            className={cn(
              "pointer-events-none absolute top-2 z-10 min-w-40 rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-overlay",
            )}
            style={tipOnRight ? { left: tipLeft + 12 } : { right: width - tipLeft + 12 }}
          >
            <p className="font-medium text-fg">{monthLabel(hover)}</p>
            <dl className="mt-1 space-y-0.5">
              {series.map((s) => (
                <div key={s.key} className="flex items-center justify-between gap-4">
                  <dt className="inline-flex items-center gap-1.5 text-fg-2">
                    <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.label}
                  </dt>
                  <dd className="num text-fg">{formatValue(BigInt(Math.round(valueAt(s, hover))))}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>

      <details className="group text-sm">
        <summary className="cursor-pointer text-[13px] font-medium text-accent underline-offset-4 hover:underline">Show as a table</summary>
        <div className="mt-3 overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-surface-2 text-fg-2">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">
                  When
                </th>
                {series.map((s) => (
                  <th key={s.key} scope="col" className="px-3 py-2 text-right font-medium">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {tableMonths.map((m) => (
                <tr key={m}>
                  <th scope="row" className="px-3 py-2 font-normal text-fg-2">
                    {monthLabel(m)}
                  </th>
                  {series.map((s) => (
                    <td key={s.key} className="num px-3 py-2 text-right text-fg">
                      {formatValue(BigInt(Math.round(valueAt(s, m))))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/** 3–5 round gridline values from 0 to ≥ max. */
function niceTicks(max: number): number[] {
  const rough = max / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * pow).find((s) => s >= rough) ?? rough;
  const ticks: number[] = [];
  for (let v = 0; v < max + step * 0.001; v += step) ticks.push(v);
  if ((ticks[ticks.length - 1] ?? 0) < max) ticks.push(ticks.length * step);
  return ticks;
}

/** X-axis ticks on whole years (or months for short plans), spaced for the width. */
function monthTicks(months: number, width: number): number[] {
  const maxTicks = Math.max(2, Math.floor(width / 56));
  const candidates = [1, 2, 3, 6, 12, 24, 36, 60, 120];
  const step = candidates.find((s) => months / s <= maxTicks) ?? 120;
  const list: number[] = [];
  for (let m = 0; m <= months; m += step) list.push(m);
  return list;
}
