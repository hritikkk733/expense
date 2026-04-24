import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    
    const { id } = await params;
    
    const expense = await db.expense.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true, department: true } },
        category: { select: { id: true, name: true, icon: true } },
        approvals: {
          include: {
            approver: { select: { id: true, name: true, role: true } }
          },
          orderBy: { level: 'asc' }
        },
        auditLogs: {
          include: { user: { select: { name: true, role: true } } },
          orderBy: { createdAt: 'desc' }
        }
      }
    });
    
    if (!expense) {
      return NextResponse.json({ error: 'Expense not found' }, { status: 404 });
    }
    
    // Check access
    if (user.role !== 'FINANCE' && expense.userId !== user.id && !expense.approvals.some(a => a.approverId === user.id)) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }
    
    return NextResponse.json({ expense });
  } catch (error) {
    console.error('Get expense error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
