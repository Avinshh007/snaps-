import { useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { ArrowLeft, LogOut, Menu, X } from 'lucide-react';
import { supabase } from '../client';
import logo from '../../assets/logo.png';
import { Workspace, type Section, type Role, nav } from './Workspace';
import { mediaRequest } from './media';
import './admin.css';

const messageFor = (failure: unknown) =>
  failure instanceof Error ? failure.message : 'Something went wrong. Please try again.';

export default function Admin() {
  const [session, setSession] = useState<Session | null | undefined>();
  const [role, setRole] = useState<Role | null | undefined>();
  const [authError, setAuthError] = useState('');
  const [notice, setNotice] = useState('');
  const [mode, setMode] = useState<'login' | 'reset' | 'recovery'>('login');
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [section, setSection] = useState<Section>('overview');
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') {
        setMode('recovery');
        setPassword('');
        setConfirmation('');
        setAuthError('');
        setNotice('');
      }
      setSession(next);
    });
    return () => subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    setRole(undefined);
    if (!supabase || !userId) return;
    let active = true;
    const client = supabase;
    async function refreshRole() {
      const { data, error } = await client.from('profiles').select('role,active').eq('id', userId).maybeSingle();
      if (!active) return;
      if (error) setAuthError('Could not check dashboard permissions. Refresh to try again.');
      setRole(data?.active && (data.role === 'owner' || data.role === 'content_editor') ? data.role : null);
    }
    void refreshRole();
    window.addEventListener('focus', refreshRole);
    return () => { active = false; window.removeEventListener('focus', refreshRole); };
  }, [userId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!supabase || busy) return;
    setBusy(true); setAuthError(''); setNotice('');
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw new Error('Could not sign in. Check your email and password, or request a reset.');
      } else if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: new URL('/admin', window.location.origin).href });
        if (error) throw new Error('Could not request a reset right now. Try again in a few minutes.');
        setNotice('If an account exists for that email, look for a password reset link in your inbox.');
        setMode('login');
      } else {
        if (!session) throw new Error('This reset link has expired. Request a new one.');
        if (password !== confirmation) throw new Error('The passwords do not match.');
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw new Error(error.message);
        setMode('login');
        setNotice('Your password has been updated.');
      }
      setPassword('');
      setConfirmation('');
    } catch (failure) { setAuthError(messageFor(failure)); }
    finally { setBusy(false); }
  }

  async function logout() {
    if (session?.access_token) await mediaRequest('preview', session.access_token, { clear: true }).catch(() => {});
    const { error } = (await supabase?.auth.signOut()) ?? {};
    if (error) setAuthError('Sign-out did not complete. Please try again.');
    else { setMode('login'); setSection('overview'); setAuthError(''); setNotice(''); }
  }

  const loading = supabase && (session === undefined || (session && role === undefined && mode !== 'recovery'));
  if (supabase && session && role && mode !== 'recovery') {
    return <div className="cms-shell">
      <a href="#cms-main" className="cms-skip">Skip to content</a>
      <aside className={menu ? 'cms-sidebar open' : 'cms-sidebar'}>
        <a className="cms-brand" href="/"><img src={logo} alt="Snap Stories" /><span>Management</span></a>
        <nav aria-label="Management sections">{nav.filter(item => !item.owner || role === 'owner').map(item =>
          <button key={item.id} type="button" aria-current={section === item.id ? 'page' : undefined} onClick={() => { setSection(item.id); setMenu(false); }}>{item.label}</button>
        )}</nav>
        <a className="cms-back" href="/"><ArrowLeft size={16}/> View website</a>
      </aside>
      <div className="cms-content">
        <header className="cms-header">
          <button type="button" className="cms-menu-toggle" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X/> : <Menu/>}</button>
          <span className="cms-account">{session.user.email} <small>{role === 'owner' ? 'Owner' : 'Content editor'}</small></span>
          <button type="button" className="cms-button" onClick={() => void logout()}><LogOut size={16}/> Sign out</button>
        </header>
        <main id="cms-main" className="cms-main">
          {authError && <p className="cms-error" role="alert">{authError}</p>}
          {notice && <p className="cms-success" role="status">{notice}</p>}
          <Workspace key={section} section={section} role={role} accessToken={session.access_token} userId={session.user.id} selectSection={setSection}/>
        </main>
      </div>
    </div>;
  }
  return <main className="cms-login">
    <div className="cms-panel">
      <a className="cms-brand" href="/"><img src={logo} alt="Snap Stories" /><span>Management</span></a>
      {!supabase ? <><h1>Dashboard unavailable</h1><p>The management service is not configured for this site.</p></> : loading ? <p role="status">Checking your session…</p> : <>
        <h1>{mode === 'recovery' ? 'Set a new password' : mode === 'reset' ? 'Reset your password' : 'Sign in'}</h1>
        {notice && <p className="cms-success" role="status">{notice}</p>}
        {authError && <p className="cms-error" role="alert">{authError}</p>}
        {session && !role && mode !== 'recovery' ? <>
          <p>This account does not have access to Snap Stories management. Ask the site owner to grant access.</p>
          <button type="button" className="cms-button" onClick={() => void logout()}>Sign out</button>
        </> : <form className="cms-form" onSubmit={event => void submit(event)}>
          {mode !== 'recovery' && <label>Email address<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>}
          {mode !== 'reset' && <label>{mode === 'recovery' ? 'New password' : 'Password'}<input type="password" autoComplete={mode === 'recovery' ? 'new-password' : 'current-password'} value={password} minLength={mode === 'recovery' ? 12 : undefined} onChange={e => setPassword(e.target.value)} required /></label>}
          {mode === 'recovery' && <label>Confirm password<input type="password" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)} required /></label>}
          <button className="cms-button primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'recovery' ? 'Save password' : mode === 'reset' ? 'Send reset link' : 'Sign in'}</button>
          {(mode !== 'recovery' || !session) && <button type="button" className="cms-link" onClick={() => { setMode(mode === 'reset' ? 'login' : 'reset'); setAuthError(''); setNotice(''); }}>{mode === 'reset' ? 'Back to sign in' : 'Forgot password?'}</button>}
        </form>}
      </>}
      <a className="cms-back" href="/"><ArrowLeft size={16}/> Back to website</a>
    </div>
  </main>;
}
