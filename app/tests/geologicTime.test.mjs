import assert from "node:assert/strict";
import test from "node:test";
import { geologicScale } from "../src/fossils/geologicScale.ts";
import { geologicTime } from "../src/fossils/timeChart.ts";

test("the PBDB scale partitions each parent into contiguous, ordered intervals", () => {
  const scale = new Map(geologicScale.map((d) => [d.id, d]));
  assert.equal(scale.size, geologicScale.length);
  for (const interval of geologicScale) {
    assert.ok(interval.en && interval.de && interval.older > interval.younger);
    assert.ok(interval.parent === 0 || scale.has(interval.parent));
    assert.match(interval.color, /^#[0-9A-F]{6}$/u);
    const children = geologicScale.filter((d) => d.parent === interval.id);
    if (!children.length) continue;
    let boundary = interval.younger;
    for (const part of children) {
      assert.equal(part.younger, boundary, part.en);
      boundary = part.older;
    }
    assert.equal(boundary, interval.older, interval.en);
  }
});

test("Devonian stages run from younger to older and share parent bands", () => {
  const chart = geologicTime(393.47, 372.15);
  assert.deepEqual(
    chart.shared.map((d) => d.de),
    ["Phanerozoikum", "Paläozoikum", "Devon"],
  );
  assert.deepEqual(
    chart.rows.map(({ cells, younger, older }) => [
      cells.at(-1).en,
      younger,
      older,
    ]),
    [
      ["Frasnian", 372.15, 382.31],
      ["Givetian", 382.31, 387.95],
      ["Eifelian", 387.95, 393.47],
    ],
  );
  assert.deepEqual(
    chart.rows[1].cells.map((d) => [d.de, d.rowSpan]),
    [
      ["Mitteldevon", 2],
      ["Givetium", 1],
    ],
  );
  assert.equal(chart.rows[2].cells.length, 1);
});

test("occurrences cut through stages without extending the fossil range", () => {
  const chart = geologicTime(419.62, 379);
  assert.equal(chart.rows[0].younger, 379);
  assert.equal(chart.rows[0].cells.at(-1).en, "Frasnian");
  assert.equal(chart.rows.at(-1).older, 419.62);
  assert.equal(chart.rows.at(-1).cells.at(-1).en, "Lochkovian");
  assert.equal(chart.rows.length, 6);
});

test("an epoch without stages spans the free column at the Devonian boundary", () => {
  const chart = geologicTime(421, 417);
  assert.deepEqual(
    chart.shared.map((d) => d.en),
    ["Phanerozoic", "Paleozoic"],
  );
  assert.equal(chart.rows[0].older, chart.rows[1].younger);
  const last = chart.rows[1].cells.at(-1);
  assert.equal(last.en, "Pridoli");
  assert.equal(last.colSpan, 2);
});

test("single ages have a single assignment and invalid ranges have none", () => {
  assert.equal(geologicTime(0, 0).rows.length, 1);
  const boundary = geologicTime(387.95, 387.95);
  assert.equal(boundary.rows.length, 1);
  assert.equal(boundary.rows[0].cells.at(-1).en, "Givetian");
  for (const [older, younger] of [
    [0, 1],
    [1, -1],
    [5000, 0],
    [NaN, 0],
    [1, Infinity],
  ]) {
    assert.equal(geologicTime(older, younger), null);
  }
});

test("the overview measures actual duration left to right and clips the outer stages", () => {
  const { bands } = geologicTime(509.7, 505.3);
  assert.deepEqual(
    bands.map(({ en, older, younger }) => [en, older, younger]),
    [
      ["Stage 4", 509.7, 506.5],
      ["Wuliuan", 506.5, 505.3],
    ],
  );
  assert.ok(Math.abs(bands[0].width - (3.2 / 4.4) * 100) < 1e-8);
  assert.equal(geologicTime(387.95, 387.95).bands[0].width, 100);
});

test("long ranges group stages by epoch or period without gaps", () => {
  const { bands } = geologicTime(419.62, 379);
  assert.deepEqual(
    bands.map((d) => d.de),
    ["Unterdevon", "Mitteldevon", "Oberdevon"],
  );
  assert.equal(bands.at(-1).younger, 379);
  const paleozoic = geologicTime(538.8, 251.902).bands;
  assert.deepEqual(
    paleozoic.map((d) => d.de),
    ["Kambrium", "Ordovizium", "Silur", "Devon", "Karbon", "Perm"],
  );
  assert.ok(
    Math.abs(paleozoic.reduce((sum, d) => sum + d.width, 0) - 100) < 1e-8,
  );
});
