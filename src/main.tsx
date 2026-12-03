import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import App from "./app/App";
import { Provider } from "./app/store";
import { LocalRosterRepository } from "./data/repository";
import "./index.css";
const root = createRoot(document.getElementById("root")!);
try {
  const repository = new LocalRosterRepository(window.localStorage);
  const Router =
    window.location.protocol === "file:" ? HashRouter : BrowserRouter;
  root.render(
    <Router>
      <Provider repository={repository}>
        <App />
      </Provider>
    </Router>,
  );
} catch {
  root.render(
    <main>
      <h1>MediRoster</h1>
      <p>Allow browser storage for this site to open your roster.</p>
    </main>,
  );
}
