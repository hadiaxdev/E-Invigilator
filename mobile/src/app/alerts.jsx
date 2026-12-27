// The tab "Alerts": the alerts of all own exams.
import AlertList from "../components/AlertList";
import { api } from "../lib/api";

export default function Alerts() {
  return <AlertList load={api.allAlerts} withExam />;
}
