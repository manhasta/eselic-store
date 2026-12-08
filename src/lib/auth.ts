import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { prisma } from './prisma';
import { UserRole } from '@prisma/client';

const SESSION_COOKIE = 'eselic_session';
const CART_COOKIE = 'eselic_cart_token';

function getSecretKey() {
  const secret = process.env.AUTH_SECRET || 'eselic-local-dev-secret-change-in-production-32chars';
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  userId: string;
  email: string;
  role: UserRole;
  name?: string | null;
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return {
      userId: String(payload.userId),
      email: String(payload.email),
      role: payload.role as UserRole,
      name: payload.name ? String(payload.name) : null,
    };
  } catch {
    return null;
  }
}

const isHttpsApp = (process.env.NEXT_PUBLIC_APP_URL || '').startsWith('https://');

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await createSessionToken(payload);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsApp,
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function getCurrentUser() {
  const session = await getCurrentSession();
  if (!session) return null;
  return prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, name: true, phone: true, role: true },
  });
}

export async function requireAdmin() {
  const session = await getCurrentSession();
  if (!session || session.role === UserRole.CUSTOMER) {
    return null;
  }
  return session;
}

export async function getOrCreateCartToken(): Promise<string> {
  const store = await cookies();
  let token = store.get(CART_COOKIE)?.value;
  if (!token) {
    token = crypto.randomUUID();
    store.set(CART_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttpsApp,
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return token;
}

export async function getExistingCartToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(CART_COOKIE)?.value ?? null;
}
