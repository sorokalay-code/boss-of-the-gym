import { useRef, useState } from "react";

export function useAction(message: (error: unknown) => string) {
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<unknown>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(message(failure));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return { busy, error, run };
}
