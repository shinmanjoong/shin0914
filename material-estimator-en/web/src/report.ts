import { orderQuantity, round2, type EstimateResult } from "./estimate";

function csvCell(v: string | number): string {
  let s = String(v ?? "");
  // Prefix ' so Excel does not run text starting with =, +, @, - as a formula (CSV injection).
  // Also blocks expressions like "-1+2"; plain negatives ("-5", "-0.5") and a lone "-" stay as they are.
  if (typeof v === "string" && (/^[=+@\t\r]/.test(s) || (/^-./.test(s) && !/^-\d+(\.\d+)?$/.test(s)))) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function row(cells: (string | number)[]): string {
  return cells.map(csvCell).join(",");
}

const AI_NOTE = "Preliminary AI estimate. Have a qualified estimator review it before ordering or contracting.";

/** CSV that opens directly in Excel (with UTF-8 BOM) */
export function toCsv(r: EstimateResult, title: string, note = AI_NOTE): string {
  const lines: string[] = [];
  lines.push(row(["Material Take-off", title]));
  lines.push(row(["Drawing type", r.drawing.drawing_type]));
  lines.push(row(["Structure", r.drawing.structure_type]));
  lines.push(row(["Overall dimensions", r.drawing.overall_dimensions]));
  lines.push("");
  lines.push(row(["[Base quantities]"]));
  lines.push(row(["Item", "Value", "Unit", "Calculation"]));
  for (const q of r.base_quantities) lines.push(row([q.item, round2(q.value), q.unit, q.basis]));
  lines.push("");
  lines.push(row(["[Materials]"]));
  lines.push(
    row(["No", "Trade", "Material", "Spec", "Unit", "Net qty", "Waste (%)", "Order qty", "Confidence", "Calculation"]),
  );
  r.materials.forEach((m, i) =>
    lines.push(
      row([
        i + 1,
        m.trade,
        m.name,
        m.spec,
        m.unit,
        round2(m.quantity),
        round2(m.waste_rate),
        orderQuantity(m),
        CONFIDENCE_LABEL[m.confidence] ?? m.confidence,
        m.basis,
      ]),
    ),
  );
  const section = (name: string, items: string[]) => {
    if (!items.length) return;
    lines.push("");
    lines.push(row([`[${name}]`]));
    items.forEach((t) => lines.push(row(["-", t])));
  };
  section("Assumptions", r.assumptions);
  section("Warnings", r.warnings);
  section("Information needed", r.missing_info);
  lines.push("");
  if (r.accuracy_note) lines.push(row(["Accuracy", r.accuracy_note]));
  lines.push(row([`* ${note}`]));
  return "﻿" + lines.join("\r\n");
}

export const CONFIDENCE_LABEL: Record<string, string> = { high: "High", medium: "Medium", low: "Low" };

/** Group by trade (keeps input order) */
export function groupByTrade<T extends { trade: string }>(items: T[]): [string, T[]][] {
  const map = new Map<string, T[]>();
  for (const it of items) {
    const key = it.trade?.trim() || "Other";
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(it);
  }
  return [...map.entries()];
}

export function formatNumber(v: number): string {
  return round2(v).toLocaleString("en-US", { maximumFractionDigits: 2 });
}
