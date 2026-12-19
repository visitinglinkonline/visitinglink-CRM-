'use client';

import { useState } from 'react';
import { Avatar, Button, Modal } from './ui';

export default function MemberInfo({ member, orders = [], tasks = [] }) {
  const [open, setOpen] = useState(false);
  if (!member) return null;
  const assigned = tasks.filter(task => task.assignee === member.id || task.assignees?.includes(member.id));
  const role = member.accessRole || member.role;
  const designation = member.title || member.role;
  return <>
    <button className="crm-info" type="button" aria-label={'View profile of ' + member.name}
      title={'View ' + member.name} onClick={() => setOpen(true)}>ⓘ</button>
    {open && <Modal title={member.name} subtitle={designation} onClose={() => setOpen(false)}
      footer={<Button onClick={() => setOpen(false)}>Close</Button>}>
      <div className="crm-profile"><Avatar name={member.name} src={member.avatar} />
        <dl className="crm-details">
          <dt>Access</dt><dd>{{ sales: 'Sales', team: 'Developer', subadmin: 'Basic Admin', teamlead: 'Manager', admin: 'Basic Admin' }[role]}</dd>
          {member.username && <><dt>Username</dt><dd>{member.username}</dd></>}
          <dt>Department</dt><dd>{member.department || '—'}</dd>
          <dt>Phone</dt><dd>{member.phone || '—'}</dd>
          <dt>Email</dt><dd>{member.email || '—'}</dd>
        </dl>
      </div>
      {!!assigned.length && <><h4>Assigned tasks</h4>{assigned.map(task => <p key={task.id}>{task.name} · {task.status}</p>)}</>}
    </Modal>}
  </>;
}
