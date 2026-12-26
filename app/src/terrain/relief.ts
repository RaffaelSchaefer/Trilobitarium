import {
  blur2,
  contours,
  extent,
  geoAzimuthalEquidistant,
  geoPath,
  ticks,
} from "d3";

// NOAA ETOPO, averaged to 3 arc minutes by scripts/pack-terrain.py.
// The first byte is centered at 179.975° W, 89.975° N.
const cells = 20;
const width = 360 * cells;
const height = 180 * cells;

export function elevation(grid: Uint8Array, lon: number, lat: number) {
  const x = (180 + lon) * cells - 0.5;
  const y = Math.max(0, Math.min(height - 1, (90 - lat) * cells - 0.5));
  const i = Math.floor(x);
  const j = Math.floor(y);
  const left = (i + width) % width;
  const right = (left + 1) % width;
  function horizontal(row: number) {
    const a = (grid[row * width + left] / 2.65) ** 2;
    const b = (grid[row * width + right] / 2.65) ** 2;
    return a + (b - a) * (x - i);
  }
  const top = horizontal(j);
  return top + (horizontal(Math.min(j + 1, height - 1)) - top) * (y - j);
}

const size = 40;
// Clip the outer frame that D3 uses to close polygons at the edge.
export const viewBox = `1 1 ${size - 2} ${size - 2}`;

export function relief(grid: Uint8Array, lon: number, lat: number) {
  if (
    grid.length !== width * height ||
    !(Math.abs(lon) <= 180 && Math.abs(lat) <= 90)
  )
    return "";
  // North up, one sample per ~5.6 km in both directions, including at high latitudes.
  const projection = geoAzimuthalEquidistant()
    .rotate([-lon, -lat])
    .scale((cells * 180) / Math.PI)
    .translate([size / 2, size / 2]);
  const data = Array.from({ length: size * size }, (_, i) => {
    const point = projection.invert!([
      (i % size) + 0.5,
      Math.floor(i / size) + 0.5,
    ])!;
    return elevation(grid, point[0], point[1]);
  });
  blur2({ data, width: size, height: size }, 1.4);
  const [low, high] = extent(data);
  if (low === undefined || high === undefined || high - low < 5) return "";
  const levels = ticks(low, high, 8).filter((h) => h > low && h < high);
  const shapes = contours().size([size, size]).thresholds(levels)(data);
  const path = geoPath();
  return shapes.map((feature) => path(feature)).join("");
}
