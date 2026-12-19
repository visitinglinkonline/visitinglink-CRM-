import { Avatar } from './ui';

export function Tabs({ label, options, value, onChange }) {
  return <div className="desk-tabs" role="group" aria-label={label}>
    {options.map(([key, text, count]) => (
      <button type="button" key={key} aria-pressed={value === key} onClick={() => onChange(key)}>
        {text}{count != null && <span>{count}</span>}
      </button>
    ))}
  </div>;
}

export function Person({ member }) {
  if (!member) return null;
  return <span className="desk-person">
    <Avatar name={member.name} src={member.avatar} />
    <span>{member.name}</span>
  </span>;
}

export function Stats({ rows }) {
  return <dl className="desk-stats">
    {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>;
}

export function Board({ groups, children, empty }) {
  const visible = groups.filter(group => group.items.length);
  if (!visible.length) return <div className="desk-empty">{empty}</div>;
  return <div className="desk-board">
    {visible.map(({ key, label, items, tone }) => (
      <section key={key} className="desk-lane" data-tone={tone}>
        <div className="desk-heading"><b>{items.length}</b><h2>{label}</h2></div>
        <div className="desk-cards">{items.map(children)}</div>
      </section>
    ))}
  </div>;
}
