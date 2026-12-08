import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';
import { getSession } from '@/lib/session';
import { ROLE_PERMISSIONS } from '@/lib/roles';

const SESSION_COOKIE = 'ss_session';
const SESSION_MAX_AGE = 60 * 60 * 8;

async function currentUser() {
  const session = await getSession();
  if (!session?.id && !session?.username) return null;
  await dbConnect();
  if (session.id) {
    try {
      const byId = await User.findById(session.id);
      if (byId) return byId;
    } catch {}
  }
  return User.findOne({ username: session.username });
}

const safe = (u) => ({
  id: u._id.toString(),
  username: u.username,
  displayName: u.displayName,
  role: u.role,
  initials: u.initials,
});

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });
  return NextResponse.json({ user: safe(user) });
}

export async function PATCH(request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 });

  const body = await request.json();
  const changingLogin = Boolean(body.username || body.newPassword);
  if (changingLogin) {
    if (!body.currentPassword) {
      return NextResponse.json({ error: 'Current password is required.' }, { status: 400 });
    }
    const ok = await bcrypt.compare(body.currentPassword, user.passwordHash);
    if (!ok) return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
  }

  if (body.displayName !== undefined) {
    if (!body.displayName.trim()) return NextResponse.json({ error: 'Name cannot be empty.' }, { status: 400 });
    user.displayName = body.displayName.trim();
  }

  if (body.username) {
    const username = body.username.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,}$/.test(username)) {
      return NextResponse.json({ error: 'Username must be at least 3 characters (letters, numbers, dot, dash, underscore).' }, { status: 400 });
    }
    const taken = await User.findOne({ username, _id: { $ne: user._id } });
    if (taken) return NextResponse.json({ error: 'That username is already taken.' }, { status: 400 });
    user.username = username;
  }

  if (body.newPassword) {
    if (String(body.newPassword).length < 6) {
      return NextResponse.json({ error: 'New password must be at least 6 characters.' }, { status: 400 });
    }
    user.passwordHash = await bcrypt.hash(String(body.newPassword), 10);
  }

  user.initials = user.displayName
    .split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  await user.save();

  const sessionPayload = {
    id: user._id.toString(),
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    initials: user.initials,
    permissions: ROLE_PERMISSIONS[user.role] || [],
    loginTime: Date.now(),
  };
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, JSON.stringify(sessionPayload), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_MAX_AGE,
    path: '/',
  });

  return NextResponse.json({ success: true, user: sessionPayload, credentialsChanged: Boolean(body.username || body.newPassword) });
}
