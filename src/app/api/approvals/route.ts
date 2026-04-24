import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

// GET /api/approvals - Get pending approvals for current user
export async function GET(request: NextRequest) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'PENDING';
    
    // Find approvals where current user is the approver
    const where: Record<string, unknown> = {
      approverId: user.id
    };
    
    if (status !== 'ALL') {
      where.status = status;
    }
    
    const approvals = await db.expenseApproval.findMany({
      where,
      include: {
        expense: {
          include: {
            user: { select: { id: true, name: true, email: true, department: true } },
            category: { select: { id: true, name: true, icon: true } },
            approvals: {
              include: {
                approver: { select: { id: true, name: true, role: true } }
              },
              orderBy: { level: 'asc' }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    
    // Filter to only show current level approvals (don't show future level pending items)
    const filteredApprovals = approvals.filter(a => {
      if (a.status === 'PENDING') {
        return a.level === a.expense.currentLevel;
      }
      return true;
    });
    
    return NextResponse.json({ approvals: filteredApprovals });
  } catch (error) {
    console.error('Get approvals error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
