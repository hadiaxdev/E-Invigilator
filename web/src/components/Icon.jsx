// Small line icons, drawn here so that no icon library is needed.
const PATHS = {
  eye: "M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  overview: "M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z",
  alerts: "M6 10a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10zM10 20h4",
  exams: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  entries: "M6 21V4h9v17M3 21h18M15 7h3v14M12 12v1.5",
  students: "M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM3 20c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M16 5.5a3.3 3.3 0 0 1 0 6M18 15c2 .7 3 2.4 3 5",
  charts: "M4 20h16M7 16v-5M12 16V5M17 16V9",
  invigilators: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4",
  flag: "M6 21V4h11l-2 4 2 4H6",
  camera: "M3 7h12v10H3zM15 11l6-3v8l-6-3",
  refused: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM6.5 6.5l11 11",
  phone_detected: "M8 3h8v18H8zM11 18h2",
  seat_left: "M7 3v18M7 13h10v8",
  logout: "M10 4H5v16h5M14 8l4 4-4 4M18 12H9",
  plus: "M12 5v14M5 12h14",
};

export default function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
