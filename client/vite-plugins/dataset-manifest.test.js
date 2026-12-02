import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  normalizePeriod,
  buildManifest,
  parseCrawlFilename,
  writeManifest,
} from "./dataset-manifest.js";

// ─── normalizePeriod: accepted spellings ──────────────────────────────────────

test("normalizePeriod – single month uses the full month name as the label", () => {
  assert.deepEqual(normalizePeriod("Aug2025"), {
    key: "Aug2025",
    label: "August 2025",
    sortKey: "2025-08",
  });
});

test("normalizePeriod – every standard 3-letter abbreviation is accepted", () => {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  months.forEach((month, i) => {
    const result = normalizePeriod(`${month}2026`);
    assert.equal(result.key, `${month}2026`);
    assert.equal(result.sortKey, `2026-${String(i + 1).padStart(2, "0")}`);
  });
});

test("normalizePeriod – the key is always identical to the period in the filename", () => {
  for (const period of ["May2026", "FebMar2025", "AugSepOct2025", "AugSep2026"]) {
    assert.equal(normalizePeriod(period).key, period);
  }
});

// ─── normalizePeriod: labels ──────────────────────────────────────────────────

test("normalizePeriod – two months are labelled as a range", () => {
  assert.deepEqual(normalizePeriod("FebMar2025"), {
    key: "FebMar2025",
    label: "Feb-Mar 2025",
    sortKey: "2025-02",
  });
});

test("normalizePeriod – three months are labelled first-last (AugSepOct2025 → Aug-Oct 2025)", () => {
  assert.deepEqual(normalizePeriod("AugSepOct2025"), {
    key: "AugSepOct2025",
    label: "Aug-Oct 2025",
    sortKey: "2025-08",
  });
});

test("normalizePeriod – four or more months are also labelled first-last", () => {
  assert.equal(normalizePeriod("JanFebMarApr2026").label, "Jan-Apr 2026");
});

test("normalizePeriod – AugSep2026 label is Aug-Sep 2026", () => {
  assert.equal(normalizePeriod("AugSep2026").label, "Aug-Sep 2026");
});

// ─── normalizePeriod: rejected spellings ──────────────────────────────────────

test("normalizePeriod – full month names are rejected", () => {
  assert.equal(normalizePeriod("August2025"), null);
  assert.equal(normalizePeriod("April2026"), null);
  assert.equal(normalizePeriod("FebruaryMarch2025"), null);
});

test("normalizePeriod – Sept and September are rejected (only Sep is standard)", () => {
  assert.equal(normalizePeriod("Sept2025"), null);
  assert.equal(normalizePeriod("September2025"), null);
  assert.equal(normalizePeriod("AugSeptOct2025"), null);
});

test("normalizePeriod – wrong capitalisation is rejected", () => {
  assert.equal(normalizePeriod("aug2025"), null);
  assert.equal(normalizePeriod("AUG2025"), null);
  assert.equal(normalizePeriod("augSep2025"), null);
});

test("normalizePeriod – object-prototype names are not treated as months", () => {
  assert.equal(normalizePeriod("constructor2025"), null);
  assert.equal(normalizePeriod("toString2025"), null);
});

test("normalizePeriod – unknown token returns null", () => {
  assert.equal(normalizePeriod("Foo2025"), null);
  assert.equal(normalizePeriod("FooBar2025"), null);
});

test("normalizePeriod – missing year returns null", () => {
  assert.equal(normalizePeriod("Aug"), null);
});

test("normalizePeriod – year only returns null", () => {
  assert.equal(normalizePeriod("2025"), null);
});

// ─── buildManifest ────────────────────────────────────────────────────────────

function makeFixture(tree) {
  const root = mkdtempSync(join(tmpdir(), "dataset-manifest-"));
  for (const [state, files] of Object.entries(tree)) {
    const stateDir = join(root, state);
    mkdirSync(stateDir, { recursive: true });
    for (const file of files) writeFileSync(join(stateDir, file), "");
  }
  return root;
}

