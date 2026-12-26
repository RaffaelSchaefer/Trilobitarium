import { use, useMemo } from "react";
import { unpack } from "../readGzip";
import { relief, viewBox } from "./relief";
import file from "./elevation.bin.gz?url";

// Loaded on the first mapped locality. No coordinates leave the device.
const elevations = unpack(file)
  .then((response) => response.arrayBuffer())
  .then((buffer) => new Uint8Array(buffer))
  .catch(() => null);

export default function Terrain({
  lat,
  lon,
  label,
}: {
  lat: number;
  lon: number;
  label: string;
}) {
  const grid = use(elevations);
  const lines = useMemo(() => grid && relief(grid, lon, lat), [grid, lon, lat]);
  if (!lines) return null;
  return (
    <svg
      className="siteTerrain"
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={label}
    >
      <path d={lines} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
