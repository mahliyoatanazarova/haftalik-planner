'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api, logout, save } from './api';

type Task = { id: string; title: string; date: string; done: boolean };
type Habit = { id: string; name: string; doneDates: string[] };
const DAYS = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'];
const SHORT = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const percent = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

function Ring({ value }: { value: number }) {
  return <div className="ring" style={{ '--p': value } as React.CSSProperties}><span>{value}%</span></div>;
}

function Add({ label, onAdd }: { label: string; onAdd: (v: string) => void }) {
  const [v, setV] = useState('');
  return (
    <form className="add" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(''); } }}>
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder={label} aria-label={label} maxLength={60} />
      <button aria-label="Qo‘shish">+</button>
    </form>
  );
}

function Auth({ done }: { done: () => void }) {
  const [isNew, setNew] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try { save(await api('auth/' + (isNew ? 'register' : 'login'), 'POST', body)); done(); }
    catch (err) { setError((err as Error).message); }
  }
  return (
    <form className="auth" onSubmit={submit}>
      <h1>Haftalik planner</h1>
      <input name="email" type="email" placeholder="Email" required />
      <input name="password" type="password" placeholder="Parol (kamida 8 belgi)" minLength={8} required />
      <button>{isNew ? 'Ro‘yxatdan o‘tish' : 'Kirish'}</button>
      <button type="button" onClick={() => setNew(!isNew)}>{isNew ? 'Akkauntim bor' : 'Yangi akkaunt ochish'}</button>
      <p className="err" role="alert">{error}</p>
    </form>
  );
}

export default function Page() {
  const [ready, setReady] = useState(false);
  const [logged, setLogged] = useState(false);
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<{ tasks: Task[]; habits: Habit[] }>({ tasks: [], habits: [] });
  const [error, setError] = useState('');

  const now = new Date();
  const dates = DAYS.map((_, i) => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + i + offset * 7)));
  const [from, to] = [dates[0], dates[6]];

  const load = useCallback(() => api(`week?from=${from}&to=${to}`).then(setData).catch((e) => setError(e.message)), [from, to]);
  useEffect(() => { setLogged(!!localStorage.getItem('access')); setReady(true); }, []);
  useEffect(() => { if (logged) load(); }, [logged, load]);

  const run = (path: string, method: string, body?: unknown) =>
    api(path, method, body).then(() => { setError(''); return load(); }).catch((e) => setError(e.message));

  if (!ready) return null;
  if (!logged) return <Auth done={() => setLogged(true)} />;

  const { tasks, habits } = data;
  const completed = tasks.filter((t) => t.done).length;
  const perDay = dates.map((d) => habits.filter((h) => h.doneDates.includes(d)).length);

  return (
    <main>
      <header>
        <h1>Haftalik planner</h1>
        <div className="nav">
          <button onClick={() => setOffset(offset - 1)}>Oldingi hafta</button>
          <button onClick={() => setOffset(0)}>Shu hafta</button>
          <button onClick={() => setOffset(offset + 1)}>Keyingi hafta</button>
          <button onClick={logout}>Chiqish</button>
        </div>
      </header>
      <p className="err" role="alert">{error}</p>
      <div className="top">
        <section className="center">
          <h2>Haftalik natija</h2>
          <Ring value={percent(completed, tasks.length)} />
          {completed} / {tasks.length} bajarildi
        </section>
        <section>
          <h2>Odatlar trekeri ✅</h2>
          <div className="scroll">
            <table>
              <thead><tr><th>Odat</th>{SHORT.map((d) => <th key={d}>{d}</th>)}<th>Natija</th><th /></tr></thead>
              <tbody>
                {habits.map((h) => (
                  <tr key={h.id}>
                    <td>{h.name}</td>
                    {dates.map((date, i) => (
                      <td key={date}><input type="checkbox" aria-label={`${h.name}, ${SHORT[i]}`} checked={h.doneDates.includes(date)} onChange={(e) => run('habits/' + h.id, 'PATCH', { date, done: e.target.checked })} /></td>
                    ))}
                    <td>{percent(dates.filter((d) => h.doneDates.includes(d)).length, 7)}%</td>
                    <td><button className="x" aria-label="Odatni o‘chirish" onClick={() => run('habits/' + h.id, 'DELETE')}>×</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Add label="Yangi odat" onAdd={(name) => run('habits', 'POST', { name })} />
          <h2>Odatlar grafigi</h2>
          <div className="chart">
            {perDay.map((n, i) => (<div key={i}>{n}<i style={{ height: `${percent(n, habits.length) * 0.65}%` }} />{SHORT[i]}</div>))}
          </div>
        </section>
      </div>
      <div className="week">
        {dates.map((date, i) => {
          const list = tasks.filter((t) => t.date === date);
          const ok = list.filter((t) => t.done).length;
          return (
            <section key={date}>
              <h2>{DAYS[i]}<br /><small>{date.split('-').reverse().join('.')}</small></h2>
              <Ring value={percent(ok, list.length)} />
              <h2>Vazifalar</h2>
              {list.map((t) => (
                <div key={t.id} className={t.done ? 'task done' : 'task'}>
                  <span>{t.title}</span>
                  <input type="checkbox" aria-label={t.title} checked={t.done} onChange={(e) => run('tasks/' + t.id, 'PATCH', { done: e.target.checked })} />
                  <button className="x" aria-label="Vazifani o‘chirish" onClick={() => run('tasks/' + t.id, 'DELETE')}>×</button>
                </div>
              ))}
              <Add label="Yangi vazifa" onAdd={(title) => run('tasks', 'POST', { title, date })} />
              <p>Bajarildi: {ok} 🏆<br />Qoldi: {list.length - ok}</p>
            </section>
          );
        })}
      </div>
    </main>
  );
}
