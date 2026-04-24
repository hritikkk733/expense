import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSession();
    if (!user) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    
    const { id } = await params;
    const { action, remarks } = await request.json();
    
    // action: APPROVE, REJECT, SEND_BACK
    if (!['APPROVE', 'REJECT', 'SEND_BACK'].includes(action)) {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
    
    const expense = await db.expense.findUnique({
      where: { id },
      include: {
        approvals: { orderBy: { level: 'asc' } },
        user: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } }
      }
    });
    
    if (!expense) {
      return NextResponse.json({ error: 'Expense not found' }, { status: 404 });
    }
    
    // Find the current pending approval for this user
    const currentApproval = expense.approvals.find(
      a => a.approverId === user.id && a.status === 'PENDING'
    );
    
    if (!currentApproval) {
      return NextResponse.json({ error: 'No pending approval found for you on this expense' }, { status: 400 });
    }
    
    // Check if this is the correct level (must be the current level)
    if (currentApproval.level !== expense.currentLevel) {
      return NextResponse.json({ error: 'This approval level is not currently active' }, { status: 400 });
    }
    
    // Process the action
    if (action === 'REJECT') {
      // Reject the expense
      await db.expenseApproval.update({
        where: { id: currentApproval.id },
        data: { status: 'REJECTED', remarks: remarks || null }
      });
      
      await db.expense.update({
        where: { id: expense.id },
        data: { status: 'REJECTED' }
      });
      
      // Audit log
      await db.auditLog.create({
        data: {
          userId: user.id,
          action: 'REJECTED',
          entity: 'EXPENSE',
          entityId: expense.id,
          details: `Expense "${expense.title}" rejected at level ${currentApproval.level}${remarks ? `: ${remarks}` : ''}`,
          expenseId: expense.id
        }
      });
      
      // Notify employee
      await db.notification.create({
        data: {
          userId: expense.user.id,
          title: 'Expense Rejected',
          message: `Your expense "${expense.title}" for ₹${expense.amount} has been rejected by ${user.name}${remarks ? `: ${remarks}` : ''}`,
          type: 'ERROR'
        }
      });
      
    } else if (action === 'SEND_BACK') {
      // Send back for revision
      await db.expenseApproval.update({
        where: { id: currentApproval.id },
        data: { status: 'SENT_BACK', remarks: remarks || null }
      });
      
      await db.expense.update({
        where: { id: expense.id },
        data: { status: 'SENT_BACK' }
      });
      
      // Audit log
      await db.auditLog.create({
        data: {
          userId: user.id,
          action: 'SENT_BACK',
          entity: 'EXPENSE',
          entityId: expense.id,
          details: `Expense "${expense.title}" sent back for revision${remarks ? `: ${remarks}` : ''}`,
          expenseId: expense.id
        }
      });
      
      // Notify employee
      await db.notification.create({
        data: {
          userId: expense.user.id,
          title: 'Expense Sent Back',
          message: `Your expense "${expense.title}" has been sent back for revision by ${user.name}${remarks ? `: ${remarks}` : ''}`,
          type: 'WARNING'
        }
      });
      
    } else {
      // APPROVE
      await db.expenseApproval.update({
        where: { id: currentApproval.id },
        data: { status: 'APPROVED', remarks: remarks || null }
      });
      
      const nextLevel = currentApproval.level + 1;
      const isFinalApproval = nextLevel >= expense.totalLevels;
      
      if (isFinalApproval) {
        // All levels approved - mark as APPROVED
        await db.expense.update({
          where: { id: expense.id },
          data: { status: 'APPROVED', currentLevel: nextLevel }
        });
        
        // Audit log
        await db.auditLog.create({
          data: {
            userId: user.id,
            action: 'APPROVED',
            entity: 'EXPENSE',
            entityId: expense.id,
            details: `Expense "${expense.title}" fully approved (final level)`,
            expenseId: expense.id
          }
        });
        
        // Notify employee
        await db.notification.create({
          data: {
            userId: expense.user.id,
            title: 'Expense Approved',
            message: `Your expense "${expense.title}" for ₹${expense.amount} has been fully approved!`,
            type: 'SUCCESS'
          }
        });
        
        // Notify finance for payment processing
        const financeUsers = await db.user.findMany({ where: { role: 'FINANCE', isActive: true } });
        for (const fu of financeUsers) {
          await db.notification.create({
            data: {
              userId: fu.id,
              title: 'Expense Ready for Payment',
              message: `Expense "${expense.title}" for ₹${expense.amount} by ${expense.user.name} is approved and ready for payment`,
              type: 'INFO'
            }
          });
        }
      } else {
        // Move to next level
        await db.expense.update({
          where: { id: expense.id },
          data: { currentLevel: nextLevel }
        });
        
        // Notify next approver
        const nextApproval = expense.approvals.find(a => a.level === nextLevel);
        if (nextApproval) {
          await db.notification.create({
            data: {
              userId: nextApproval.approverId,
              title: 'Expense Approval Required',
              message: `Expense "${expense.title}" for ₹${expense.amount} by ${expense.user.name} requires your approval (Level ${nextLevel + 1}/${expense.totalLevels})`,
              type: 'WARNING'
            }
          });
        }
        
        // Audit log
        await db.auditLog.create({
          data: {
            userId: user.id,
            action: 'APPROVED',
            entity: 'EXPENSE',
            entityId: expense.id,
            details: `Expense "${expense.title}" approved at level ${currentApproval.level}, moved to level ${nextLevel}`,
            expenseId: expense.id
          }
        });
      }
    }
    
    // Return updated expense
    const updated = await db.expense.findUnique({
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
    
    return NextResponse.json({ expense: updated });
  } catch (error) {
    console.error('Approve expense error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
