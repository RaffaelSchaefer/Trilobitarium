import { useEffect, useState } from "react";
import type { Place } from "./api";
import { t } from "./i18n.ts";
import type { Result } from "./locationSelection";
import type { Progress, Scan } from "./locationWorker";
import wiki from "./gazetteer/wikidata.json.gz?url";
import osm from "./gazetteer/osm.json.gz?url";
import geo from "./gazetteer/geonames.json.gz?url";

// Der Index lebt nur für einen Durchlauf. Beim Verlassen der Vorschau wird
// ein noch laufender Abgleich mitsamt den entpackten Ortsdaten freigegeben.
export function useLocationScan(places: Place[], enabled = true) {
  const [attempt, setAttempt] = useState(0);
  const [progress, setProgress] = useState<{
    rows?: Result[];
    completed?: Place[];
    done?: number;
    error?: "start" | "directory";
  }>({});
  useEffect(() => {
    if (!enabled || !places.length || progress.completed === places) return;
    let worker: Worker;
    function fail(error: "start" | "directory") {
      worker?.terminate();
      setProgress({ error });
    }
    try {
      worker = new Worker(new URL("./locationWorker.ts", import.meta.url), {
        type: "module",
      });
      worker.onerror = () => fail("start");
      worker.onmessage = ({ data }: MessageEvent<Progress>) => {
        if ("error" in data) return fail(data.error);
        if ("done" in data) return setProgress(data);
        worker.terminate();
        setProgress({
          completed: places,
          rows: places.map((place, i) => ({ place, match: data.matches[i] })),
        });
      };
      const scan: Scan = {
        files: [wiki, osm, geo].map(
          (file) => new URL(file, document.baseURI).href,
        ),
        places: places.map(({ name, country }) => ({ name, country })),
      };
      worker.postMessage(scan);
      return () => worker.terminate();
    } catch {
      fail("start");
    }
  }, [places, enabled, attempt, progress.completed]);
  return {
    rows: enabled && progress.completed === places ? progress.rows : undefined,
    done: progress.done,
    error:
      progress.error === "directory"
        ? t(
            "Das lokale Ortsverzeichnis konnte nicht gelesen werden.",
            "Could not read the offline gazetteer.",
          )
        : progress.error === "start"
          ? t(
              "Die Fundorterkennung konnte nicht gestartet werden.",
              "Could not start locality matching.",
            )
          : undefined,
    retry: () => {
      setProgress({});
      setAttempt((n) => n + 1);
    },
  };
}
