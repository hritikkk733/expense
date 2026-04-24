import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession, isAdmin } from '@/lib/auth';

// GET /api/admin/categories
export async function GET() {
  try {
    const user = await getSession();
    if (!user || !isAdmin(user)) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    
    const categories = await db.expenseCategory.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { expenses: true, rules: true } } }
    });
    
    return NextResponse.json({ categories });
  } catch (error) {
    console.error('Get categories error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/admin/categories - Create or update category
export async function POST(request: NextRequest) {
  try {
    const user = await getSession();
    if (!user || !isAdmin(user)) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    
    const data = await request.json();
    const { id, name, icon, isActive } = data;
    
    if (id) {
      const updated = await db.expenseCategory.update({
        where: { id },
        data: { name, icon: icon || null, isActive: isActive !== undefined ? isActive : true }
      });
      
      await db.auditLog.create({
        data: {
          userId: user.id,
          action: 'UPDATED',
          entity: 'CATEGORY',
          entityId: id,
          details: `Updated category "${name}"`
        }
      });
      
      return NextResponse.json({ category: updated });
    } else {
      if (!name) {
        return NextResponse.json({ error: 'Category name is required' }, { status: 400 });
      }
      
      const created = await db.expenseCategory.create({
        data: { name, icon: icon || null, isActive: true }
      });
      
      await db.auditLog.create({
        data: {
          userId: user.id,
          action: 'CREATED',
          entity: 'CATEGORY',
          entityId: created.id,
          details: `Created category "${name}"`
        }
      });
      
      return NextResponse.json({ category: created }, { status: 201 });
    }
  } catch (error) {
    console.error('Create/update category error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
