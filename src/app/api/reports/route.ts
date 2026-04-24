import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession, isAdmin } from '@/lib/auth';

// GET /api/reports
export async function GET() {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    
    // Total expenses by status
    const statusCounts = await db.expense.groupBy({
      by: ['status'],
      _count: { id: true },
      _sum: { amount: true }
    });
    
    // Category-wise expenses
    const categoryExpenses = await db.expense.groupBy({
      by: ['categoryId'],
      _sum: { amount: true },
      _count: { id: true }
    });
    
    // Get category names
    const categories = await db.expenseCategory.findMany();
    const categoryMap = new Map(categories.map(c => [c.id, c.name]));
    
    const categoryWise = categoryExpenses.map(ce => ({
      categoryId: ce.categoryId,
      categoryName: categoryMap.get(ce.categoryId) || 'Unknown',
      totalAmount: ce._sum.amount || 0,
      count: ce._count.id
    }));
    
    // Department-wise expenses
    const allExpenses = await db.expense.findMany({
      include: {
        user: { select: { department: true } }
      }
    });
    
    const deptMap = new Map<string, { total: number; count: number }>();
    for (const exp of allExpenses) {
      const dept = exp.user.department;
      const existing = deptMap.get(dept) || { total: 0, count: 0 };
      existing.total += exp.amount;
      existing.count += 1;
      deptMap.set(dept, existing);
    }
    
    const departmentWise = Array.from(deptMap.entries()).map(([dept, data]) => ({
      department: dept,
      totalAmount: data.total,
      count: data.count
    }));
    
    // Monthly trends (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    
    const recentExpenses = await db.expense.findMany({
      where: {
        createdAt: { gte: sixMonthsAgo }
      },
      select: {
        amount: true,
        status: true,
        createdAt: true
      }
    });
    
    // Group by month
    const monthMap = new Map<string, { total: number; approved: number; rejected: number; pending: number }>();
    for (const exp of recentExpenses) {
      const monthKey = exp.createdAt.toISOString().slice(0, 7); // YYYY-MM
      const existing = monthMap.get(monthKey) || { total: 0, approved: 0, rejected: 0, pending: 0 };
      existing.total += exp.amount;
      if (exp.status === 'APPROVED' || exp.status === 'PAID') existing.approved += exp.amount;
      else if (exp.status === 'REJECTED') existing.rejected += exp.amount;
      else existing.pending += exp.amount;
      monthMap.set(monthKey, existing);
    }
    
    const monthlyTrends = Array.from(monthMap.entries())
      .map(([month, data]) => ({ month, ...data }))
      .sort((a, b) => a.month.localeCompare(b.month));
    
    // Summary stats
    const totalExpenses = await db.expense.count();
    const totalAmount = await db.expense.aggregate({ _sum: { amount: true } });
    const pendingCount = await db.expense.count({ where: { status: 'PENDING' } });
    const approvedCount = await db.expense.count({ where: { status: { in: ['APPROVED', 'PAID'] } } });
    const rejectedCount = await db.expense.count({ where: { status: 'REJECTED' } });
    
    // Average approval time (for approved expenses)
    const approvedExpenses = await db.expense.findMany({
      where: { status: { in: ['APPROVED', 'PAID'] } },
      include: {
        approvals: { where: { status: 'APPROVED' }, orderBy: { createdAt: 'asc' } }
      }
    });
    
    let totalApprovalTime = 0;
    let approvalTimeCount = 0;
    for (const exp of approvedExpenses) {
      if (exp.approvals.length > 0 && exp.createdAt) {
        const firstApproval = exp.approvals[0];
        const timeDiff = new Date(firstApproval.updatedAt).getTime() - new Date(exp.createdAt).getTime();
        totalApprovalTime += timeDiff;
        approvalTimeCount++;
      }
    }
    
    const avgApprovalTimeHours = approvalTimeCount > 0 
      ? Math.round((totalApprovalTime / approvalTimeCount) / (1000 * 60 * 60) * 10) / 10 
      : 0;
    
    return NextResponse.json({
      summary: {
        totalExpenses,
        totalAmount: totalAmount._sum.amount || 0,
        pendingCount,
        approvedCount,
        rejectedCount,
        avgApprovalTimeHours
      },
      statusCounts: statusCounts.map(sc => ({
        status: sc.status,
        count: sc._count.id,
        totalAmount: sc._sum.amount || 0
      })),
      categoryWise,
      departmentWise,
      monthlyTrends
    });
  } catch (error) {
    console.error('Get reports error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
