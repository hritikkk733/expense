import { cookies } from 'next/headers';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: string;
  department: string;
  managerId: string | null;
}

export interface HardcodedUser extends SessionUser {
  password: string;
}

// Hardcoded users - no database required for authentication
export const HARDCODED_USERS: HardcodedUser[] = [
  {
    id: 'user-1',
    email: 'employee@company.com',
    name: 'Ravi Patel',
    role: 'EMPLOYEE',
    department: 'Engineering',
    managerId: 'user-2',
    password: 'password123'
  },
  {
    id: 'user-2',
    email: 'manager@company.com',
    name: 'Anita Desai',
    role: 'MANAGER',
    department: 'Engineering',
    managerId: 'user-3',
    password: 'password123'
  },
  {
    id: 'user-3',
    email: 'srmanager@company.com',
    name: 'Rajesh Kumar',
    role: 'SENIOR_MANAGER',
    department: 'Operations',
    managerId: null,
    password: 'password123'
  },
  {
    id: 'user-4',
    email: 'finance@company.com',
    name: 'Priya Sharma',
    role: 'FINANCE',
    department: 'Finance',
    managerId: null,
    password: 'password123'
  },
  {
    id: 'user-5',
    email: 'ithead@company.com',
    name: 'Vikram Rao',
    role: 'IT_HEAD',
    department: 'IT',
    managerId: null,
    password: 'password123'
  },
  {
    id: 'user-6',
    email: 'hr@company.com',
    name: 'Sunita Joshi',
    role: 'HR',
    department: 'HR',
    managerId: null,
    password: 'password123'
  }
];

const USER_MAP = new Map<string, HardcodedUser>();
for (const user of HARDCODED_USERS) {
  USER_MAP.set(user.id, user);
  USER_MAP.set(user.email.toLowerCase(), user);
}

export function getHardcodedUserById(id: string): HardcodedUser | undefined {
  return USER_MAP.get(id);
}

export function getHardcodedUserByEmail(email: string): HardcodedUser | undefined {
  return USER_MAP.get(email.toLowerCase());
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('expense_session');
  
  if (!sessionCookie?.value) return null;
  
  try {
    const session = JSON.parse(atob(sessionCookie.value)) as SessionUser;
    
    // Verify user exists in hardcoded list
    const user = getHardcodedUserById(session.id);
    if (!user) return null;
    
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
