'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts';
import {
  FileText, DollarSign, Clock, CheckCircle, XCircle,
  AlertCircle, TrendingUp, ArrowUpRight,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useAppStore } from '@/lib/store';

// ── Chart colours ────────────────────────────────────────────────
const CHART_COLORS = [
  '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
  '#06b6d4', '#f97316', '#ec4899', '#6366f1',
];

// ── Types ────────────────────────────────────────────────────────
interface ReportSummary {
  totalExpenses: number;
  totalAmount: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  avgApprovalTimeHours: number;
}

interface StatusCount {
  status: string;
  count: number;
  totalAmount: number;
}

interface CategoryWise {
  categoryId: string;
  categoryName: string;
  totalAmount: number;
  count: number;
}

interface RecentExpense {
  id: string;
  title: string;
  amount: number;
  status: string;
  expenseDate: string;
  category: { id: string; name: string; icon: string | null };
  user: { id: string; name: string; email: string; department: string };
}

interface ReportData {
  summary: ReportSummary;
  statusCounts: StatusCount[];
  categoryWise: CategoryWise[];
}

// ── Indian Rupee formatter ───────────────────────────────────────
function formatINR(amount: number): string {
  const str = Math.round(amount).toString();
  const isNeg = str.startsWith('-');
  const digits = isNeg ? str.slice(1) : str;

  let lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3);
  if (rest) {
    lastThree = ',' + lastThree;
  }
  const formatted = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
  return `₹${isNeg ? '-' : ''}${formatted}`;
}

// ── Status helpers ───────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  PENDING:   { label: 'Pending',   color: 'text-amber-600',  bg: 'bg-amber-100 dark:bg-amber-900/30' },
  APPROVED:  { label: 'Approved',  color: 'text-emerald-600', bg: 'bg-emerald-100 dark:bg-emerald-900/30' },
  REJECTED:  { label: 'Rejected',  color: 'text-red-600',    bg: 'bg-red-100 dark:bg-red-900/30' },
  PAID:      { label: 'Paid',      color: 'text-emerald-600', bg: 'bg-emerald-100 dark:bg-emerald-900/30' },
  SENT_BACK: { label: 'Sent Back', color: 'text-amber-600',  bg: 'bg-amber-100 dark:bg-amber-900/30' },
};

function statusBadge(status: string) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, color: 'text-muted-foreground', bg: 'bg-muted' };
  return (
    <Badge variant="outline" className={`${cfg.bg} ${cfg.color} border-0 font-medium`}>
      {cfg.label}
    </Badge>
  );
}

// ── Approver roles check ────────────────────────────────────────
const APPROVER_ROLES = ['MANAGER', 'SENIOR_MANAGER', 'FINANCE', 'IT_HEAD', 'HR'];

