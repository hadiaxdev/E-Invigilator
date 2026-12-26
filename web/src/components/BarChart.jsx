// A simple bar chart made of HTML boxes, no chart library.
// rows: [{ label: "Midterm", phone: 2, seat: 4 }, ...]
import { useState } from "react";

const SERIES = [
  { key: "phone", name: "Phone in view", dot: "phone_detected" },
  { key: "seat", name: "Seat left", dot: "seat_left" },
];

export default function BarChart({ title, labelTitle, rows, upright = false, legend = true }) {
  const [asTable, setAsTable] = useState(false);
  const total = (row) => row.phone + row.seat;
  const max = Math.max(1, ...rows.map(total));

  return (
    <section className="panel chart">
      <div className="chart-head">
        <h2>{title}</h2>
        <button type="button" className="link" onClick={() => setAsTable(!asTable)}>
          {asTable ? "Show chart" : "Show table"}
        </button>
      </div>

      {rows.length === 0 ? <p className="empty">No alerts for this choice.</p> : asTable ? (
        <table>
          <thead><tr><th>{labelTitle}</th><th className="num">Phone in view</th><th className="num">Seat left</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}><td>{row.label}</td><td className="num">{row.phone}</td><td className="num">{row.seat}</td></tr>
            ))}
          </tbody>
        </table>
      ) : (
        <>
          {legend && (
            <p className="legend">
              {SERIES.map((s) => (
                <span key={s.key}><i className={`dot ${s.dot}`} aria-hidden="true" />{s.name}</span>
              ))}
            </p>
          )}
          <div className={upright ? "bars upright" : "bars"}>
            {rows.map((row) => (
              <div
                className="bar-row" key={row.label} tabIndex={0} role="img"
                aria-label={`${row.label}: ${row.phone} phone in view, ${row.seat} seat left`}
              >
                <span className="bar-label">{row.label}</span>
                <div className="track">
                  {/* The length of each part is its share of the biggest bar. */}
                  {SERIES.filter((s) => row[s.key] > 0).map((s) => (
                    <i key={s.key} className={`bar ${s.dot}`} style={{ "--size": row[s.key] / max }} />
                  ))}
                  <b>{total(row)}</b>
                </div>
                <div className="tip" aria-hidden="true">
                  <span>{row.label}</span>
                  {SERIES.map((s) => (
                    <span key={s.key}><i className={`dot ${s.dot}`} /><b>{row[s.key]}</b> {s.name}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {upright && <p className="axis-title">{labelTitle}</p>}
        </>
      )}
    </section>
  );
}
