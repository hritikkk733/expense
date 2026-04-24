import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

// GET /api/expenses - List expenses for current user (or all for admin)
export async function GET(request: NextRequest) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const category = searchParams.get('category');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    
    const where: Record<string, unknown> = {};
    
    // Non-admin users only see their own expenses
    if (user.role !== 'FINANCE') {
      where.userId = user.id;
    }
    
    if (status) where.status = status;
    if (category) where.categoryId = category;
    
    const [expenses, total] = await Promise.all([
      db.expense.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true, department: true } },
          category: { select: { id: true, name: true, icon: true } },
          approvals: {
            include: {
              approver: { select: { id: true, name: true, role: true } }
            },
            orderBy: { level: 'asc' }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      db.expense.count({ where })
    ]);
    
    return NextResponse.json({ expenses, total, page, limit });
  } catch (error) {
    console.error('Get expenses error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/expenses - Create new expense
export async function POST(request: NextRequest) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    
    const data = await request.json();
    const { title, description, amount, categoryId, expenseDate, receiptUrl, receiptName } = data;
    
    // Validations
    if (!title || !amount || !categoryId || !expenseDate) {
      return NextResponse.json({ error: 'Title, amount, category, and date are required' }, { status: 400 });
    }
    
    if (amount <= 0) {
      return NextResponse.json({ error: 'Amount must be greater than 0' }, { status: 400 });
    }
    
    // Find applicable approval rule
    const approvalChain = await getApprovalChain(categoryId, amount);
    
    // Check if auto-approve (no approval needed)
    const isAutoApproved = approvalChain.length === 0;
    
    const expense = await db.expense.create({
      data: {
        title,
        description: description || null,
        amount: parseFloat(amount),
        categoryId,
        expenseDate: new Date(expenseDate),
        userId: user.id,
        receiptUrl: receiptUrl || null,
        receiptName: receiptName || null,
        status: isAutoApproved ? 'APPROVED' : 'PENDING',
        currentLevel: isAutoApproved ? 0 : 0,
        totalLevels: approvalChain.length
      }
    });
    
    // Create approval entries
    if (!isAutoApproved) {
      for (let i = 0; i < approvalChain.length; i++) {
        const approverRole = approvalChain[i];
        // Find a user with this role who should approve
        let approver;
        
        if (approverRole === 'MANAGER') {
          // Find the employee's manager
          approver = user.managerId ? { id: user.managerId } : null;
          if (!approver) {
            // Fallback: find any manager
            approver = await db.user.findFirst({ where: { role: 'MANAGER', isActive: true } });
          } else {
            approver = await db.user.findUnique({ where: { id: user.managerId } });
          }
        } else {
          // Find user with the specific role
          approver = await db.user.findFirst({ where: { role: approverRole, isActive: true } });
        }
        
        if (approver) {
          await db.expenseApproval.create({
            data: {
              expenseId: expense.id,
              approverId: approver.id,
              level: i,
              status: i === 0 ? 'PENDING' : 'PENDING'
            }
          });
        }
      }
    }
    
    // Create audit log
    await db.auditLog.create({
      data: {
        userId: user.id,
        action: isAutoApproved ? 'AUTO_APPROVED' : 'CREATED',
        entity: 'EXPENSE',
        entityId: expense.id,
        details: `Expense "${title}" for ₹${amount} created${isAutoApproved ? ' and auto-approved' : ''}`,
        expenseId: expense.id
      }
    });
    
    // Create notification for approver if not auto-approved
    if (!isAutoApproved && approvalChain.length > 0) {
      const firstApproval = await db.expenseApproval.findFirst({
        where: { expenseId: expense.id, level: 0 },
        include: { approver: true }
      });
      
      if (firstApproval) {
        await db.notification.create({
          data: {
            userId: firstApproval.approverId,
            title: 'New Expense Approval Required',
            message: `${user.name} submitted expense "${title}" for ₹${amount} requiring your approval`,
            type: 'WARNING'
          }
        });
      }
    }
    
    // Return with relations
    const result = await db.expense.findUnique({
      where: { id: expense.id },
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
    });
    
    return NextResponse.json({ expense: result }, { status: 201 });
  } catch (error) {
    console.error('Create expense error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Dynamic approval chain generator - the core Smart Approval Engine
async function getApprovalChain(categoryId: string, amount: number): Promise<string[]> {
  // Priority 1: Category-specific rules (higher priority)
  const categoryRules = await db.approvalRule.findMany({
    where: {
      categoryId,
      isActive: true,
      minAmount: { lte: amount },
      OR: [
        { maxAmount: { gte: amount } },
        { maxAmount: null }
      ]
    },
    orderBy: { priority: 'desc' }
  });
  
  if (categoryRules.length > 0) {
    // Use the highest priority rule
    const rule = categoryRules[0];
    return rule.levelSequence.split(',');
  }
  
  // Priority 2: Default hierarchy rules (fallback)
  const defaultRules = await db.approvalRule.findMany({
    where: {
      categoryId: null,
      isActive: true,
      minAmount: { lte: amount },
      OR: [
        { maxAmount: { gte: amount } },
        { maxAmount: null }
      ]
    },
    orderBy: { minAmount: 'asc' }
  });
  
  if (defaultRules.length > 0) {
    const rule = defaultRules[0];
    return rule.levelSequence.split(',');
  }
  
  // Fallback: Manager approval
  return ['MANAGER'];
}
