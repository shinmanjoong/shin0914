import { orderQuantity, round2, type EstimateResult, type Usage } from "./estimate";

function csvCell(v: string | number): string {
  let s = String(v ?? "");
  // 엑셀이 =, +, @, - 로 시작하는 글자를 수식으로 실행하지 않게 앞에 ' 를 붙입니다(CSV 수식 주입 방지).
  // "-1+2" 같은 계산식도 막고, 순수한 음수("-5", "-0.5")와 "-" 한 글자만 그대로 둡니다.
  if (typeof v === "string" && (/^[=+@\t\r]/.test(s) || (/^-./.test(s) && !/^-\d+(\.\d+)?$/.test(s)))) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function row(cells: (string | number)[]): string {
  return cells.map(csvCell).join(",");
}

/** 엑셀에서 바로 열리는 CSV(UTF-8 BOM 포함) */
export function toCsv(r: EstimateResult, title: string, usage?: Usage, files: string[] = [], pageTotal?: number): string {
  const lines: string[] = [];
  lines.push(row(["자재 물량 산출서", title]));
  files.forEach((f, i) => lines.push(row([files.length > 1 ? `도면 파일 ${i + 1}` : "도면 파일", f])));
  if (pageTotal) lines.push(row(["분석한 쪽수", pageTotal]));
  lines.push(row(["도면 종류", r.drawing.drawing_type]));
  lines.push(row(["구조", r.drawing.structure_type]));
  lines.push(row(["전체 치수", r.drawing.overall_dimensions]));
  lines.push("");
  lines.push(row(["[기본 수량]"]));
  lines.push(row(["항목", "값", "단위", "산출 근거"]));
  for (const q of r.base_quantities) lines.push(row([q.item, round2(q.value), q.unit, q.basis]));
  lines.push("");
  lines.push(row(["[자재 목록]"]));
  lines.push(
    row(["No", "공종", "자재명", "규격", "단위", "정미 수량", "할증률(%)", "소요 수량", "확인 상태", "산출 근거", "적용한 기준", "더하면 좋은 자료"]),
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
        m.reason ?? "",
        m.needed ?? "",
      ]),
    ),
  );
  const section = (name: string, items: string[]) => {
    if (!items.length) return;
    lines.push("");
    lines.push(row([`[${name}]`]));
    items.forEach((t) => lines.push(row(["-", t])));
  };
  section("적용한 기준값", r.assumptions);
  section("함께 확인할 점", r.warnings);
  section("더 정확하게 하려면", r.missing_info);
  lines.push("");
  if (r.accuracy_note) lines.push(row(["정확도", r.accuracy_note]));
  if (usage) {
    lines.push(row(["분석 시간(초)", usage.seconds]));
    lines.push(row(["사용량(토큰)", `입력 ${usage.inputTokens} / 출력 ${usage.outputTokens}`, usage.model]));
  }
  lines.push(row(["※ AI가 도면을 읽고 뽑은 개략 물량입니다. ‘기준값 적용’과 ‘상세도 추천’ 항목은 일반적인 값으로 계산했으니, 발주·계약 전에 적산 담당자와 함께 확인해 주세요."]));
  return "﻿" + lines.join("\r\n");
}

export const CONFIDENCE_LABEL: Record<string, string> = { high: "도면 확인", medium: "기준값 적용", low: "상세도 추천" };

/** 공종별로 묶기(입력 순서 유지) */
export function groupByTrade<T extends { trade: string }>(items: T[]): [string, T[]][] {
  const map = new Map<string, T[]>();
  for (const it of items) {
    const key = it.trade?.trim() || "기타";
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(it);
  }
  return [...map.entries()];
}

export function formatNumber(v: number): string {
  return round2(v).toLocaleString("ko-KR", { maximumFractionDigits: 2 });
}
