import { useEffect, useState } from "react";
import { NavLink, Routes, Route, Link, useLocation } from "react-router-dom";
import {
  Activity,
  CalendarRange,
  ChartNoAxesColumn,
  ClipboardClock,
  Clock3,
  Flag,
  HeartPulse,
  History as HistoryIcon,
  LayoutDashboard,
  Menu,
  PanelLeft,
  Stethoscope,
  X,
} from "lucide-react";
import { Dashboard } from "../features/dashboard/Dashboard";
import { Doctors } from "../features/people/Doctors";
import { Holidays, Shifts } from "../features/settings/Settings";
import { History, Planner } from "../features/rosters/Planner";
import { Reports } from "../features/reports/Reports";
const groups = [
  {
    label: "Workspace",
    items: [
      { path: "/", name: "Dashboard", icon: LayoutDashboard },
      { path: "/roster", name: "Duty roster", icon: CalendarRange },
      { path: "/history", name: "Roster history", icon: HistoryIcon },
      { path: "/reports", name: "Workload reports", icon: ChartNoAxesColumn },
    ],
  },
  {
    label: "Management",
    items: [
      { path: "/doctors", name: "Doctors", icon: Stethoscope },
      { path: "/availability", name: "Availability", icon: ClipboardClock },
      { path: "/shifts", name: "Shift templates", icon: Clock3 },
      { path: "/holidays", name: "Public holidays", icon: Flag },
    ],
  },
];
export default function App() {
  const [open, setOpen] = useState(false),
    { pathname } = useLocation(),
    name =
      groups.flatMap((g) => g.items).find((x) => x.path === pathname)?.name ??
      "Page";
  useEffect(() => {
    setOpen(false);
    document.title = name + " · MediRoster";
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);
  return (
    <div className="shell" data-section={pathname.split("/")[1] || "dashboard"}>
      <a className="skip" href="#content">
        Skip to content
      </a>
      {open && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={"sidebar " + (open ? "opened" : "")}>
        <Link to="/" className="brand">
          <span>
            <Activity size={25} strokeWidth={2.5} />
          </span>
          MediRoster
        </Link>
        <button
          className="mobile-close"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        >
          <X />
        </button>
        <nav aria-label="Main navigation">
          {groups.map((g) => (
            <div className="nav-group" key={g.label}>
              <p>{g.label}</p>
              {g.items.map(({ path, name, icon: Icon }) => (
                <NavLink end key={path} to={path} data-nav={path}>
                  <Icon size={18} />
                  {name}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <span className="local-dot" />
          <div>
            <b>Local workspace</b>
            <small>Saved on this device</small>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <div className="topbar">
          <button
            className="mobile-toggle"
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <Menu size={21} />
          </button>
          <PanelLeft className="desktop-symbol" size={17} />
          <span className="crumb">Workspace</span>
          <span className="slash">/</span>
          <b>{name}</b>
          <div className="workspace-mark">
            <HeartPulse size={16} />
            Clinical operations
          </div>
        </div>
        <main id="content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/doctors" element={<Doctors key="directory" />} />
            <Route
              path="/availability"
              element={<Doctors key="availability" availability />}
            />
            <Route path="/shifts" element={<Shifts />} />
            <Route path="/holidays" element={<Holidays />} />
            <Route path="/roster" element={<Planner />} />
            <Route path="/history" element={<History />} />
            <Route path="/reports" element={<Reports />} />
            <Route
              path="*"
              element={
                <section className="panel padded">
                  <h1>Page unavailable</h1>
                  <Link to="/">Return to dashboard</Link>
                </section>
              }
            />
          </Routes>
        </main>
      </div>
    </div>
  );
}