// ── Component ────────────────────────────────────────────────────
export function DashboardPage() {
  const { user } = useAuth();
  const { setCurrentPage } = useAppStore();

  const [report, setReport] = useState<ReportData | null>(null);
  const [recentExpenses, setRecentExpenses] = useState<RecentExpense[]>([]);
  const [loading, setLoading] = useState(true);

  const isApprover = user ? APPROVER_ROLES.includes(user.role) : false;

  // ── Data fetching ──────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [reportRes, expensesRes] = await Promise.all([
        fetch('/api/reports'),
        fetch('/api/expenses?limit=5'),
      ]);

      if (reportRes.ok) {
        const data = await reportRes.json();
        setReport(data);
      }

      if (expensesRes.ok) {
        const data = await expensesRes.json();
        setRecentExpenses(data.expenses ?? []);
      }
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ── Pie chart data ─────────────────────────────────────────────
  const pieData = report?.statusCounts.map((sc) => ({
    name: STATUS_CONFIG[sc.status]?.label ?? sc.status,
    value: sc.count,
    amount: sc.totalAmount,
  })) ?? [];

  // ── Bar chart data ─────────────────────────────────────────────
  const barData = report?.categoryWise.map((cw) => ({
    name: cw.categoryName.length > 10
      ? cw.categoryName.slice(0, 9) + '…'
      : cw.categoryName,
    fullName: cw.categoryName,
    amount: cw.totalAmount,
    count: cw.count,
  })) ?? [];

  // ── Render ─────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">
            Welcome back{user ? `, ${user.name}` : ''}! Here&apos;s your expense overview.
          </p>
        </div>

        {/* Quick actions */}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setCurrentPage('submit')}>
            <FileText className="mr-1.5 h-4 w-4" />
            Submit Expense
          </Button>
          <Button size="sm" variant="outline" onClick={() => setCurrentPage('expenses')}>
            <ArrowUpRight className="mr-1.5 h-4 w-4" />
            My Expenses
          </Button>
          {isApprover && (
            <Button size="sm" variant="outline" onClick={() => setCurrentPage('approvals')}>
              <CheckCircle className="mr-1.5 h-4 w-4" />
              Approvals
            </Button>
          )}
        </div>
      </div>

      {/* ── Summary cards ───────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-20" />
              </CardContent>
            </Card>
          ))
        ) : (
          <>
            {/* Total Expenses */}
            <Card className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  Total Expenses
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{report?.summary.totalExpenses ?? 0}</p>
                <p className="text-xs text-muted-foreground mt-1">All time submissions</p>
              </CardContent>
            </Card>

            {/* Total Amount */}
            <Card className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                  Total Amount
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{formatINR(report?.summary.totalAmount ?? 0)}</p>
                <p className="text-xs text-muted-foreground mt-1">Combined value</p>
              </CardContent>
            </Card>

            {/* Pending Approvals */}
            <Card className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4 text-amber-500" />
                  Pending Approvals
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-amber-600">{report?.summary.pendingCount ?? 0}</p>
                <p className="text-xs text-muted-foreground mt-1">Awaiting review</p>
              </CardContent>
            </Card>

            {/* Approved */}
            <Card className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <CheckCircle className="h-4 w-4 text-emerald-500" />
                  Approved
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-emerald-600">{report?.summary.approvedCount ?? 0}</p>
                <p className="text-xs text-muted-foreground mt-1">Approved &amp; paid</p>
              </CardContent>
            </Card>

            {/* Rejected */}
            <Card className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <XCircle className="h-4 w-4 text-red-500" />
                  Rejected
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-red-600">{report?.summary.rejectedCount ?? 0}</p>
                <p className="text-xs text-muted-foreground mt-1">Declined requests</p>
              </CardContent>
            </Card>

            {/* Avg Approval Time */}
            <Card className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  Avg Approval Time
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{report?.summary.avgApprovalTimeHours ?? 0}<span className="text-sm font-normal text-muted-foreground ml-1">hrs</span></p>
                <p className="text-xs text-muted-foreground mt-1">Time to first approval</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* ── Charts row ──────────────────────────────────────────── */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Category-wise bar chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-5 w-5 text-emerald-500" />
              Category-wise Expenses
            </CardTitle>
            <CardDescription>Spending breakdown by category</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-6 w-full" />
                ))}
              </div>
            ) : barData.length === 0 ? (
              <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">
                No expense data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={barData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12 }}
                    className="fill-muted-foreground"
                  />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v: number) => {
                      if (v >= 100000) return `₹${(v / 100000).toFixed(1)}L`;
                      if (v >= 1000) return `₹${(v / 1000).toFixed(1)}K`;
                      return `₹${v}`;
                    }}
                    className="fill-muted-foreground"
                  />
                  <Tooltip
                    formatter={(value: number) => [formatINR(value), 'Amount']}
                    labelFormatter={(label: string) => {
                      const item = barData.find((d) => d.name === label);
                      return item?.fullName ?? label;
                    }}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                      fontSize: '13px',
                    }}
                  />
                  <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {barData.map((_, index) => (
                      <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Status breakdown pie chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertCircle className="h-5 w-5 text-amber-500" />
              Status Breakdown
            </CardTitle>
            <CardDescription>Expenses by current status</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center h-48">
                <Skeleton className="h-44 w-44 rounded-full" />
              </div>
            ) : pieData.length === 0 ? (
              <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">
                No status data yet
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={90}
                      paddingAngle={3}
                      dataKey="value"
                      strokeWidth={0}
                    >
                      {pieData.map((_, index) => (
                        <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number, _name: string, props: { payload: { amount: number } }) => [
                        `${value} expense${value !== 1 ? 's' : ''} (${formatINR(props.payload.amount)})`,
                      ]}
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                        fontSize: '13px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>

                {/* Legend */}
                <div className="flex flex-row sm:flex-col flex-wrap gap-2 text-sm">
                  {pieData.map((entry, index) => (
                    <div key={entry.name} className="flex items-center gap-2">
                      <span
                        className="inline-block h-3 w-3 rounded-sm shrink-0"
                        style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                      />
                      <span className="text-muted-foreground">{entry.name}</span>
                      <span className="font-medium ml-auto">{entry.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Recent expenses ─────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Recent Expenses</CardTitle>
              <CardDescription>Latest 5 expense submissions</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setCurrentPage('expenses')}>
              View all
              <ArrowUpRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-10 w-10 rounded-lg" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-36" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </div>
          ) : recentExpenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
              <FileText className="h-10 w-10 mb-2" />
              <p className="text-sm">No expenses yet</p>
              <Button variant="link" size="sm" className="mt-1" onClick={() => setCurrentPage('submit')}>
                Submit your first expense
              </Button>
            </div>
          ) : (
            <div className="space-y-1 max-h-96 overflow-y-auto">
              {recentExpenses.map((expense) => {
                const statusCfg = STATUS_CONFIG[expense.status] ?? { label: expense.status, color: 'text-muted-foreground', bg: 'bg-muted' };
                return (
                  <div
                    key={expense.id}
                    className="flex items-center justify-between rounded-lg p-3 hover:bg-accent/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${statusCfg.bg}`}>
                        <FileText className={`h-5 w-5 ${statusCfg.color}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{expense.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {expense.category.name} &middot; {new Date(expense.expenseDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 ml-3">
                      <span className="font-semibold text-sm">{formatINR(expense.amount)}</span>
                      {statusBadge(expense.status)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
