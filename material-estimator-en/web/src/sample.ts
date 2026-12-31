import type { EstimateResult } from "./spec";
import type { HistoryItem } from "./storage";
import result from "./sample-result.json";

// A real analysis of sample-plan.pdf, run in the app on 2026-12-31 (one run, not picked from several).
// sample-result.json holds the wording and numbers of the exported CSV, unchanged:
// marketing/estimator-reel/sample-plan/ai-result-2026-12-31.csv (compared in e2e tests).
// "scale" and "summary" are empty because the CSV does not contain them. Do not edit the result by hand.
export const SAMPLE_IMAGE = "sample-plan.png";
export const SAMPLE_DATE = "Dec 31, 2026";

export const SAMPLE_ITEM: HistoryItem = {
  id: "sample",
  title: "Sample cabin",
  createdAt: Date.UTC(2026, 11, 31),
  thumb: SAMPLE_IMAGE,
  fileNames: ["sample-plan.pdf"],
  options: { units: "imperial", structure: "auto", trades: [], floorHeight: "", floors: "", includeWaste: true, note: "" },
  result: result as EstimateResult,
};
