// Loads data for a screen, and loads it again every few seconds while the screen is open.
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

export function useLoad(load, seconds = 0) {
  const [state, setState] = useState({ data: null, error: null });
  const latest = useRef(load);
  latest.current = load;
  const turn = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++turn.current; // an older answer that comes late must not replace a newer one
    try {
      const data = await latest.current();
      if (mine === turn.current) setState({ data, error: null });
    } catch (error) {
      if (mine === turn.current) setState((old) => ({ ...old, error: error.message }));
    }
  }, []);

  useFocusEffect(useCallback(() => {
    let open = true;
    let timer;
    const run = async () => {
      await reload();
      if (open && seconds) timer = setTimeout(run, seconds * 1000);
    };
    run();
    return () => { open = false; clearTimeout(timer); };
  }, [reload, seconds]));

  return { ...state, reload };
}
