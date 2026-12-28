
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import NextImage from "next/image";

import {
  ShieldCheck,
  LayoutDashboard,
  FolderKanban,
  Video,
  Image,
  ChartNoAxesCombined,
  FileText,
  Settings,
  ShieldAlert,
  BrainCircuit,
} from "lucide-react";

const navItems = [
  { icon: LayoutDashboard, label: "Overview", href: "/" },
  { icon: FolderKanban, label: "Projects", href: "/projects" },
  { icon: Video, label: "Site Monitoring", href: "/site-monitoring" },
  { icon: Image, label: "Frame Gallery", href: "/frame-gallery" },
  { icon: ChartNoAxesCombined, label: "Analytics", href: "/analytics" },
  { icon: ShieldAlert, label: "Safety Intelligence", href: "/safety" },
  { icon: FileText, label: "Reports", href: "/reports" },
  { icon: ShieldCheck, label: "Verification", href: "/verification" },
  { icon: BrainCircuit, label: "Risk Intelligence", href: "/risk-intelligence" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 hidden h-screen w-64 border-r border-slate-800 bg-[#101827] p-6 lg:block">

      {/* BRAND */}
      <div className="mb-7 flex items-center gap-3">
        <NextImage
          src="/construct-nexus-iq-emblem.png"
          alt="Build Sure AI emblem"
          width={52}
          height={52}
          className="h-[52px] w-[52px] object-contain"
        />

        <div>
          <h1 className="font-bold tracking-wide text-white">
            CONSTRUCT
          </h1>

          <p className="text-xs tracking-[3px] text-blue-400">
            NEXUS IQ
          </p>
        </div>
      </div>

      {/* NAVIGATION */}
      <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">
        Workspace
      </p>

      <nav className="space-y-1">
        {navItems.map(({ icon: Icon, label, href }) => {
          const active =
            href === "/"
              ? pathname === "/"
              : pathname === href || pathname.startsWith(`${href}/`);

          return (
            <Link
              key={label}
              href={href}
              className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm transition ${
                active
                  ? "bg-blue-600/20 text-blue-400"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon size={19} />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* FOOTER */}
      <div className="absolute bottom-5 left-6 right-6">
        <button className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm text-slate-400 hover:bg-slate-800">
          <Settings size={19} />
          Settings
        </button>

        <div className="mt-5 border-t border-slate-800 pt-5">
          <p className="text-xs text-slate-500">
            AI Risk Intelligence
          </p>

          <p className="mt-1 text-sm text-green-400">
            ● Backend connected
          </p>
        </div>
      </div>
    </aside>
  );
}