test("buildManifest – discovers states and periods, sorted chronologically", () => {
  const root = makeFixture({
    CA: [
      "Crawl_Data_CA - May2025.parquet",
      "Crawl_Data_CA - Dec2023.parquet",
      "Crawl_Data_CA - Jan2026.parquet",
    ],
  });
  try {
    const m = buildManifest(root);
    assert.deepEqual(m.states, ["CA"]);
    assert.deepEqual(
      m.periodsByState.CA.map((p) => p.key),
      ["Dec2023", "May2025", "Jan2026"],
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("buildManifest – keeps the original filename and a first-last label for 3 months", () => {
  const root = makeFixture({ CA: ["Crawl_Data_CA - AugSepOct2025.parquet"] });
  try {
    const p = buildManifest(root).periodsByState.CA[0];
    assert.equal(p.key, "AugSepOct2025");
    assert.equal(p.label, "Aug-Oct 2025");
    assert.equal(p.file, "Crawl_Data_CA - AugSepOct2025.parquet");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("buildManifest – skips non-standard month spellings with a warning", () => {
  const root = makeFixture({
    CA: [
      "Crawl_Data_CA - May2025.parquet",
      "Crawl_Data_CA - April2026.parquet",
      "Crawl_Data_CA - AugSeptOct2025.parquet",
    ],
  });
  try {
    const m = buildManifest(root);
    assert.deepEqual(
      m.periodsByState.CA.map((p) => p.key),
      ["May2025"],
    );
    assert.equal(m.warnings.length, 2);
    assert.match(m.warnings.join("\n"), /April2026/);
    assert.match(m.warnings.join("\n"), /AugSeptOct2025/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("buildManifest – skips PotentiallyNonCompliantSites files", () => {
  const root = makeFixture({
    CA: [
      "Crawl_Data_CA - May2025.parquet",
      "Crawl_Data_CA - PotentiallyNonCompliantSitesMay2025.parquet",
    ],
  });
  try {
    const m = buildManifest(root);
    assert.equal(m.periodsByState.CA.length, 1);
    assert.equal(m.periodsByState.CA[0].key, "May2025");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("buildManifest – warns on unrecognized period token and skips it", () => {
  const root = makeFixture({
    CA: ["Crawl_Data_CA - May2025.parquet", "Crawl_Data_CA - FooBar2025.parquet"],
  });
  try {
    const m = buildManifest(root);
    assert.equal(m.periodsByState.CA.length, 1);
    assert.equal(m.warnings.length, 1);
    assert.match(m.warnings[0], /FooBar2025/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("buildManifest – ignores non-state directories and non-parquet files", () => {
  const root = makeFixture({
    CA: ["Crawl_Data_CA - May2025.parquet", "README.md"],
    notes: ["Crawl_Data_XX - May2025.parquet"],
  });
  try {
    const m = buildManifest(root);
    assert.deepEqual(m.states, ["CA"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// ─── NJ_NY ────────────────────────────────────────────────────────────────────

test("buildManifest – supports the NJ_NY state folder and filenames", () => {
  const root = makeFixture({
    CA: ["Crawl_Data_CA - May2025.parquet"],
    NJ_NY: ["Crawl_Data_NJ_NY - May2025.parquet", "Crawl_Data_NJ_NY - AugSep2026.parquet"],
  });
  try {
    const m = buildManifest(root);
    assert.deepEqual(m.states, ["CA", "NJ_NY"]);
    assert.deepEqual(
      m.periodsByState.NJ_NY.map((p) => p.key),
      ["May2025", "AugSep2026"],
    );
    assert.equal(m.periodsByState.NJ_NY[0].file, "Crawl_Data_NJ_NY - May2025.parquet");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("buildManifest – ignores files whose state prefix doesn't match the folder", () => {
  const root = makeFixture({ NJ_NY: ["Crawl_Data_NJ - May2025.parquet"] });
  try {
    assert.deepEqual(buildManifest(root).states, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// ─── Raw CSV handling / helpers ───────────────────────────────────────────────

test("buildManifest – ignores raw CSVs but warns how to convert them", () => {
  const root = makeFixture({
    CA: ["Crawl_Data_CA - May2025.parquet", "Crawl_Data_CA - Jun2025.csv"],
  });
  try {
    const m = buildManifest(root);
    assert.deepEqual(
      m.periodsByState.CA.map((p) => p.key),
      ["May2025"],
    );
    assert.equal(m.warnings.length, 1);
    assert.match(m.warnings[0], /Jun2025\.csv is a raw CSV/);
    assert.match(m.warnings[0], /npm run add-crawl/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("buildManifest – a raw CSV alone does not create a state", () => {
  const root = makeFixture({ CA: ["Crawl_Data_CA - May2025.csv"] });
  try {
    assert.deepEqual(buildManifest(root).states, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("parseCrawlFilename – parses CSV and parquet names, rejects others", () => {
  assert.deepEqual(parseCrawlFilename("Crawl_Data_CA - May2026.csv"), {
    state: "CA",
    period: "May2026",
  });
  assert.deepEqual(parseCrawlFilename("Crawl_Data_NJ_NY - AugSep2026.parquet", ".parquet"), {
    state: "NJ_NY",
    period: "AugSep2026",
  });
  assert.equal(parseCrawlFilename("Crawl_Data_CA - May2026.parquet"), null);
  assert.equal(parseCrawlFilename("crawl_CA_May2026.csv"), null);
});

test("writeManifest – writes datasets.json and is idempotent", () => {
  const root = makeFixture({ CA: ["Crawl_Data_CA - May2025.parquet"] });
  const out = join(root, "out", "datasets.json");
  const quiet = { warn() {} };
  try {
    const first = writeManifest({ publicDir: root, outFile: out, logger: quiet });
    assert.deepEqual(first.states, ["CA"]);
    const written = JSON.parse(readFileSync(out, "utf8"));
    assert.equal(written.periodsByState.CA[0].file, "Crawl_Data_CA - May2025.parquet");
    assert.equal("warnings" in written, false);
    const before = readFileSync(out, "utf8");
    writeManifest({ publicDir: root, outFile: out, logger: quiet });
    assert.equal(readFileSync(out, "utf8"), before);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});