import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { elevation, relief } from "../src/terrain/relief.ts";

const grid = gunzipSync(
  readFileSync(new URL("../src/terrain/elevation.bin.gz", import.meta.url)),
);

test("the offline grid uses ETOPO surface, north-up pixel centers in 3 arc minutes", () => {
  assert.equal(grid.length, 7200 * 3600);
  // From the 60″ source, the cell near Tinejdad averages 993.7 m before quantization.
  assert.ok(Math.abs(elevation(grid, -5.025, 31.525) - 993.7) < 15);
  assert.ok(elevation(grid, 10.975, 47.425) > 1700);
  assert.ok(elevation(grid, 86.925, 27.975) > 7000);
  assert.ok(elevation(grid, -66, -19) > 2000);
  assert.ok(elevation(grid, 0, -90) > 2000);
});

test("terrain interpolation wraps at the date line and clamps the polar edges", () => {
  const example = new Uint8Array(grid.length);
  example[0] = 53;
  example[7199] = 106;
  assert.ok(Math.abs(elevation(example, -179.975, 89.975) - 400) < 1e-6);
  assert.equal(elevation(example, 180, 90), 1000);
  assert.equal(elevation(example, -180, 90), 1000);
  assert.equal(elevation(example, -180, -90), 0);
});

test("different localities get different contours, flat ground and invalid inputs stay blank", () => {
  const morocco = relief(grid, -5.03293, 31.50764);
  const newYork = relief(grid, -78.831, 42.716);
  for (const path of [morocco, newYork]) {
    assert.match(path, /^M/);
    assert.doesNotMatch(path, /NaN|Infinity/);
  }
  assert.notEqual(newYork, morocco);
  assert.equal(relief(grid, 0, 0), "");
  assert.equal(relief(grid, NaN, 33), "");
  assert.equal(relief(grid, -5, 120), "");
  assert.equal(relief(grid.subarray(0, 100), 0, 0), "");
});
