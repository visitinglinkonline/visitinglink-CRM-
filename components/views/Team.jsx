'use client';

import { useEffect, useState } from 'react';
import {appAccess} from '@/lib/apps';
import { Board, Stats, Tabs } from '../Board';
import MemberInfo from '../MemberInfo';
import { api } from '@/lib/client/api';
import { sha256, uid } from '@/lib/client/business';
import { Avatar, Button, Empty, Field, Modal } from '../ui';

export function TeamEditor({ member, onClose, onSave, onDelete, onUpload }) {
  const [form, setForm] = useState({ name: '', role: 'Developer', accessRole: 'team', email: '', pin: '', avatar: '', active: true, assignedLeadIds: [], phoneRevealLimit: 25, ...(member || {}), ...(member?.accessRole === 'admin' ? { accessRole: 'subadmin' } : {}) });
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const selectedIds = Array.isArray(form.assignedLeadIds) ? form.assignedLeadIds : [];
  async function submit() { if (!form.name.trim() || (!member && !form.pin.trim())) return setError('Enter a name and login PIN.'); const pinHash = form.pin.trim() ? await sha256(form.pin.trim()) : ''; const { pin, ...safeForm } = form; onSave({ ...safeForm,apps:appAccess(form),webAccess:true, id: form.id || uid('member'), name: form.name.trim(), pinHash, hasPin: Boolean(pinHash || form.hasPin), active: true, assignedLeadIds: [...new Set(selectedIds)], phoneRevealLimit: Math.min(200, Math.max(1, Number(form.phoneRevealLimit || 25))) }); }
  async function upload(event) { const file = event.target.files?.[0]; if (!file) return; setUploading(true); try { setError(''); set('avatar', await onUpload(file)); } catch (failure) { setError(failure.message); } finally { setUploading(false); } }
  return <Modal title={member ? 'Edit team member' : 'Add team member'} subtitle="Role, software access and secure PIN" onClose={onClose} wide footer={<><div>{member && <Button variant="danger" onClick={() => onDelete(member)}>Delete</Button>}</div><div><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={uploading} onClick={submit}>Save member</Button></div></>}><div className="form form-grid"><Field label="Full name"><input value={form.name} onChange={event => set('name', event.target.value)} autoFocus /></Field><Field label="Username (optional)" hint="A unique username lets this member sign in by typing it or selecting their name.">
      <input autoComplete="off" value={form.username || ''} onChange={event => set('username', event.target.value.trim())} />
    </Field><Field label="Work role"><select value={form.role} onChange={event => {
      const role = event.target.value;
      setForm(current => ({ ...current, role, accessRole: { Developer: 'team','Graphic Designer':'team','Website Designer':'team','Project Manager':'teamlead', 'Sales Executive': 'sales' }[role] || current.accessRole }));
    }}><option>Graphic Designer</option><option>Website Designer</option><option>Developer</option><option>Digital Marketer</option><option>Sales Executive</option><option>Project Manager</option><option>Operations</option></select></Field><Field label="Email"><input type="email" value={form.email} onChange={event => set('email', event.target.value)} /></Field><Field label="Phone"><input type="tel" value={form.phone || ''} onChange={event => set('phone', event.target.value)} /></Field>
    <Field label="Department"><input value={form.department || ''} onChange={event => set('department', event.target.value)} /></Field>
    <Field label="Software access"><select value={form.role==='Graphic Designer'&&form.accessRole==='team'?'designer':form.accessRole} onChange={event => {
      const accessRole = event.target.value;
      if(accessRole==='designer'){setForm(current=>({...current,role:'Graphic Designer',accessRole:'team'}));return}
      setForm(current => ({ ...current, accessRole, role: { sales: 'Sales Executive', team: 'Developer', teamlead: 'Project Manager', subadmin: 'Operations' }[accessRole] }));
    }}><option value="designer">Graphic Designer · assigned tasks &amp; corrections</option><option value="team">Developer · assigned tasks</option><option value="teamlead">Manager · all tasks</option><option value="sales">Sales · assigned leads</option><option value="subadmin">Basic Admin · Web operations</option></select></Field>
    <Field label={member ? 'New PIN (optional)' : 'Login PIN'} wide hint={member ? 'Leave blank to keep the current PIN.' : 'Use a PIN the member can remember.'}><input type="password" inputMode="numeric" value={form.pin} onChange={event => set('pin', event.target.value)} /></Field><Field label="Profile photo" wide><div className="photo-picker"><Avatar name={form.name} src={form.avatar} /><label className="button">{uploading ? 'Uploading…' : 'Choose image'}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={upload} disabled={uploading} /></label>{form.avatar && <Button onClick={() => set('avatar', '')}>Remove</Button>}</div></Field></div>{form.accessRole === 'sales' && <section className="sales-account-settings"><div><span>Sales security</span><h3>Lead assignment happens from Sales</h3><p>Use the Assign to dropdown beside each lead. That lead will appear automatically in this person's login.</p></div><label>Daily phone-number reveal limit<input type="number" min="1" max="200" value={form.phoneRevealLimit} onChange={event => set('phoneRevealLimit', event.target.value)} /></label><strong>{selectedIds.length} leads currently assigned</strong></section>}{error && <p role="alert">{error}</p>}</Modal>;
}

export default function Team({ orders, data, onEdit, onDelete, openNew }) {
  const [role, setRole] = useState('all');
  const [query, setQuery] = useState('');
  const groups = [
    ['sales', 'Sales', 'plum'], ['team', 'Developers', 'teal'], ['designer','Graphic Designers','plum'],
    ['subadmin', 'Admins', 'indigo'], ['teamlead', 'Managers', 'ochre'],
  ].map(([key, label, tone]) => ({
    key, label, tone,
    items: data.team.filter(member => {
      const access = member.role==='Graphic Designer'&&member.accessRole==='team'?'designer':member.accessRole === 'admin' ? 'subadmin' : member.accessRole || 'team';
      return access === key && [member.name, member.role, member.email, member.phone, member.department]
        .join(' ').toLowerCase().includes(query.trim().toLowerCase());
    }),
  }));
  const [activity, setActivity] = useState([]);
  const [activityError, setActivityError] = useState('');
  async function loadActivity() { try { const result = await api('/api/activity?limit=300'); setActivity((result.activity || []).filter(item => String(item.action || '').startsWith('lead_phone_')).slice(0, 30)); setActivityError(''); } catch (error) { setActivityError(error.message); } }
  useEffect(() => { loadActivity(); }, []);
  const actionLabel = action => ({ lead_phone_reveal: 'Viewed number', lead_phone_copy: 'Copied number', lead_phone_call: 'Opened call', lead_phone_whatsapp: 'Opened WhatsApp' }[action] || action);
  return <section className="page active" id="team"><div className="softwarebar"><div className="v68-page-heading"><span>People, permissions and security</span><h1>Team</h1></div><div className="actions"><button className="btn dark" type="button" onClick={openNew}>Add member</button></div></div>
    <div className="desk-toolbar">
      <Tabs label="Team role" value={role} onChange={setRole}
        options={[[ 'all', 'All team' ], ...groups.map(group => [group.key, group.label, group.items.length])]} />
      <input type="search" placeholder="Search team" aria-label="Search team" value={query} onChange={e => setQuery(e.target.value)} />
    </div>
    <Board groups={groups.filter(group => role === 'all' || role === group.key)} empty="No team members in this view.">
      {member => {
        const tasks = data.tasks.filter(task => task.assignee === member.id || task.assignees?.includes(member.id));
        const open = tasks.filter(task => task.status !== 'Completed');
        const late = open.filter(task => task.due && task.due < new Date().toISOString().slice(0,10));
        const stats = member.accessRole === 'sales'
          ? [['Daily limit', member.phoneRevealLimit ?? 25], ['PIN', member.hasPin ? 'On' : 'Off']]
          : [['Assigned', tasks.length], ['Open', open.length], ['Late', late.length]];
        return <article className="desk-card staff-profile" key={member.id}>
          <div className="staff-heading">
            <Avatar name={member.name} src={member.avatar} />
            <div>
              <h3>{member.name}</h3>
              <p>{member.role || member.department || 'Team member'}</p>
              {member.active === false && <span className="desk-tag">Inactive</span>}
            </div>
            <MemberInfo member={member} orders={orders} tasks={tasks} />
          </div>
          <Stats rows={stats} />
          <div className="desk-actions">
            <button onClick={() => onEdit(member)}>Edit profile</button>
            <button className="desk-delete" onClick={() => onDelete(member)}>Delete</button>
          </div>
        </article>;
      }}
    </Board>
    <section className="sales-audit"><div className="sales-audit-head"><div><span>Security audit</span><h2>Sales number access</h2></div><button className="btn" type="button" onClick={loadActivity}>Refresh log</button></div>{activityError ? <Empty>{activityError}</Empty> : activity.length ? <div className="sales-audit-list">{activity.map((item, index) => <div key={item._id || `${item.createdAt}-${index}`}><span className="sales-audit-icon">{item.action === 'lead_phone_whatsapp' ? 'W' : item.action === 'lead_phone_call' ? 'C' : item.action === 'lead_phone_copy' ? 'D' : 'V'}</span><span><b>{item.editor}</b><small>{actionLabel(item.action)} · {item.detail?.leadName || 'Lead'} · •••• {item.detail?.phoneLast4 || ''}</small></span><time>{item.createdAt ? new Date(item.createdAt).toLocaleString('en-IN') : ''}</time></div>)}</div> : <Empty>No sales number has been opened yet.</Empty>}</section></section>;
}
