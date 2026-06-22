import { Outlet } from 'react-router-dom';
import { PanelLeft } from 'lucide-react';
import Sidebar, { usePageTitle } from './Sidebar';
import { SidebarProvider, useSidebar } from './SidebarContext';
import { Button } from '../ui/button';

function AdminLayoutInner() {
  const pageTitle = usePageTitle();
  const { collapsed, toggleCollapsed } = useSidebar();

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="z-10 flex h-14 shrink-0 items-center gap-3 border-b border-border bg-background px-4 md:px-6">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 md:hidden"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <PanelLeft className="h-5 w-5" />
          </Button>
          <h1 className="truncate text-base font-semibold text-foreground">{pageTitle}</h1>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  return (
    <SidebarProvider>
      <AdminLayoutInner />
    </SidebarProvider>
  );
}
