import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { createSessionCookie } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();
    
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }
    
    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true, role: true, department: true, managerId: true, isActive: true, password: true }
    });
    
    if (!user || !user.isActive) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }
    
    // Simple password check for demo (password stored as "hashed:password123")
    const expectedPassword = `hashed:${password}`;
    if (user.password !== expectedPassword) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }
    
    const sessionData = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      department: user.department,
      managerId: user.managerId
    };
    
    const response = NextResponse.json({ user: sessionData });
    response.cookies.set('expense_session', createSessionCookie(sessionData), {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/'
    });
    
    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
