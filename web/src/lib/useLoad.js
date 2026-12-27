import { useCallback, useEffect, useState } from "react";

// Loads data for a screen: const { data, error, reload } = useLoad(() => api.listExams(), []);
// Runs again when something in "deps" changes. The old data stays visible while loading.
export function useLoad(load, deps) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    let current = true; // becomes false when a newer request has started
    load()
      .then((result) => {
        if (!current) return;
        setData(result);
        setError("");
      })
      .catch((e) => current && setError(e.message));
    return () => {
      current = false;
    };
  }, [...deps, turn]);

  const reload = useCallback(() => setTurn((t) => t + 1), []);
  return { data, error, reload };
}
