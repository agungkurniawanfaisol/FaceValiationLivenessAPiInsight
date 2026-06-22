import { NavLink, useLocation } from 'react-router-dom';
import {
  BookOpen,
  FlaskConical,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  ScanFace,
  UserPlus,
  Users,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { useSidebar } from './SidebarContext';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/verify', label: 'Verify Attendance', icon: ScanFace },
  { to: '/enroll', label: 'Enroll Face', icon: UserPlus },
  { to: '/employees', label: 'Employees', icon: Users },
  { to: '/backtest', label: 'Backtest', icon: FlaskConical },
  { to: '/api-docs', label: 'API Docs', icon: BookOpen },
];

const pageTitles = {
  '/': 'Dashboard',
  '/verify': 'Verify Attendance',
  '/enroll': 'Enroll Face',
  '/employees': 'Employees',
  '/backtest': 'Threshold Backtest',
  '/api-docs': 'API Docs',
};

export default function Sidebar() {
  const { collapsed, toggleCollapsed } = useSidebar();

  return (
    <aside
      className={cn(
        'flex h-full shrink-0 flex-col border-r border-border bg-card transition-[width] duration-200 ease-in-out',
        collapsed ? 'w-[72px]' : 'w-[240px]',
      )}
    >
      {/* Brand */}
      <div
        className={cn(
          'flex h-14 items-center border-b border-border',
          collapsed ? 'justify-center px-2' : 'gap-3 px-4',
        )}
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/15">
          <ScanFace className="h-5 w-5 text-primary" />
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">Face Attendance</p>
            <p className="truncate text-xs text-muted-foreground">Admin</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        {!collapsed && (
          <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Menu
          </p>
        )}
        <ul className="space-y-0.5">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                title={collapsed ? label : undefined}
                className={({ isActive }) =>
                  cn(
                    'flex items-center rounded-md text-sm font-medium transition-colors',
                    collapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2.5',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{label}</span>}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Collapse + footer */}
      <div className="border-t border-border p-2">
        <Button
          type="button"
          variant="ghost"
          size={collapsed ? 'icon' : 'default'}
          className={cn('w-full', !collapsed && 'justify-start gap-2')}
          onClick={toggleCollapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <>
              <PanelLeftClose className="h-4 w-4" />
              <span className="text-sm">Collapse</span>
            </>
          )}
        </Button>
        {!collapsed && (
          <p className="mt-2 px-2 text-[11px] text-muted-foreground">Internal use only</p>
        )}
      </div>
    </aside>
  );
}

export function usePageTitle() {
  const { pathname } = useLocation();
  return pageTitles[pathname] ?? 'Face Attendance';
}
