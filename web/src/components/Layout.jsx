// The frame around every screen: menu, waiting counter, pop-ups.
import { Link, NavLink, Outlet } from "react-router-dom";
import { usingSampleData } from "../api/index.js";
import { useAuth } from "../lib/auth.jsx";
import { useNotifications } from "../lib/notifications.jsx";
import { alertDetail, seatLabel } from "../lib/format.js";
import SampleTools from "./SampleTools.jsx";

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const { waiting, popups, closePopup, offline } = useNotifications();

  return (
    <div className="layout">
      <aside className="sidebar">
        <Link to="/" className="brand">E-Invigilator</Link>
        <nav aria-label="Main menu">
          <NavLink to="/" end>Overview</NavLink>
          <NavLink to="/alerts">
            Alerts
            {waiting.length > 0 && (
              <span className="count" aria-label={`${waiting.length} to review`}>{waiting.length}</span>
            )}
          </NavLink>
          <NavLink to="/exams">Exams</NavLink>
          <NavLink to="/entries">Entry records</NavLink>
          <NavLink to="/students">Students</NavLink>
          <NavLink to="/charts">Charts</NavLink>
          {isAdmin && <NavLink to="/invigilators">Invigilators</NavLink>}
        </nav>
        <div className="account">
          <strong>{user.name}</strong>
          <span>{isAdmin ? "Admin" : "Invigilator"}</span>
          <button type="button" onClick={logout}>Log out</button>
        </div>
      </aside>

      <main>
        {usingSampleData && <SampleTools />}
        {offline && (
          <p className="message error" role="status">
            New alerts cannot be loaded right now. Trying again every few seconds.
          </p>
        )}
        <Outlet />
      </main>

      <div className="popups" role="alert">
        {popups.map((alert) => (
          <div className="popup" key={alert.alertId}>
            <div>
              <strong>Phone in view, {seatLabel(alert.seat)}</strong>
              <span>{alert.examName}. {alertDetail(alert)}.</span>
              <Link to={`/alerts?alert=${alert.alertId}`} onClick={() => closePopup(alert.alertId)}>
                Review this alert
              </Link>
            </div>
            <button type="button" className="close" aria-label="Close" onClick={() => closePopup(alert.alertId)}>×</button>
          </div>
        ))}
      </div>
    </div>
  );
}
