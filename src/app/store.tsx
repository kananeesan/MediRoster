import { createPortal } from "react-dom";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Data, RosterRepository } from "../domain/model";
type Store = {
  data: Data;
  change: (op: (d: Data) => Data, message?: string) => Promise<boolean>;
};
const Context = createContext<Store | null>(null);
export function Provider({
  children,
  repository,
}: {
  children: ReactNode;
  repository: RosterRepository;
}) {
  const [data, setData] = useState<Data | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const latest = useRef<Data | null>(null),
    queue = useRef(Promise.resolve());
  useEffect(() => {
    let alive = true;
    repository
      .load()
      .then((d) => {
        if (alive) {
          latest.current = d;
          setData(d);
        }
      })
      .catch((e) => {
        if (alive) setError(String(e.message || e));
      });
    return () => {
      alive = false;
    };
  }, [repository]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4200);
    return () => clearTimeout(t);
  }, [notice]);
  const change = useCallback(
    (op: (d: Data) => Data, message = "Changes saved") => {
      const run = queue.current.then(async () => {
        try {
          const before = latest.current!;
          const after = op(before);
          await repository.save(before, after);
          latest.current = after;
          setData(after);
          setError("");
          setNotice(message);
          return true;
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e));
          return false;
        }
      });
      queue.current = run.then(() => {});
      return run;
    },
    [repository],
  );
  return (
    <>
      {data ? (
        <Context.Provider value={{ data, change }}>{children}</Context.Provider>
      ) : (
        <main className="loading">
          <h1>MediRoster</h1>
          <p>
            {error
              ? "Unable to open your saved workspace."
              : "Opening your workspace…"}
          </p>
          {error && <button onClick={() => location.reload()}>Retry</button>}
        </main>
      )}
      {error
        ? createPortal(
            <div role="alert" className="toast error">
              {error}
              <button aria-label="Dismiss error" onClick={() => setError("")}>
                ×
              </button>
            </div>,
            document.querySelector("dialog[open]") ?? document.body,
          )
        : notice && (
            <div role="status" className="toast">
              {notice}
            </div>
          )}
    </>
  );
}
export function useRoster() {
  const s = useContext(Context);
  if (!s) throw Error("Workspace is unavailable");
  return s;
}
