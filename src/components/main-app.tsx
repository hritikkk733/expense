'use client';

import React from 'react';
import { useAuth } from '@/lib/auth-context';
import { useAppStore, Page } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  LayoutDashboard,
  FilePlus,
  FileText,
  CheckSquare,
  Users,
  Tags,
  Settings2,
  ScrollText,
  BarChart3,
  Bell,
  LogOut,
  Menu,
  Shield,
  ChevronRight,
} from 'lucide-react';
import { DashboardPage } from './dashboard-page';
import SubmitExpensePage from './submit-expense-page';
import { MyExpensesPage } from './my-expenses-page';
import { ApprovalPanelPage } from './approval-panel-page';
import { AdminUsersPage } from './admin-users-page';
import { AdminCategoriesPage } from './admin-categories-page';
import { AdminRulesPage } from './admin-rules-page';
import { AdminAuditPage } from './admin-audit-page';
import { ReportsPage } from './reports-page';
import { NotificationsPage } from './notifications-page';
import { NotificationBell } from './notification-bell';

const roleLabels: Record<string, string> = {
  EMPLOYEE: 'Employee',
  MANAGER: 'Manager',
  SENIOR_MANAGER: 'Senior Manager',
  FINANCE: 'Finance/Admin',
  IT_HEAD: 'IT Head',
  HR: 'HR',
};

function getNavItems(role: string): { page: Page; label: string; icon: React.ElementType }[] {
  const items: { page: Page; label: string; icon: React.ElementType }[] = [
    { page: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { page: 'submit', label: 'Submit Expense', icon: FilePlus },
    { page: 'expenses', label: 'My Expenses', icon: FileText },
  ];

  if (['MANAGER', 'SENIOR_MANAGER', 'FINANCE', 'IT_HEAD', 'HR'].includes(role)) {
    items.push({ page: 'approvals', label: 'Approvals', icon: CheckSquare });
  }

  if (role === 'FINANCE') {
    items.push(
      { page: 'admin-users', label: 'Users', icon: Users },
      { page: 'admin-categories', label: 'Categories', icon: Tags },
      { page: 'admin-rules', label: 'Rules Engine', icon: Settings2 },
      { page: 'admin-audit', label: 'Audit Logs', icon: ScrollText }
    );
  }

  items.push({ page: 'reports', label: 'Reports', icon: BarChart3 });

  return items;
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const { currentPage, setCurrentPage } = useAppStore();

  if (!user) return null;

  const navItems = getNavItems(user.role);

  const handleNav = (page: Page) => {
    setCurrentPage(page);
    onNavigate?.();
  };

  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="p-4 border-b border-border/50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
            <Shield className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="font-bold text-base">ExpenseFlow</h2>
            <p className="text-xs text-muted-foreground">Smart Management</p>
          </div>
        </div>
      </div>

      {/* User Info */}
      <div className="p-4 border-b border-border/50">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-primary rounded-full flex items-center justify-center text-primary-foreground text-sm font-semibold">
            {user.name.charAt(0)}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{user.name}</p>
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
              {roleLabels[user.role] || user.role}
            </Badge>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 px-2 py-2">
        <nav className="space-y-1">
          {navItems.map((item) => (
            <button
              key={item.page}
              onClick={() => handleNav(item.page)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200 group ${
                currentPage === item.page
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-accent'
              }`}
            >
              <item.icon className="w-4 h-4" />
              <span className="flex-1 text-left">{item.label}</span>
              {currentPage === item.page && <ChevronRight className="w-3 h-3" />}
            </button>
          ))}
        </nav>
      </ScrollArea>

      {/* Footer */}
      <div className="p-3 border-t border-border/50 space-y-1">
        <button
          onClick={() => handleNav('notifications')}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
        >
          <Bell className="w-4 h-4" />
          <span>Notifications</span>
          <NotificationBell />
        </button>
        <button
          onClick={() => logout()}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-destructive hover:bg-destructive/10 transition-all"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}

export function MainApp() {
  const { user } = useAuth();
  const { currentPage } = useAppStore();
  const { setSidebarOpen, sidebarOpen } = useAppStore();

  if (!user) return null;

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard': return <DashboardPage />;
      case 'submit': return <SubmitExpensePage />;
      case 'expenses': return <MyExpensesPage />;
      case 'approvals': return <ApprovalPanelPage />;
      case 'admin-users': return <AdminUsersPage />;
      case 'admin-categories': return <AdminCategoriesPage />;
      case 'admin-rules': return <AdminRulesPage />;
      case 'admin-audit': return <AdminAuditPage />;
      case 'reports': return <ReportsPage />;
      case 'notifications': return <NotificationsPage />;
      default: return <DashboardPage />;
    }
  };

  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 border-r border-border/50 bg-card flex-col">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar */}
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="p-0 w-64">
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation Menu</SheetTitle>
          </SheetHeader>
          <SidebarContent onNavigate={() => setSidebarOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-h-screen">
        {/* Top Bar */}
        <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-sm border-b border-border/50 px-4 py-3">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </Button>
            <div className="flex-1" />
            <NotificationBell />
            <div className="hidden sm:flex items-center gap-2 text-sm text-muted-foreground">
              <span>{user.name}</span>
              <Badge variant="outline" className="text-xs">{roleLabels[user.role]}</Badge>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 p-4 md:p-6">
          {renderPage()}
        </div>
      </main>
    </div>
  );
}
