export const personId = user => user.memberId || 'admin';
export const managesTasks = user => ['admin','subadmin','teamlead'].includes(user.role);
export const canUseTask = (task,user) => {
  const id=personId(user);
  return managesTasks(user) || task.createdById===id || task.assignee===id || task.assignees?.includes(id);
};
export function activeIds(state,values,exclude) {
  if (!Array.isArray(values)) return null;
  const active = new Set(['admin', ...state.team.filter(m=>m.active!==false).map(m=>m.id)]);
  if (values.some(id=>typeof id!=='string'||!id||!active.has(id))) return null;
  return [...new Set(values)].filter(id=>id!==exclude);
}
// Legacy team broadcasts have no attendee list. Ordinary appointments still default to host only.
export const broadcast = p => p.kind==='meeting' && !Array.isArray(p.attendees);
export const includesPerson = (p,id) => broadcast(p)||p.host===id||p.attendees?.includes(id);
export const canReadPost = (p,user) => user.role==='admin'||p.kind==='announcement'||includesPerson(p,personId(user));
const start = v => Date.parse(v.date+'T'+v.time+':00+05:30');
export function overlaps(a,b) {
  if (b.status==='Cancelled'||b.status==='Completed') return false;
  if (!(start(a)<start(b)+Number(b.duration||30)*60000&&start(b)<start(a)+Number(a.duration||30)*60000)) return false;
  return broadcast(a)||includesPerson(b,a.host)||(Array.isArray(a.attendees)&&a.attendees.some(id=>includesPerson(b,id)));
}
