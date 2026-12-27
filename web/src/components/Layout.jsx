// The frame around every screen: menu, waiting counter, pop-ups.
import { Link, NavLink, Outlet } from "react-router-dom";
import { usingSampleData } from "../api/index.js";
import { useAuth } from "../lib/auth.jsx";
import { useNotifications } from "../lib/notifications.jsx";
import { alertDetail, initials, seatLabel } from "../lib/format.js";
import Icon from "./Icon.jsx";
import SampleTools from "./SampleTools.jsx";

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const { waiting, popups, closePopup, offline } = useNotifications();

  return (
    <div className="layout">
      <aside className="sidebar">
        <Link to="/" className="brand"><Icon name="eye" />E-Invigilator</Link>
        <nav aria-label="Main menu">
          <NavLink to="/" end><Icon name="overview" />Overview</NavLink>
          <NavLink to="/alerts">
            <Icon name="alerts" />Alerts
            {waiting.length > 0 && (
              <span className="count" aria-label={`${waiting.length} to review`}>{waiting.length}</span>
            )}
          </NavLink>
          <NavLink to="/exams"><Icon name="exams" />Exams</NavLink>
          <NavLink to="/entries"><Icon name="entries" />Entry records</NavLink>
          <NavLink to="/students"><Icon name="students" />Students</NavLink>
          <NavLink to="/charts"><Icon name="charts" />Charts</NavLink>
          {isAdmin && <NavLink to="/invigilators"><Icon name="invigilators" />Invigilators</NavLink>}
        </nav>
        <div className="account">
          <i className="avatar" aria-hidden="true">{initials(user.name)}</i>
          <div>
            <strong>{user.name}</strong>
            <span>{isAdmin ? "Admin" : "Invigilator"}</span>
          </div>
          <button type="button" onClick={logout}><Icon name="logout" />Log out</button>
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
            <Icon name="phone_detected" />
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
