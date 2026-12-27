// Small pieces that several screens use.
import Icon from "./Icon.jsx";
import { ALERT_STATUS, ALERT_TYPES, EXAM_STATUS, examLabel } from "../lib/format.js";

export function PageHead({ title, lead, children }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
      </div>
      {children}
    </header>
  );
}

export function ErrorText({ children }) {
  return children ? <p className="message error" role="alert">{children}</p> : null;
}

export function AlertType({ type }) {
  return (
    <span className={`badge type-${type}`}>
      <Icon name={type} />
      {ALERT_TYPES[type] ?? type}
    </span>
  );
}

export function AlertStatus({ status }) {
  return <span className={`badge ${status}`}>{ALERT_STATUS[status] ?? status}</span>;
}

export function ExamStatus({ status }) {
  return <span className={`badge ${status}`}>{EXAM_STATUS[status] ?? status}</span>;
}

export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

// options: [["value", "Text"], ...]. The first choice "All" sends an empty value.
export function FilterSelect({ label, value, onChange, options }) {
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All</option>
        {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
    </Field>
  );
}

export const examOptions = (exams) => (exams ?? []).map((e) => [e.id, examLabel(e)]);
export const studentOptions = (students) => (students ?? []).map((s) => [s.id, `${s.rollNo} ${s.name}`]);
