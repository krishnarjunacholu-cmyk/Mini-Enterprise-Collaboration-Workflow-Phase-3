import { Link, NavLink, useNavigate } from "react-router-dom";

import { canCreateTasks, canViewAuditLogs, clearSession } from "../utils/auth";
import NotificationBell from "./NotificationBell";

export default function Navbar({ user }) {
  const navigate = useNavigate();

  function logout() {
    clearSession();
    navigate("/login");
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur lg:hidden">
      <div className="flex items-center justify-between px-4 py-3">
        <Link to="/dashboard" className="min-w-0">
          <p className="truncate text-base font-bold text-slate-950">Enterprise Collaboration</p>
          {user && (
            <p className="truncate text-xs text-slate-500">
              {user.name} | <span className="capitalize">{user.role}</span>
            </p>
          )}
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <NotificationBell />
          <button className="btn-secondary px-3 py-1.5" type="button" onClick={logout}>
            Logout
          </button>
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-3 py-2">
        <NavLink
          className={({ isActive }) => `mobile-nav-link ${isActive ? "mobile-nav-link-active" : ""}`}
          to="/dashboard"
        >
          Dashboard
        </NavLink>
        <NavLink
          className={({ isActive }) => `mobile-nav-link ${isActive ? "mobile-nav-link-active" : ""}`}
          to="/kanban"
        >
          Kanban
        </NavLink>
        <NavLink
          className={({ isActive }) => `mobile-nav-link ${isActive ? "mobile-nav-link-active" : ""}`}
          to="/tasks"
        >
          {user?.role === "employee" ? "My Tasks" : "Tasks"}
        </NavLink>
        {canCreateTasks(user) && (
          <NavLink
            className={({ isActive }) => `mobile-nav-link ${isActive ? "mobile-nav-link-active" : ""}`}
            to="/tasks/create"
          >
            Create Task
          </NavLink>
        )}
        <NavLink
          className={({ isActive }) => `mobile-nav-link ${isActive ? "mobile-nav-link-active" : ""}`}
          to="/approvals"
        >
          Approvals
        </NavLink>
        <NavLink
          className={({ isActive }) => `mobile-nav-link ${isActive ? "mobile-nav-link-active" : ""}`}
          to="/approvals/create"
        >
          Create Approval
        </NavLink>
        {canViewAuditLogs(user) && (
          <NavLink
            className={({ isActive }) => `mobile-nav-link ${isActive ? "mobile-nav-link-active" : ""}`}
            to="/audit-logs"
          >
            Audit Logs
          </NavLink>
        )}
      </nav>
    </header>
  );
}
