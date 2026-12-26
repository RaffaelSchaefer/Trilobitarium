import { group, hierarchy, partition, scaleLinear } from "d3";
import { geologicScale } from "./geologicScale.ts";

type Interval = (typeof geologicScale)[number];

export function geologicTime(older: number, younger: number) {
  if (
    !Number.isFinite(older) ||
    !Number.isFinite(younger) ||
    older < younger ||
    younger < 0 ||
    older > 4567
  )
    return null;

  // A point on a boundary belongs to the interval beginning at that age.
  const relevant = geologicScale.filter((d) =>
    older === younger
      ? (older > d.younger || d.younger === 0) && older <= d.older
      : d.younger < older && d.older > younger,
  );
  const children = group(relevant, (d) => d.parent);
  const root = hierarchy<Interval | null>(null, (d) => children.get(d?.id ?? 0))
    .sort((a, b) => a.data!.younger - b.data!.younger)
    .count();

  // Partition into readable, equally sized stage rows. One parent cell
  // spans all its visible children. Numerical ages keep the actual bounds.
  const chart = partition<Interval | null>()
    .size([root.value!, root.height + 1])
    .round(true)(root);
  const rows = chart.leaves().map((leaf) => ({
    younger: Math.max(younger, leaf.data!.younger),
    older: Math.min(older, leaf.data!.older),
    cells: leaf
      .ancestors()
      .reverse()
      .filter((node) => node.data && node.x0 === leaf.x0)
      .map((node) => ({
        ...node.data!,
        rowSpan: node.x1 - node.x0,
        colSpan: node.children ? 1 : root.height - node.depth + 1,
      })),
  }));
  // On narrow screens the common eon, era and period sit above the chart.
  const shared = rows[0].cells.filter(
    (cell, i) => i < 3 && i < root.height - 1 && cell.rowSpan === rows.length,
  );
  // The overview reads left to right in time, unlike the stratigraphic table.
  // Show short ranges by stage, longer ones by epoch or period.
  const depth = rows.length <= 3 ? root.height : shared.length + 1;
  const intervals = new Set(
    chart
      .leaves()
      .reverse()
      .map((leaf) => leaf.ancestors().reverse()[depth] ?? leaf),
  );
  const position = scaleLinear([older, younger], [0, 100]);
  const bands = Array.from(intervals, (node) => {
    const interval = node.data!;
    const start = Math.min(older, interval.older);
    const end = Math.max(younger, interval.younger);
    return {
      ...interval,
      older: start,
      younger: end,
      width: older === younger ? 100 : position(end) - position(start),
    };
  });
  return { rows, shared, levels: root.height, bands };
}
