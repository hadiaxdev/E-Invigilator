import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import { useAuth } from "./lib/auth.jsx";
import { NotificationProvider } from "./lib/notifications.jsx";
import Login from "./pages/Login.jsx";
import Overview from "./pages/Overview.jsx";
import Alerts from "./pages/Alerts.jsx";
import Exams from "./pages/Exams.jsx";
import ExamForm from "./pages/ExamForm.jsx";
import Entries from "./pages/Entries.jsx";
import Students from "./pages/Students.jsx";
import Charts from "./pages/Charts.jsx";
import Invigilators from "./pages/Invigilators.jsx";

export default function App() {
  const { user, isAdmin, checking } = useAuth();
  if (checking) return <p className="empty">Loading…</p>;
  if (!user) return <Login />;

  return (
    <NotificationProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Overview />} />
          <Route path="alerts" element={<Alerts />} />
          <Route path="exams" element={<Exams />} />
          <Route path="entries" element={<Entries />} />
          <Route path="students" element={<Students />} />
          <Route path="charts" element={<Charts />} />
          {isAdmin && <Route path="exams/new" element={<ExamForm />} />}
          {isAdmin && <Route path="exams/:examId/edit" element={<ExamForm />} />}
          {isAdmin && <Route path="invigilators" element={<Invigilators />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </NotificationProvider>
  );
}
