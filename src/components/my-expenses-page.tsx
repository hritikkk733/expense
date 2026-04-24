'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { 
  FileText, CheckCircle, XCircle, Clock, ChevronDown, ChevronUp, 
  Paperclip, AlertTriangle, DollarSign, Send, CreditCard 
} from 'lucide-react';

const statusConfig: Record<string, { color: string; icon: React.ElementType; label: string }> = {
  PENDING: { color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400', icon: Clock, label: 'Pending' },
  APPROVED: { color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400', icon: CheckCircle, label: 'Approved' },
  REJECTED: { color: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400', icon: XCircle, label: 'Rejected' },
  SENT_BACK: { color: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400', icon: AlertTriangle, label: 'Sent Back' },
  PAID: { color: 'bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-400', icon: CreditCard, label: 'Paid' },
};

const roleLabels: Record<string, string> = {
  MANAGER: 'Manager',
  SENIOR_MANAGER: 'Senior Manager',
  FINANCE: 'Finance',
  IT_HEAD: 'IT Head',
  HR: 'HR',
};

function formatAmount(amount: number) {
  return '₹' + amount.toLocaleString('en-IN');
}

function formatDate(date: string | Date) {
  return new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function timeAgo(date: string | Date) {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

interface Expense {
  id: string;
  title: string;
  description: string | null;
  amount: number;
  status: string;
  currentLevel: number;
  totalLevels: number;
  receiptUrl: string | null;
  receiptName: string | null;
  expenseDate: string;
  createdAt: string;
  user: { id: string; name: string; email: string; department: string };
  category: { id: string; name: string; icon: string | null };
  approvals: Array<{
    id: string;
    level: number;
    status: string;
    remarks: string | null;
    createdAt: string;
    updatedAt: string;
    approver: { id: string; name: string; role: string };
  }>;
}

export function MyExpensesPage() {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    fetchExpenses();
  }, [statusFilter]);

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const url = statusFilter !== 'ALL' ? `/api/expenses?status=${statusFilter}` : '/api/expenses';
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setExpenses(data.expenses);
      }
    } catch (err) {
      console.error('Failed to fetch expenses:', err);
    } finally {
      setLoading(false);
    }
  };

  const getApprovalProgress = (expense: Expense) => {
    if (expense.totalLevels === 0) return 100;
    const approved = expense.approvals.filter(a => a.status === 'APPROVED').length;
    return Math.round((approved / expense.totalLevels) * 100);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="flex gap-2">
          {[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-9 w-20" />)}
        </div>
        {[1,2,3].map(i => (
          <Skeleton key={i} className="h-32 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">My Expenses</h1>
          <p className="text-muted-foreground text-sm">Track and manage your expense submissions</p>
        </div>
        <Badge variant="outline" className="text-sm">{expenses.length} expenses</Badge>
      </div>

      <Tabs value={statusFilter} onValueChange={setStatusFilter}>
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="ALL">All</TabsTrigger>
          <TabsTrigger value="PENDING">Pending</TabsTrigger>
          <TabsTrigger value="APPROVED">Approved</TabsTrigger>
          <TabsTrigger value="REJECTED">Rejected</TabsTrigger>
          <TabsTrigger value="SENT_BACK">Sent Back</TabsTrigger>
          <TabsTrigger value="PAID">Paid</TabsTrigger>
        </TabsList>
      </Tabs>

      {expenses.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <FileText className="w-12 h-12 text-muted-foreground/50 mx-auto mb-3" />
            <p className="text-muted-foreground">No expenses found</p>
            <p className="text-sm text-muted-foreground/70">Try a different filter or submit a new expense</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {expenses.map((expense) => {
            const status = statusConfig[expense.status] || statusConfig.PENDING;
            const StatusIcon = status.icon;
            const progress = getApprovalProgress(expense);
            const isExpanded = expandedId === expense.id;

            return (
              <Card key={expense.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${status.color}`}>
                      <StatusIcon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-sm truncate">{expense.title}</h3>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {expense.category.name} • {formatDate(expense.expenseDate)}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="font-bold text-sm">{formatAmount(expense.amount)}</p>
                          <Badge className={`text-[10px] px-1.5 py-0 ${status.color}`}>
                            {status.label}
                          </Badge>
                        </div>
                      </div>

                      {expense.totalLevels > 0 && (
                        <div className="mt-3">
                          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                            <span>Approval Progress</span>
                            <span>{progress}% • Level {Math.min(expense.currentLevel + 1, expense.totalLevels)}/{expense.totalLevels}</span>
                          </div>
                          <Progress value={progress} className="h-1.5" />
                        </div>
                      )}

                      <div className="flex items-center gap-2 mt-2">
                        {expense.receiptUrl && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                            <Paperclip className="w-3 h-3 mr-1" />Receipt
                          </Badge>
                        )}
                        <span className="text-[10px] text-muted-foreground">{timeAgo(expense.createdAt)}</span>
                      </div>

                      <div className="flex items-center gap-2 mt-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => setSelectedExpense(expense)}
                        >
                          View Details
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => setExpandedId(isExpanded ? null : expense.id)}
                        >
                          {isExpanded ? <ChevronUp className="w-3 h-3 mr-1" /> : <ChevronDown className="w-3 h-3 mr-1" />}
                          Approval Chain
                        </Button>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 pt-3 border-t border-border/50">
                          <ApprovalChain approvals={expense.approvals} currentLevel={expense.currentLevel} totalLevels={expense.totalLevels} />
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Expense Detail Dialog */}
      <Dialog open={!!selectedExpense} onOpenChange={() => setSelectedExpense(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Expense Details
            </DialogTitle>
          </DialogHeader>
          {selectedExpense && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground text-xs">Title</p>
                  <p className="font-medium">{selectedExpense.title}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Amount</p>
                  <p className="font-bold text-lg">{formatAmount(selectedExpense.amount)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Category</p>
                  <p>{selectedExpense.category.name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Status</p>
                  <Badge className={statusConfig[selectedExpense.status]?.color || ''}>
                    {statusConfig[selectedExpense.status]?.label || selectedExpense.status}
                  </Badge>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Expense Date</p>
                  <p>{formatDate(selectedExpense.expenseDate)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Submitted</p>
                  <p>{timeAgo(selectedExpense.createdAt)}</p>
                </div>
              </div>

              {selectedExpense.description && (
                <div>
                  <p className="text-muted-foreground text-xs">Description</p>
                  <p className="text-sm mt-1">{selectedExpense.description}</p>
                </div>
              )}

              {selectedExpense.receiptUrl && (
                <div>
                  <p className="text-muted-foreground text-xs">Receipt</p>
                  <a
                    href={selectedExpense.receiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary hover:underline flex items-center gap-1 mt-1"
                  >
                    <Paperclip className="w-3 h-3" />
                    {selectedExpense.receiptName || 'View Receipt'}
                  </a>
                </div>
              )}

              <Separator />
              <div>
                <p className="text-sm font-semibold mb-3">Approval Chain</p>
                <ApprovalChain
                  approvals={selectedExpense.approvals}
                  currentLevel={selectedExpense.currentLevel}
                  totalLevels={selectedExpense.totalLevels}
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ApprovalChain({ approvals, currentLevel, totalLevels }: { 
  approvals: Expense['approvals']; 
  currentLevel: number; 
  totalLevels: number 
}) {
  if (totalLevels === 0) {
    return (
      <div className="flex items-center gap-2 text-emerald-600 text-sm">
        <CheckCircle className="w-4 h-4" />
        <span>Auto-approved (amount within auto-approval threshold)</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {approvals.map((approval, idx) => {
        const approvalStatus = statusConfig[approval.status] || statusConfig.PENDING;
        const isActive = approval.level === currentLevel;
        const isFuture = approval.level > currentLevel;

        return (
          <div key={approval.id} className="flex items-start gap-3">
            <div className="flex flex-col items-center">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium ${
                approval.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                approval.status === 'REJECTED' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                approval.status === 'SENT_BACK' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400' :
                isActive ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 ring-2 ring-amber-300' :
                'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
              }`}>
                {approval.status === 'APPROVED' ? '✓' : approval.status === 'REJECTED' ? '✗' : idx + 1}
              </div>
              {idx < approvals.length - 1 && <div className="w-0.5 h-4 bg-border mt-1" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{approval.approver.name}</span>
                <Badge variant="outline" className="text-[10px] px-1 py-0">
                  {roleLabels[approval.approver.role] || approval.approver.role}
                </Badge>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <Badge className={`text-[10px] px-1.5 py-0 ${approvalStatus.color}`}>
                  {approvalStatus.label}
                </Badge>
                {approval.remarks && (
                  <span className="text-xs text-muted-foreground truncate">&ldquo;{approval.remarks}&rdquo;</span>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {formatDate(approval.updatedAt)}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
