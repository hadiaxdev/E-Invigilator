// Ring chart for "alerts by type". The list beside it carries every number.
import { percent } from "../lib/format.js";

const RADIUS = 40;
const ROUND = 2 * Math.PI * RADIUS; // length of the whole ring

// parts: [{ type: "phone_detected", label: "Phone in view", value: 7 }, ...]
export default function Donut({ title, parts }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const shown = parts.filter((part) => part.value > 0);
  const gap = shown.length > 1 ? 2 : 0;
  let start = 0;

  return (
    <section className="panel chart">
      <div className="chart-head"><h2>{title}</h2></div>
      {total === 0 ? <p className="empty">No alerts for this choice.</p> : (
        <div className="donut">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            {shown.map((part) => {
              const length = (part.value / total) * ROUND;
              const ring = (
                <circle
                  key={part.type} className={part.type} cx="50" cy="50" r={RADIUS}
                  strokeDasharray={`${length - gap} ${ROUND}`} strokeDashoffset={-start}
                >
                  <title>{`${part.label}: ${part.value}`}</title>
                </circle>
              );
              start += length;
              return ring;
            })}
            <text x="50" y="50">{total}</text>
          </svg>
          <ul>
            {parts.map((part) => (
              <li key={part.type}>
                <i className={`dot ${part.type}`} aria-hidden="true" />
                <span>{part.label}</span><b>{part.value}</b><small>{percent(part.value / total)}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
