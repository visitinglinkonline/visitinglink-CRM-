import 'server-only';
import {accessFailure} from '../accessFailure.js';
import {appAccess} from '../../apps.js';

import { bodyOf, json } from '@/lib/server/http';
import {
  clearSessionCookie,
  createSession,
  hashPin,
  readSession,
  sessionCookie,
  bumpSessions,
  setAdminPassword,
  verifyAdminPassword
} from '@/lib/server/auth';

import {
  logActivity,
  readState
} from '@/lib/server/db';

import {
  cleanState,
  memberRole
} from '@/lib/server/state';


export async function GET(request) {
  try {
    const url = new URL(request.url);

    if (url.searchParams.get('members') === '1') {
      const record = await readState();
      const state = cleanState(record.payload);

      return json({
        members: state.team
          .filter(member => member.active !== false)
          .map(member => ({
            id: member.id, name: member.name, role: member.role,
            accessRole: memberRole(member)
          }))
      });
    }

    if (url.searchParams.get('me') === '1') {
      const user = await readSession(request);

      return user
        ? json({ authenticated: true, user })
        : json({ authenticated: false });
    }

    return json({ error: 'Method not allowed' }, 405);

  } catch (error) {
    return accessFailure(error,'auth.read');
  }
}

export async function POST(request) {
  try {
    const body = await bodyOf(request);

    // LOGOUT
    if (body.action === 'logout') {
      const user = await readSession(request);

      if (user) {
        await logActivity('logout', user.name, {
          role: user.role
        });
      }

      return json(
        { ok: true },
        200,
        { 'set-cookie': clearSessionCookie() }
      );
    }

    if (body.action === 'changePassword') {
      const owner = await readSession(request);
      if (owner?.role !== 'admin' || owner.memberId) return json({ error: 'Super Admin required' }, 403);
      if (typeof body.currentPassword !== 'string' || !await verifyAdminPassword(body.currentPassword)) {
        return json({ error: 'Incorrect current password' }, 403);
      }
      if (typeof body.newPassword !== 'string' || body.newPassword.trim().length < 8) {
        return json({ error: 'Use at least 8 characters' }, 400);
      }
      await setAdminPassword(body.newPassword, owner.name);
      const user = { role: 'admin', name: owner.name, username: owner.username };
      const token = await createSession(user);
      return json({ ok: true, user }, 200, { 'set-cookie': sessionCookie(token) });
    }

    // LOGOUT OTHER DEVICES
    if (body.action === 'massLogout') {
      const user = await readSession(request);

      if (user?.role !== 'admin') {
        return json(
          { error: 'Only Admin can sign everyone out' },
          403
        );
      }

      await bumpSessions(user.name);

      const token = await createSession({
        role: 'admin',
        name: user.name, username: user.username
      });

      await logActivity('sessions_revoked', user.name, {
        role: user.role
      });

      return json(
        { ok: true, user },
        200,
        { 'set-cookie': sessionCookie(token) }
      );
    }

    // OWNER ADMIN LOGIN - ENV PASSWORD
    if (body.role === 'admin' && !body.memberId) {
      const username = String(process.env.ADMIN_USERNAME || '').trim().toLowerCase();
      if (!process.env.SESSION_SECRET?.trim()) return accessFailure(new Error('SESSION_SECRET is missing'),'auth.config');
      if (!username) {
        return json({error:'Admin login is not configured. Check server settings.'},503);
      }
      if (typeof body.username !== 'string' || body.username.trim().toLowerCase() !== username ||
          typeof body.password !== 'string' || !await verifyAdminPassword(body.password)) {
        return json({
          error: 'Incorrect username or password'
        }, 401);
      }

      const user = {
        role: 'admin',
        username, name: process.env.ADMIN_NAME || 'Super Admin'
      };

      const token = await createSession(user);

      await logActivity('login', user.name, {
        role: user.role
      });

      return json(
        { ok: true, user },
        200,
        { 'set-cookie': sessionCookie(token) }
      );
    }

    // FULL ADMIN / SUB ADMIN / SALES / MANAGER / TEAM
    if (
      (body.memberId || (typeof body.username === 'string' && body.username.trim())) &&
      ['subadmin', 'sales', 'teamlead', 'team']
        .includes(body.role)
    ) {
      const record = await readState();

      const member = cleanState(record.payload)
        .team.find(item =>
          (body.memberId ? item.id === body.memberId :
            String(item.username || '').trim().toLowerCase() === body.username.trim().toLowerCase()) &&
          item.active !== false
        );

      if (!member) {
        return json({
          error: 'Team member not found'
        }, 404);
      }

      if (!member.pinHash) {
        return json({
          error: 'Admin has not set a login PIN for this member'
        }, 403);
      }

      if (member.pinHash !== hashPin(body.pin)) {
        return json({
          error: 'Invalid login PIN'
        }, 401);
      }

      const role = memberRole(member);

      if(role==='team'&&body.loginType&&body.loginType!==(member.role==='Graphic Designer'?'designer':'team')){
        return json({error:'Choose the correct login category for this account.'},403);
      }
      if (role !== body.role) {
        return json({
          error: `Choose the ${role} login for this member`
        }, 403);
      }

      const user = {
        role,
        memberId: member.id,apps:appAccess(member),
        name: member.name, username: member.username || member.id
      };

      const token = await createSession(user);

      await logActivity('login', user.name, {
        role,
        memberId: member.id
      });

      return json(
        { ok: true, user },
        200,
        { 'set-cookie': sessionCookie(token) }
      );
    }

    return json({
      error: 'Choose a valid login role'
    }, 400);

  } catch (error) {
    return accessFailure(error,'auth.submit');
  }
}
