import { readGzip } from "./readGzip";
import { createMatcher, type Match, type Reference } from "./locationMatch";
import type { Place } from "./api";

export type Scan = {
  files: string[];
  places: Pick<Place, "name" | "country">[];
};
export type Progress =
  | { done: number }
  | { matches: (Match | undefined)[] }
  | { error: "directory" };

async function scan({ files, places }: Scan) {
  const refs = (await Promise.all(files.map(readGzip<Reference[]>))).flat();
  const match = createMatcher(refs);
  const matches = places.map((place, i) => {
    if (i % 250 === 0) self.postMessage({ done: i });
    return match(place);
  });
  self.postMessage({ matches });
}

self.onmessage = ({ data }: MessageEvent<Scan>) => {
  scan(data).catch(() => self.postMessage({ error: "directory" }));
};
