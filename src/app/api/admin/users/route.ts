import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession, isAdmin } from '@/lib/auth';

// GET /api/admin/users
export async function GET() {
  try {
    const user = await getSession();
    if (!user || !isAdmin(user)) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    
    const users = await db.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        department: true,
        isActive: true,
        managerId: true,
        manager: { select: { id: true, name: true } },
        createdAt: true
      },
      orderBy: { name: 'asc' }
    });
    
    return NextResponse.json({ users });
  } catch (error) {
    console.error('Get users error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/admin/users - Create or update user
export async function POST(request: NextRequest) {
  try {
    const user = await getSession();
    if (!user || !isAdmin(user)) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    
    const data = await request.json();
    const { id, name, email, role, department, managerId, isActive, password } = data;
    
    if (id) {
      // Update existing user
      const updateData: Record<string, unknown> = {
        name,
        role,
        department,
        managerId: managerId || null,
        isActive
      };
      
      if (email) updateData.email = email;
      if (password) updateData.password = `hashed:${password}`;
      
      const updated = await db.user.update({
        where: { id },
        data: updateData
      });
      
      // Audit log
      await db.auditLog.create({
        data: {
          userId: user.id,
          action: 'UPDATED',
          entity: 'USER',
          entityId: id,
          details: `Updated user "${name}" (${role})`
        }
      });
      
      return NextResponse.json({ user: updated });
    } else {
      // Create new user
      if (!name || !email || !role || !password) {
        return NextResponse.json({ error: 'Name, email, role, and password are required' }, { status: 400 });
      }
      
      const created = await db.user.create({
        data: {
          name,
          email,
          role,
          department: department || 'General',
          managerId: managerId || null,
          password: `hashed:${password}`,
          isActive: isActive !== undefined ? isActive : true
        }
      });
      
      // Audit log
      await db.auditLog.create({
        data: {
          userId: user.id,
          action: 'CREATED',
          entity: 'USER',
          entityId: created.id,
          details: `Created user "${name}" (${role})`
        }
      });
      
      return NextResponse.json({ user: created }, { status: 201 });
    }
  } catch (error) {
    console.error('Create/update user error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
