'use client';

import { useEffect, useRef } from 'react';
import Wordmark from './Wordmark';
import { workspacePages, PAGE_LABELS } from '@/lib/client/business';

const NAV_ICONS = {
  meetings:<><rect x="2" y="5" width="13" height="14" rx="3"/><path d="m15 10 7-4v12l-7-4z"/></>,
  appointments: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4m-9 7h3m3 0h3"/></>,
  overview: <path d="M4 11.2 12 4l8 7.2V20a1 1 0 0 1-1 1h-5.2v-6.2H10.2V21H5a1 1 0 0 1-1-1z" />,
  sales: <><path d="M4 16.5 9.2 11l3.4 3.3L20 7" /><path d="M14.2 7H20v5.8" /></>,
  tasks: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="m8 12 2.6 2.6L16.4 9" /></>,
  clients: <><circle cx="9" cy="8" r="3" /><path d="M4 19c0-2.6 2.2-4.7 5-4.7s5 2.1 5 4.7" /><circle cx="16.4" cy="8.4" r="2.3" /><path d="M16.2 14.4c2.2.4 3.8 2.2 3.8 4.6" /></>,
  packages:<path d="M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10"/>,
  billing: <><path d="M7 3.8h10a1.6 1.6 0 0 1 1.6 1.6V20L17 18l-2 2-2-2-2 2-2-2-2 2V5.4A1.6 1.6 0 0 1 7 3.8z" /><path d="M9.2 8.5h5.6M9.2 12h5.6M9.2 15.4h3.4" /></>,
  finance: <><circle cx="12" cy="12" r="8.2" /><path d="M9.2 8.4h5.2M9.2 12h5.2M12.2 8.4v7.4M9.4 15.8h3.4" /></>,
  collection: <><circle cx="12" cy="12" r="8.2" /><path d="M12 7.4v5l3.2 1.8" /></>,
  team: <><circle cx="8.2" cy="8.2" r="2.4" /><circle cx="15.8" cy="8.2" r="2.4" /><path d="M3.8 18.6c.3-2.4 2.3-4.2 4.4-4.2s4.1 1.8 4.4 4.2M11.4 18.6c.3-2.4 2.3-4.2 4.4-4.2s4.1 1.8 4.4 4.2" /></>,
};

export default function Shell({ web, user, page, setPage, saving, theme, setTheme, onLogout, onSecurity, data, onBackup, children }) {
  const pages = [...workspacePages(user.role,web)];
  const profile = useRef(null);

  function closeProfile() {
    profile.current.open = false;
  }

  useEffect(() => {
    function dismiss(event) {
      if (!profile.current?.open) return;
      if (event.type === 'keydown') {
        if (event.key !== 'Escape') return;
        profile.current.querySelector('summary').focus();
      } else if (profile.current.contains(event.target)) return;
      closeProfile();
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', dismiss);
    };
  }, []);

  useEffect(() => {
    const roleClass = `vlos-${user.role}-role`;
    document.body.dataset.theme = theme;
    document.body.classList.add('v68-ui', roleClass);
    return () => document.body.classList.remove(roleClass);
  }, [theme, user.role]);

  return (
    <div className="app-shell" id="vl-workspace">
      <aside id="crm-header" className="vl-rail">
        <div className="vl-rail-inner">
          <button className="vl-home" onClick={() => setPage(pages[0])} aria-label="Visitinglink home">
            <Wordmark web={web} />
          </button>
          <nav className="vl-sections" aria-label="Primary navigation">
            {pages.map(item => (
              <button type="button" key={item} data-page={item} aria-current={page === item ? "page" : undefined} className={page === item ? 'active' : ''} onClick={() => setPage(item)}>
                <svg className="vl-nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{NAV_ICONS[item]}</svg>
                <span>{PAGE_LABELS[item]}</span>
              </button>
            ))}
          </nav>
          <details ref={profile} className="crm-profile-menu">
            <summary>
              <span className="vl-identity"><strong>{user.name}</strong>{user.username && user.username !== user.memberId && <small>@{user.username}</small>}</span>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m2 4 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            </summary>
            <div className="crm-profile-options" onClick={event => {
              if (event.target.closest('button')) closeProfile();
            }}>
              <div className="crm-profile-status">
                <strong>{{admin: 'Super Admin', subadmin: 'Basic Admin', sales: 'Sales', team: data.team?.find(m=>m.id===user.memberId)?.role||'Developer', teamlead: 'Manager'}[user.role]}</strong>
                <span className={saving ? 'vl-sync-state saving' : 'vl-sync-state'}><i />{saving ? 'Saving…' : 'Saved'}</span>
              </div>
              <button type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
              {user.role === 'admin' && <>
                <button type="button" onClick={()=>onBackup(false)}>Backup</button>
                <button type="button" onClick={()=>onBackup(true)}>Restore</button>
                <button type="button" onClick={onSecurity}>Security</button>
                
              </>}
              <button type="button" className="crm-signout" onClick={onLogout}>Logout</button>
            </div>
          </details>
        </div>
      </aside>
      <main className="wrap">{children}</main>
    </div>
  );
}
