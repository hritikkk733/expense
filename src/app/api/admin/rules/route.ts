import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession, isAdmin } from '@/lib/auth';

// GET /api/admin/rules
export async function GET() {
  try {
    const user = await getSession();
    if (!user || !isAdmin(user)) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    
    const rules = await db.approvalRule.findMany({
      include: {
        category: { select: { id: true, name: true } }
      },
      orderBy: [{ priority: 'desc' }, { minAmount: 'asc' }]
    });
    
    return NextResponse.json({ rules });
  } catch (error) {
    console.error('Get rules error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/admin/rules - Create or update rule
export async function POST(request: NextRequest) {
  try {
    const user = await getSession();
    if (!user || !isAdmin(user)) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    
    const data = await request.json();
    const { id, categoryId, minAmount, maxAmount, levelSequence, priority, isActive } = data;
    
    if (!levelSequence) {
      return NextResponse.json({ error: 'Approval level sequence is required' }, { status: 400 });
    }
    
    // Validate level sequence
    const validRoles = ['MANAGER', 'SENIOR_MANAGER', 'FINANCE', 'IT_HEAD', 'HR'];
    const levels = levelSequence.split(',').map((l: string) => l.trim());
    const invalidLevels = levels.filter((l: string) => !validRoles.includes(l));
    if (invalidLevels.length > 0) {
      return NextResponse.json({ error: `Invalid approval levels: ${invalidLevels.join(', ')}. Valid levels: ${validRoles.join(', ')}` }, { status: 400 });
    }
    
    if (id) {
      // Update
      const updated = await db.approvalRule.update({
        where: { id },
        data: {
          categoryId: categoryId || null,
          minAmount: parseFloat(minAmount) || 0,
          maxAmount: maxAmount ? parseFloat(maxAmount) : null,
          levelSequence,
          priority: parseInt(priority) || 0,
          isActive: isActive !== undefined ? isActive : true
        },
        include: { category: { select: { id: true, name: true } } }
      });
      
      await db.auditLog.create({
        data: {
          userId: user.id,
          action: 'UPDATED',
          entity: 'RULE',
          entityId: id,
          details: `Updated approval rule: ${levelSequence} (₹${minAmount}-${maxAmount || '∞'})`
        }
      });
      
      return NextResponse.json({ rule: updated });
    } else {
      // Create
      const created = await db.approvalRule.create({
        data: {
          categoryId: categoryId || null,
          minAmount: parseFloat(minAmount) || 0,
          maxAmount: maxAmount ? parseFloat(maxAmount) : null,
          levelSequence,
          priority: parseInt(priority) || 0,
          isActive: isActive !== undefined ? isActive : true
        },
        include: { category: { select: { id: true, name: true } } }
      });
      
      await db.auditLog.create({
        data: {
          userId: user.id,
          action: 'CREATED',
          entity: 'RULE',
          entityId: created.id,
          details: `Created approval rule: ${levelSequence} (₹${minAmount}-${maxAmount || '∞'})`
        }
      });
      
      return NextResponse.json({ rule: created }, { status: 201 });
    }
  } catch (error) {
    console.error('Create/update rule error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/admin/rules
export async function DELETE(request: NextRequest) {
  try {
    const user = await getSession();
    if (!user || !isAdmin(user)) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (!id) {
      return NextResponse.json({ error: 'Rule ID is required' }, { status: 400 });
    }
    
    const rule = await db.approvalRule.findUnique({ where: { id } });
    if (!rule) {
      return NextResponse.json({ error: 'Rule not found' }, { status: 404 });
    }
    
    await db.approvalRule.delete({ where: { id } });
    
    await db.auditLog.create({
      data: {
        userId: user.id,
        action: 'DELETED',
        entity: 'RULE',
        entityId: id,
        details: `Deleted approval rule: ${rule.levelSequence} (₹${rule.minAmount}-${rule.maxAmount || '∞'})`
      }
    });
    
    return NextResponse.json({ message: 'Rule deleted successfully' });
  } catch (error) {
    console.error('Delete rule error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
