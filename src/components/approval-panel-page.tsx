'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/lib/auth-context';
import {
  CheckCircle,
  XCircle,
  RotateCcw,
  MessageSquare,
  Clock,
  User,
  FileText,
  ChevronRight,
  AlertTriangle,
  Loader2,
} from 'lucide-react';

// --- Types ---

interface ExpenseUser {
  id: string;
  name: string;
  email: string;
  department: string;
}

interface ExpenseCategory {
  id: string;
  name: string;
  icon: string | null;
}

interface ApprovalEntry {
  id: string;
  expenseId: string;
  approverId: string;
  level: number;
  status: string;
  remarks: string | null;
  createdAt: string;
  updatedAt: string;
  approver: {
    id: string;
    name: string;
    role: string;
  };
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
  userId: string;
  categoryId: string;
  createdAt: string;
  updatedAt: string;
  user: ExpenseUser;
  category: ExpenseCategory;
  approvals: ApprovalEntry[];
}

interface ApprovalItem {
  id: string;
  expenseId: string;
  approverId: string;
  level: number;
  status: string;
  remarks: string | null;
  createdAt: string;
  updatedAt: string;
  expense: Expense;
}

// --- Helpers ---

function formatCurrency(amount: number): string {
  return '₹' + amount.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatTimeAgo(dateStr: string): string {
  const now = new Date();
  const d = new Date(dateStr);
  const diff = now.getTime() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(dateStr);
}

const statusConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  PENDING: { label: 'Pending', color: 'bg-amber-100 text-amber-800 border-amber-200', icon: Clock },
  APPROVED: { label: 'Approved', color: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: CheckCircle },
  REJECTED: { label: 'Rejected', color: 'bg-red-100 text-red-800 border-red-200', icon: XCircle },
  SENT_BACK: { label: 'Sent Back', color: 'bg-orange-100 text-orange-800 border-orange-200', icon: RotateCcw },
  PAID: { label: 'Paid', color: 'bg-blue-100 text-blue-800 border-blue-200', icon: CheckCircle },
};

const avatarColors = [
  'bg-rose-500',
  'bg-amber-500',
  'bg-emerald-500',
  'bg-cyan-500',
  'bg-violet-500',
  'bg-pink-500',
  'bg-teal-500',
  'bg-indigo-500',
];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return avatarColors[Math.abs(hash) % avatarColors.length];
}

const roleLabelMap: Record<string, string> = {
  EMPLOYEE: 'Employee',
  MANAGER: 'Manager',
  SENIOR_MANAGER: 'Sr. Manager',
  FINANCE: 'Finance',
  IT_HEAD: 'IT Head',
  HR: 'HR',
};

// --- Approval Chain Visualization ---

