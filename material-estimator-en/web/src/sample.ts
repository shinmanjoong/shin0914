import type { EstimateResult } from "./spec";
import type { HistoryItem } from "./storage";

// A worked example, NOT an AI result: every number is calculated with formulas from the dimensions on
// sample-plan.png and matches marketing/estimator-reel/sample-plan/answer-key.md (checked in e2e tests).
// Never present it as something the app analysed. Swap in a real analysis once one has been verified.
const result: EstimateResult = {
  drawing: {
    drawing_type: "Floor plan, slab detail and schedule",
    building_use: "Cabin",
    structure_type: "Light wood frame",
    scale: "1/2\" = 1'-0\"",
    overall_dimensions: "24'-0\" × 20'-0\", 8'-0\" walls",
    summary: "One-storey, 480 sq ft cabin on a concrete slab, with a living room, a bedroom and a bath.",
  },
  base_quantities: [
    { item: "Floor area (outside)", value: 480, unit: "sq ft", basis: "24 × 20" },
    { item: "Exterior wall length", value: 88, unit: "ft", basis: "2 × (24 + 20)" },
    { item: "Interior partition length", value: 28.5, unit: "ft", basis: "19.08 + 9.40" },
    { item: "Exterior wall area", value: 704, unit: "sq ft", basis: "88 × 8, openings included" },
    { item: "Exterior openings", value: 60, unit: "sq ft", basis: "D1 20 + three W1 36 + W2 4" },
  ],
  materials: [
    {
      trade: "Concrete & rebar", name: "Ready-mix concrete", spec: "3,000 psi", unit: "cu yd",
      quantity: 8, waste_rate: 5, confidence: "high",
      basis: "Slab 24 × 20 × 4 in = 160 cu ft. Thickened edge (88 − 4) × 1 ft × 8 in = 56 cu ft. 216 ÷ 27 = 8.0",
    },
    {
      trade: "Framing", name: "Exterior wall studs", spec: "2x6 SPF, 16 in o.c.", unit: "pcs",
      quantity: 70, waste_rate: 10, confidence: "medium",
      basis: "24 ft walls: 19 studs × 2. 20 ft walls: 16 studs × 2. Extra studs at corners and openings are not included.",
    },
    {
      trade: "Framing", name: "Partition studs", spec: "2x4 SPF, 16 in o.c.", unit: "pcs",
      quantity: 25, waste_rate: 10, confidence: "medium",
      basis: "19.08 ft wall: 16 studs. 9.40 ft wall: 9 studs. Extra studs at corners and doors are not included.",
    },
    {
      trade: "Framing", name: "Exterior wall plates", spec: "2x6 SPF, 1 bottom + 2 top", unit: "ft",
      quantity: 264, waste_rate: 10, confidence: "high", basis: "88 × 3",
    },
    {
      trade: "Framing", name: "Partition plates", spec: "2x4 SPF, 1 bottom + 2 top", unit: "ft",
      quantity: 85.4, waste_rate: 10, confidence: "high", basis: "28.48 × 3",
    },
    {
      trade: "Framing", name: "OSB wall sheathing", spec: "7/16 in, 4×8 ft", unit: "sheets",
      quantity: 20.1, waste_rate: 10, confidence: "high", basis: "(704 − 60 openings) ÷ 32 = 20.1",
    },
    {
      trade: "Drywall & interior finishes", name: "Gypsum board", spec: "1/2 in, 4×8 ft", unit: "sheets",
      quantity: 34.6, waste_rate: 10, confidence: "high",
      basis: "Living and bedroom: walls less openings 744 + ceilings 363 = 1,107 sq ft. ÷ 32 = 34.6",
    },
    {
      trade: "Drywall & interior finishes", name: "Moisture-resistant gypsum board", spec: "1/2 in, 4×8 ft", unit: "sheets",
      quantity: 9.9, waste_rate: 10, confidence: "high",
      basis: "Bath: walls less openings 248 + ceiling 69 = 317 sq ft. ÷ 32 = 9.9",
    },
    {
      trade: "Insulation", name: "Batt insulation", spec: "R-21, for 2x6 walls", unit: "sq ft",
      quantity: 644, waste_rate: 5, confidence: "high", basis: "704 − 60 openings",
    },
    { trade: "Doors & windows", name: "Exterior door D1", spec: "Insulated steel, 3'-0\" × 6'-8\"", unit: "pcs", quantity: 1, waste_rate: 0, confidence: "high", basis: "Schedule" },
    { trade: "Doors & windows", name: "Interior door D2", spec: "Hollow core, 2'-8\" × 6'-8\"", unit: "pcs", quantity: 1, waste_rate: 0, confidence: "high", basis: "Schedule" },
    { trade: "Doors & windows", name: "Interior door D3", spec: "Hollow core, 2'-6\" × 6'-8\"", unit: "pcs", quantity: 1, waste_rate: 0, confidence: "high", basis: "Schedule" },
    { trade: "Doors & windows", name: "Window W1", spec: "Vinyl slider, double glazed, 4'-0\" × 3'-0\"", unit: "pcs", quantity: 3, waste_rate: 0, confidence: "high", basis: "Schedule" },
    { trade: "Doors & windows", name: "Window W2", spec: "Vinyl awning, obscure, 2'-0\" × 2'-0\"", unit: "pcs", quantity: 1, waste_rate: 0, confidence: "high", basis: "Schedule" },
    { trade: "Plumbing & HVAC", name: "Bathtub", spec: "Model not stated", unit: "pcs", quantity: 1, waste_rate: 0, confidence: "high", basis: "Counted on the plan" },
    { trade: "Plumbing & HVAC", name: "Toilet", spec: "Model not stated", unit: "pcs", quantity: 1, waste_rate: 0, confidence: "high", basis: "Counted on the plan" },
    { trade: "Plumbing & HVAC", name: "Lavatory", spec: "Model not stated", unit: "pcs", quantity: 1, waste_rate: 0, confidence: "high", basis: "Counted on the plan" },
  ],
  assumptions: [
    "Waste: 5% for concrete and insulation, 10% for lumber, sheathing and gypsum board.",
    "Studs are counted at 16 in spacing plus one per wall.",
  ],
  warnings: ["Headers and the extra studs at corners and openings are not counted."],
  missing_info: ["Roof, siding, reinforcement, electrical and mechanical drawings. The sheet says they are out of its scope."],
  accuracy_note: "",
};

export const SAMPLE_IMAGE = "sample-plan.png";

export const SAMPLE_ITEM: HistoryItem = {
  id: "sample",
  title: "Sample cabin",
  createdAt: 0,
  thumb: SAMPLE_IMAGE,
  fileNames: ["sample-plan.png"],
  options: { units: "imperial", structure: "wood", trades: [], floorHeight: "8", floors: "1", includeWaste: true, note: "" },
  result,
};
