import { cookies } from 'next/headers';
import { db } from '@/lib/db';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: string;
  department: string;
  managerId: string | null;
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('expense_session');
  
  if (!sessionCookie?.value) return null;
  
  try {
    const session = JSON.parse(atob(sessionCookie.value)) as SessionUser;
    
    // Verify user still exists and is active
    const user = await db.user.findUnique({
      where: { id: session.id },
      select: { id: true, email: true, name: true, role: true, department: true, managerId: true, isActive: true }
    });
    
    if (!user || !user.isActive) return null;
    
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      department: user.department,
      managerId: user.managerId
    };
  } catch {
    return null;
  }
}

export function createSessionCookie(user: SessionUser): string {
  return btoa(JSON.stringify(user));
}

export function hasRole(user: SessionUser, roles: string[]): boolean {
  return roles.includes(user.role);
}

export function isApprover(user: SessionUser): boolean {
  return ['MANAGER', 'SENIOR_MANAGER', 'FINANCE', 'IT_HEAD', 'HR'].includes(user.role);
}

export function isAdmin(user: SessionUser): boolean {
  return user.role === 'FINANCE';
}