function ApprovalChainVisualization({ expense }: { expense: Expense }) {
  const { currentLevel, totalLevels, approvals } = expense;

  return (
    <div className="flex items-center gap-1 flex-wrap">
      {approvals.map((a, idx) => {
        const isCurrentLevel = a.level === currentLevel && a.status === 'PENDING';
        const isCompleted = a.status === 'APPROVED';
        const isRejected = a.status === 'REJECTED';
        const isSentBack = a.status === 'SENT_BACK';

        let dotClass = 'bg-muted border-border';
        let lineClass = 'bg-border';

        if (isCompleted) {
          dotClass = 'bg-emerald-500 border-emerald-600';
          lineClass = 'bg-emerald-400';
        } else if (isRejected) {
          dotClass = 'bg-red-500 border-red-600';
          lineClass = 'bg-red-400';
        } else if (isSentBack) {
          dotClass = 'bg-orange-500 border-orange-600';
          lineClass = 'bg-orange-400';
        } else if (isCurrentLevel) {
          dotClass = 'bg-amber-500 border-amber-600 ring-2 ring-amber-200';
          lineClass = 'bg-border';
        }

        return (
          <div key={a.id} className="flex items-center">
            <div className="flex flex-col items-center gap-0.5">
              <div
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-[9px] font-bold text-white ${dotClass} transition-all`}
                title={`${a.approver.name} (${roleLabelMap[a.approver.role] || a.approver.role}) - ${a.status}`}
              >
                {isCompleted ? (
                  <CheckCircle className="w-3.5 h-3.5" />
                ) : isRejected ? (
                  <XCircle className="w-3.5 h-3.5" />
                ) : isSentBack ? (
                  <RotateCcw className="w-3.5 h-3.5" />
                ) : (
                  <span>{a.level + 1}</span>
                )}
              </div>
              <span className="text-[9px] text-muted-foreground truncate max-w-[60px] text-center">
                {roleLabelMap[a.approver.role] || a.approver.role}
              </span>
            </div>
            {idx < approvals.length - 1 && (
              <div className={`w-4 h-0.5 mx-0.5 ${lineClass} self-start mt-3`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// --- Pending Approval Card ---

function PendingApprovalCard({
  approval,
  onAction,
  actionLoading,
}: {
  approval: ApprovalItem;
  onAction: (expenseId: string, action: 'APPROVE' | 'REJECT' | 'SEND_BACK', remarks?: string) => void;
  actionLoading: string | null;
}) {
  const { expense } = approval;
  const isProcessing = actionLoading === expense.id;
  const avatarColor = getAvatarColor(expense.user.name);

  return (
    <Card className="overflow-hidden border border-border/60 hover:shadow-md transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start gap-3">
          {/* Employee Avatar */}
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold text-sm shrink-0 ${avatarColor}`}
          >
            {expense.user.name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <CardTitle className="text-base">{expense.title}</CardTitle>
              <Badge variant="outline" className="text-xs shrink-0">
                {expense.category.name}
              </Badge>
            </div>
            <CardDescription className="mt-0.5 flex items-center gap-1.5 text-xs">
              <User className="w-3 h-3" />
              {expense.user.name}
              <span className="text-muted-foreground/50">·</span>
              {expense.user.department}
            </CardDescription>
          </div>
          <div className="text-right shrink-0">
            <p className="text-lg font-bold text-foreground">{formatCurrency(expense.amount)}</p>
            <p className="text-xs text-muted-foreground flex items-center gap-1 justify-end">
              <Clock className="w-3 h-3" />
              {formatTimeAgo(expense.createdAt)}
            </p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-0 space-y-4">
        {/* Description */}
        {expense.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">{expense.description}</p>
        )}

        <Separator />

        {/* Approval Level Info */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge className="bg-amber-100 text-amber-800 border-amber-200 text-xs">
              Level {expense.currentLevel + 1} of {expense.totalLevels}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {expense.currentLevel + 1 === expense.totalLevels ? 'Final approval' : 'Awaiting approval'}
            </span>
          </div>
          <span className="text-xs text-muted-foreground">{formatDate(expense.expenseDate)}</span>
        </div>

        {/* Approval Chain */}
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-2">Approval Chain</p>
          <ApprovalChainVisualization expense={expense} />
        </div>

        <Separator />

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
            disabled={isProcessing}
            onClick={() => onAction(expense.id, 'APPROVE')}
          >
            {isProcessing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCircle className="w-3.5 h-3.5" />
            )}
            Approve
          </Button>
          <Button
            size="sm"
            variant="destructive"
            className="gap-1.5"
            disabled={isProcessing}
            onClick={() => onAction(expense.id, 'REJECT')}
          >
            {isProcessing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <XCircle className="w-3.5 h-3.5" />
            )}
            Reject
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="border-orange-300 text-orange-700 hover:bg-orange-50 hover:text-orange-800 gap-1.5"
            disabled={isProcessing}
            onClick={() => onAction(expense.id, 'SEND_BACK')}
          >
            {isProcessing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            Send Back
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// --- History Card ---

function HistoryCard({ approval }: { approval: ApprovalItem }) {
  const { expense } = approval;
  const statusInfo = statusConfig[expense.status] || statusConfig.PENDING;
  const StatusIcon = statusInfo.icon;
  const avatarColor = getAvatarColor(expense.user.name);

  return (
    <Card className="overflow-hidden border border-border/60">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          {/* Avatar */}
          <div
            className={`w-9 h-9 rounded-full flex items-center justify-center text-white font-semibold text-sm shrink-0 ${avatarColor}`}
          >
            {expense.user.name.charAt(0).toUpperCase()}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-medium truncate">{expense.title}</p>
              <Badge variant="outline" className="text-[10px] px-1.5 shrink-0">
                {expense.category.name}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {expense.user.name} · {expense.user.department}
            </p>
            {approval.remarks && (
              <div className="flex items-start gap-1 mt-1.5 text-xs text-muted-foreground">
                <MessageSquare className="w-3 h-3 mt-0.5 shrink-0" />
                <span className="italic line-clamp-1">&quot;{approval.remarks}&quot;</span>
              </div>
            )}
          </div>

          {/* Right side */}
          <div className="text-right shrink-0 flex flex-col items-end gap-1">
            <p className="text-sm font-semibold">{formatCurrency(expense.amount)}</p>
            <Badge className={`${statusInfo.color} text-[10px] gap-1`}>
              <StatusIcon className="w-3 h-3" />
              {statusInfo.label}
            </Badge>
            <p className="text-[10px] text-muted-foreground">{formatDate(approval.updatedAt)}</p>
          </div>
        </div>

        {/* Approval chain summary for history */}
        <div className="mt-3 pt-3 border-t border-border/40">
          <ApprovalChainVisualization expense={expense} />
        </div>
      </CardContent>
    </Card>
  );
}

// --- Loading Skeleton ---

function ApprovalCardSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start gap-3">
          <Skeleton className="w-10 h-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <div className="text-right space-y-2">
            <Skeleton className="h-5 w-20 ml-auto" />
            <Skeleton className="h-3 w-16 ml-auto" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0 space-y-4">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-px w-full" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-3 w-32" />
        </div>
        <div className="flex items-center gap-1">
          <Skeleton className="w-6 h-6 rounded-full" />
          <Skeleton className="w-4 h-0.5" />
          <Skeleton className="w-6 h-6 rounded-full" />
          <Skeleton className="w-4 h-0.5" />
          <Skeleton className="w-6 h-6 rounded-full" />
        </div>
        <Skeleton className="h-px w-full" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-24" />
        </div>
      </CardContent>
    </Card>
  );
}

// --- Empty State ---

function EmptyState({ type }: { type: 'pending' | 'history' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-16 h-16 bg-muted/50 rounded-full flex items-center justify-center mb-4">
        {type === 'pending' ? (
          <CheckCircle className="w-8 h-8 text-muted-foreground/60" />
        ) : (
          <FileText className="w-8 h-8 text-muted-foreground/60" />
        )}
      </div>
      <h3 className="text-base font-medium text-foreground">
        {type === 'pending' ? 'All caught up!' : 'No history yet'}
      </h3>
      <p className="text-sm text-muted-foreground mt-1 max-w-xs">
        {type === 'pending'
          ? 'There are no pending approvals requiring your action right now.'
          : 'You haven\'t processed any approvals yet. They will appear here once you take action.'}
      </p>
    </div>
  );
}

// --- Main Component ---

export function ApprovalPanelPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [pendingApprovals, setPendingApprovals] = useState<ApprovalItem[]>([]);
  const [historyApprovals, setHistoryApprovals] = useState<ApprovalItem[]>([]);
  const [pendingLoading, setPendingLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogAction, setDialogAction] = useState<'REJECT' | 'SEND_BACK' | null>(null);
  const [dialogExpenseId, setDialogExpenseId] = useState<string | null>(null);
  const [dialogRemarks, setDialogRemarks] = useState('');
  const [dialogSubmitting, setDialogSubmitting] = useState(false);

  const fetchPending = useCallback(async () => {
    setPendingLoading(true);
    try {
      const res = await fetch('/api/approvals?status=PENDING');
      if (res.ok) {
        const data = await res.json();
        setPendingApprovals(data.approvals || []);
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to load pending approvals', variant: 'destructive' });
    } finally {
      setPendingLoading(false);
    }
  }, [toast]);

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch('/api/approvals?status=ALL');
      if (res.ok) {
        const data = await res.json();
        // Filter out pending items from history — show only processed ones
        const processed = (data.approvals || []).filter(
          (a: ApprovalItem) => a.status !== 'PENDING'
        );
        setHistoryApprovals(processed);
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to load approval history', variant: 'destructive' });
    } finally {
      setHistoryLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchPending();
    fetchHistory();
  }, [fetchPending, fetchHistory]);

  const handleAction = async (expenseId: string, action: 'APPROVE' | 'REJECT' | 'SEND_BACK', remarks?: string) => {
    if (action === 'REJECT' || action === 'SEND_BACK') {
      // Open dialog for remarks
      setDialogAction(action);
      setDialogExpenseId(expenseId);
      setDialogRemarks('');
      setDialogOpen(true);
      return;
    }

    // Direct approve
    setActionLoading(expenseId);
    try {
      const res = await fetch(`/api/expenses/${expenseId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, remarks: undefined }),
      });

      if (res.ok) {
        toast({
          title: 'Approved',
          description: 'Expense has been approved successfully.',
        });
        fetchPending();
        fetchHistory();
      } else {
        const data = await res.json();
        toast({
          title: 'Error',
          description: data.error || 'Failed to approve expense',
          variant: 'destructive',
        });
      }
    } catch {
      toast({
        title: 'Error',
        description: 'Network error. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setActionLoading(null);
    }
  };

  const handleDialogSubmit = async () => {
    if (!dialogAction || !dialogExpenseId) return;

    if (dialogAction === 'REJECT' && !dialogRemarks.trim()) {
      toast({
        title: 'Remarks required',
        description: 'Please provide a reason for rejecting this expense.',
        variant: 'destructive',
      });
      return;
    }

    setDialogSubmitting(true);
    try {
      const res = await fetch(`/api/expenses/${dialogExpenseId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: dialogAction,
          remarks: dialogRemarks.trim() || undefined,
        }),
      });

      if (res.ok) {
        toast({
          title: dialogAction === 'REJECT' ? 'Rejected' : 'Sent Back',
          description:
            dialogAction === 'REJECT'
              ? 'Expense has been rejected.'
              : 'Expense has been sent back for revision.',
        });
        fetchPending();
        fetchHistory();
        setDialogOpen(false);
        setDialogRemarks('');
      } else {
        const data = await res.json();
        toast({
          title: 'Error',
          description: data.error || `Failed to ${dialogAction === 'REJECT' ? 'reject' : 'send back'} expense`,
          variant: 'destructive',
        });
      }
    } catch {
      toast({
        title: 'Error',
        description: 'Network error. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setDialogSubmitting(false);
    }
  };

  const pendingCount = pendingApprovals.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Approval Panel</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Review and manage expense approval requests
        </p>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="pending" className="gap-2">
            <AlertTriangle className="w-3.5 h-3.5" />
            Pending
            {pendingCount > 0 && (
              <Badge className="ml-1 bg-amber-500 text-white text-[10px] px-1.5 py-0 min-w-[20px] h-5 flex items-center justify-center">
                {pendingCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2">
            <FileText className="w-3.5 h-3.5" />
            History
          </TabsTrigger>
        </TabsList>

        {/* Pending Tab */}
        <TabsContent value="pending" className="mt-4">
          {pendingLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <ApprovalCardSkeleton key={i} />
              ))}
            </div>
          ) : pendingApprovals.length === 0 ? (
            <EmptyState type="pending" />
          ) : (
            <div className="space-y-4">
              {pendingApprovals.map((approval) => (
                <PendingApprovalCard
                  key={approval.id}
                  approval={approval}
                  onAction={handleAction}
                  actionLoading={actionLoading}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history" className="mt-4">
          {historyLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Card key={i}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <Skeleton className="w-9 h-9 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-1/2" />
                        <Skeleton className="h-3 w-1/3" />
                      </div>
                      <div className="text-right space-y-2">
                        <Skeleton className="h-4 w-20 ml-auto" />
                        <Skeleton className="h-5 w-16 ml-auto" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : historyApprovals.length === 0 ? (
            <EmptyState type="history" />
          ) : (
            <div className="space-y-3 max-h-[calc(100vh-280px)] overflow-y-auto pr-1">
              {historyApprovals.map((approval) => (
                <HistoryCard key={approval.id} approval={approval} />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Remarks Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {dialogAction === 'REJECT' ? (
                <>
                  <XCircle className="w-5 h-5 text-red-500" />
                  Reject Expense
                </>
              ) : (
                <>
                  <RotateCcw className="w-5 h-5 text-orange-500" />
                  Send Back for Revision
                </>
              )}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="remarks" className="text-sm font-medium">
                Remarks {dialogAction === 'REJECT' && <span className="text-red-500">*</span>}
              </Label>
              <Textarea
                id="remarks"
                placeholder={
                  dialogAction === 'REJECT'
                    ? 'Please provide a reason for rejection...'
                    : 'Optional: Add comments for revision...'
                }
                value={dialogRemarks}
                onChange={(e) => setDialogRemarks(e.target.value)}
                rows={4}
                className="resize-none"
              />
              {dialogAction === 'REJECT' && !dialogRemarks.trim() && (
                <p className="text-xs text-red-500 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Remarks are required when rejecting an expense
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                setDialogOpen(false);
                setDialogRemarks('');
              }}
              disabled={dialogSubmitting}
            >
              Cancel
            </Button>
            <Button
              variant={dialogAction === 'REJECT' ? 'destructive' : 'outline'}
              className={dialogAction === 'SEND_BACK' ? 'border-orange-300 text-orange-700 hover:bg-orange-50 hover:text-orange-800' : ''}
              onClick={handleDialogSubmit}
              disabled={dialogSubmitting || (dialogAction === 'REJECT' && !dialogRemarks.trim())}
            >
              {dialogSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Processing...
                </>
              ) : dialogAction === 'REJECT' ? (
                'Reject'
              ) : (
                'Send Back'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
