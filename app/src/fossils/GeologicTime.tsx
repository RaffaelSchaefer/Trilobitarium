import type { CSSProperties } from "react";
import { locale, t } from "../i18n.ts";
import { geologicTime } from "./timeChart.ts";
import "./geologicTime.css";

function names({ de, en }: { de: string; en: string }) {
  return (
    <>
      <strong>{t(de, en)}</strong>
      {de !== en && <span lang={t("en", "de")}>{t(en, de)}</span>}
    </>
  );
}

export function GeologicTime({
  older,
  younger,
}: {
  older: number;
  younger: number;
}) {
  const chart = geologicTime(older, younger);
  if (!chart) return null;
  const { rows, shared, levels, bands } = chart;
  const scrollable = rows.length > 8;
  const ranks = [
    t("Äon", "Eon"),
    t("Ära", "Era"),
    t("Periode", "Period"),
    t("Epoche", "Epoch"),
    t("Stufe", "Stage"),
  ].slice(0, levels);
  const ma = new Intl.NumberFormat(locale(), {
    maximumFractionDigits: 4,
    useGrouping: false,
  });

  function range(start: number, end: number) {
    return start === end
      ? ma.format(start)
      : `${ma.format(start)}–${ma.format(end)}`;
  }
  const first = bands[0];
  const last = bands[bands.length - 1];
  const period = shared[2];

  return (
    <div className="geologicTime">
      <div className="geoRange">
        <span>
          <strong>{range(older, younger)}</strong>{" "}
          {t("Mio. Jahre vor heute", "million years ago")}
        </span>
        {period && <span>{t(period.de, period.en)}</span>}
      </div>
      <div className="geoTrack" aria-hidden="true">
        {bands.map((interval) => (
          <span
            key={interval.id}
            style={{
              width: `${interval.width}%`,
              backgroundColor: interval.color,
            }}
            title={`${t(interval.de, interval.en)} · ${range(interval.older, interval.younger)} Ma`}
          />
        ))}
      </div>
      <div className="geoLimits">
        <span>{t(first.de, first.en)}</span>
        {first !== last && <span>{t(last.de, last.en)}</span>}
      </div>
      <details>
        <summary>{t("Zeitskala im Detail", "Detailed time scale")}</summary>
        <div className="geoContext">
          {shared.map((cell, index) => (
            <div
              className="geoBand"
              key={cell.id}
              style={{ "--interval": cell.color } as CSSProperties}
            >
              <small>{ranks[index]}</small>
              {names(cell)}
            </div>
          ))}
        </div>
        <div
          className={scrollable ? "geoFrame geoLong" : "geoFrame"}
          role={scrollable ? "region" : undefined}
          aria-label={scrollable ? t("Zeitskala", "Time scale") : undefined}
          tabIndex={scrollable ? 0 : undefined}
        >
          <table
            aria-label={t(
              "Geologische Zeitskala, jüngste Intervalle oben",
              "Geologic time scale, youngest intervals first",
            )}
          >
            <thead>
              <tr>
                {ranks.map((rank, index) => (
                  <th
                    scope="col"
                    key={rank}
                    className={index < shared.length ? "geoShared" : undefined}
                  >
                    {rank}
                  </th>
                ))}
                <th
                  scope="col"
                  className="geoAge"
                  title={t("Millionen Jahre vor heute", "Million years ago")}
                >
                  Ma
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.younger}>
                  {row.cells.map((cell) => (
                    <td
                      key={cell.id}
                      rowSpan={cell.rowSpan}
                      colSpan={cell.colSpan}
                      className={
                        shared.includes(cell) ? "geoBand geoShared" : "geoBand"
                      }
                      style={{ "--interval": cell.color } as CSSProperties}
                    >
                      <div>{names(cell)}</div>
                    </td>
                  ))}
                  <td
                    className="geoAge"
                    aria-label={
                      row.younger !== row.older
                        ? `${ma.format(row.younger)} ${t("bis", "to")} ${ma.format(row.older)} Ma`
                        : undefined
                    }
                  >
                    {ma.format(row.younger)}
                    {row.younger !== row.older && (
                      <span>{ma.format(row.older)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
