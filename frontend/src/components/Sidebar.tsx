// src/components/Sidebar.tsx
import React from "react";
import { NavLink } from "react-router-dom";

type SidebarProps = {
  onLogout: () => void;
  user?: string | null;
};

const baseLinkClass =
  "block px-3 py-2 rounded-md text-sm font-medium transition-colors";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  [
    baseLinkClass,
    isActive
      ? "bg-blue-50 text-blue-700 border-l-4 border-blue-500 -ml-1 pl-4"
      : "text-slate-800 hover:bg-slate-100",
  ].join(" ");

export default function Sidebar({ onLogout, user }: SidebarProps) {
  return (
    <aside className="w-64 bg-white border-r h-screen flex flex-col">
      {/* Header user */}
      <div className="p-4 border-b flex items-center gap-3">
        <div className="w-10 h-10 bg-blue-600 rounded flex items-center justify-center text-white font-bold">
          PT
        </div>
        <div>
          <div className="font-semibold">PharmaTrace AI</div>
          <div className="text-xs text-slate-500">{user ?? "Guest"}</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="p-4 space-y-1 flex-1">
        <NavLink to="/" end className={navLinkClass}>
          Dashboard
        </NavLink>
        <NavLink to="/upload" className={navLinkClass}>
          Data Ingestion
        </NavLink>
        <NavLink to="/graph" className={navLinkClass}>
          Graph Explorer
        </NavLink>
        <NavLink to="/alerts" className={navLinkClass}>
          Alerts
        </NavLink>
      </nav>

      {/* Logout */}
      <div className="p-4 border-t">
        <button
          onClick={onLogout}
          className="text-red-600 text-sm font-medium hover:underline"
        >
          Logout
        </button>
      </div>
    </aside>
  );
}
