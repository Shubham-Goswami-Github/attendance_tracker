import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, AlertTriangle, ArrowRight, CalendarDays, Check, ChevronLeft,
  ChevronRight, ClipboardList, Download, Eye, EyeOff, LayoutDashboard,
  LoaderCircle, LogOut, Pencil, Plus, Search, ShieldCheck, Trash2,
  TrendingUp, X, Zap
} from "lucide-react";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { collection, deleteDoc, doc, getDocs, query, setDoc, where } from "firebase/firestore";
import { auth, db } from "./firebase";
import WorkReportExport from "./WorkReportExport";

/* ───────────── helpers ───────────── */
const pad = n => String(n).padStart(2, "0");
const toKey = d => `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
const toDisplay = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
const parseKey = key => {
  const [day, month, year] = String(key).split("-").map(Number);
  return new Date(year, month - 1, day);
};
const parseKeySafe = key => {
  const d = parseKey(key);
  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
};
const monthLabel = d => d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const longDate = key => parseKey(key).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const initials = name => (name || "U").split(" ").map(s => s[0]).slice(0, 2).join("").toUpperCase();
const isoFromKey = key => {
  const d = parseKey(key);
  return Number.isNaN(d.getTime()) ? "" : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

function useCountUp(value, duration = 900) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf, start;
    const tick = t => {
      if (start === undefined) start = t;
      const p = Math.min((t - start) / duration, 1);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return n;
}

/* ───────────── login ───────────── */
function Login({ onLogin, busy, error }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);

  return (
    <div className="login-shell">
      <div className="login-bg" aria-hidden="true">
        <span className="orb o1" /><span className="orb o2" /><span className="grid-lines" />
      </div>

      <section className="login-hero">
        <div className="brand-row">
          <div className="brand-mark"><Activity size={22} /></div>
          <b>Attendance<span>Report</span></b>
        </div>
        <h2>Every working day,<br /><em>beautifully tracked.</em></h2>
        <p>A calm, focused workspace for your attendance and daily work log.</p>
        <ul className="hero-list">
          <li><span><CalendarDays size={16} /></span>Visual monthly attendance calendar</li>
          <li><span><ClipboardList size={16} /></span>Daily work reports in one place</li>
          <li><span><Download size={16} /></span>Filtered Excel work reports</li>
        </ul>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <div className="brand-mark mobile-only"><Activity size={22} /></div>
          <div className="eyebrow">Personal workspace</div>
          <h1>Welcome back</h1>
          <p className="muted">Sign in with your existing Firebase account.</p>

          <form onSubmit={e => { e.preventDefault(); onLogin(email, password); }}>
            <div className="field">
              <label htmlFor="email">Email address</label>
              <input id="email" type="email" autoComplete="email" value={email}
                onChange={e => setEmail(e.target.value)} placeholder="you@company.com" required />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="input-wrap">
                <input id="password" type={show ? "text" : "password"} autoComplete="current-password"
                  value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" required />
                <button type="button" className="eye-btn" onClick={() => setShow(s => !s)} aria-label={show ? "Hide password" : "Show password"}>
                  {show ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            {error && <div className="error" role="alert">{error}</div>}
            <button className="btn primary full" disabled={busy}>
              {busy ? <LoaderCircle className="spin" size={17} /> : <>Sign in <ArrowRight size={17} /></>}
            </button>
          </form>
          <div className="login-foot"><ShieldCheck size={14} /> Secure sign-in · Powered by Firebase</div>
        </div>
      </section>
    </div>
  );
}

/* ───────────── small components ───────────── */
function Stat({ title, value, note, icon: Icon, tone, index }) {
  const n = useCountUp(value);
  return (
    <div className="stat-card" style={{ "--i": index }}>
      <div className="stat-top">
        <div className={`stat-icon ${tone}`}><Icon size={19} /></div>
        <span className="stat-note">{note}</span>
      </div>
      <div className="stat-value">{n}</div>
      <div className="stat-title">{title}</div>
    </div>
  );
}

function Status({ status }) {
  const s = (status || "Unknown").toLowerCase();
  return <span className={`status-badge ${s}`}>{status || "Unknown"}</span>;
}

function StatusIcon({ status }) {
  const s = (status || "").toLowerCase();
  const Icon = s === "present" ? Check : s === "absent" ? X : CalendarDays;
  return <div className={`status-icon ${s}`}><Icon size={16} /></div>;
}

function Empty({ text }) {
  return <div className="empty-state"><div className="empty-icon"><ClipboardList size={22} /></div><p>{text}</p></div>;
}

function MonthSwitch({ month, setMonth, showLabel = true }) {
  const shift = n => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  return (
    <div className="month-switch">
      <button onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={17} /></button>
      {showLabel && <b>{monthLabel(month)}</b>}
      <button onClick={() => shift(1)} aria-label="Next month"><ChevronRight size={17} /></button>
    </div>
  );
}

function Ring({ value }) {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <div className="ring" key={value}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fca311" /><stop offset="100%" stopColor="#e5e5e5" />
          </linearGradient>
        </defs>
        <circle className="ring-track" cx="60" cy="60" r={r} />
        <circle className="ring-bar" cx="60" cy="60" r={r} transform="rotate(-90 60 60)"
          style={{ "--c": c, strokeDasharray: c, strokeDashoffset: c * (1 - value / 100) }} />
      </svg>
      <div className="ring-label"><strong>{value}%</strong><span>Rate</span></div>
    </div>
  );
}

function Calendar({ month, rows, onSelect, selectedDate, large = false }) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const byDate = useMemo(() => new Map(rows.map(r => [r.id, r])), [rows]);
  const todayK = toKey(new Date());

  return (
    <div className={large ? "calendar large" : "calendar"}>
      <div className="weekdays">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => <span key={d}>{d}</span>)}</div>
      <div className="calendar-grid" key={`${month.getFullYear()}-${month.getMonth()}`}>
        {cells.map((day, i) => {
          if (!day) return <div key={`blank-${i}`} className="day blank" />;
          const key = toKey(new Date(month.getFullYear(), month.getMonth(), day));
          const record = byDate.get(key);
          return (
            <button type="button" key={key} style={{ "--d": i }}
              aria-label={`${key}${record ? `, ${record.status}` : ""}`} aria-pressed={selectedDate === key}
              className={`day ${record ? `has-${(record.status || "").toLowerCase()}` : ""} ${key === todayK ? "today" : ""} ${selectedDate === key ? "selected" : ""}`}
              onClick={() => onSelect(key)}>
              <span>{day}</span>{record && <i />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DayReport({ date, rows, onAdd, onEdit, todayKey }) {
  const row = rows.find(item => item.id === date);
  return (
    <section className="day-report" key={date}>
      <div className="day-report-head">
        <div className="eyebrow">Selected date</div>
        <h3>{longDate(date)}</h3>
      </div>
      {row ? (
        <>
          <div className="day-report-copy"><Status status={row.status} /><p>{row.description || "No work report was added for this date."}</p></div>
          <button className="btn secondary" onClick={() => onEdit(row)}><Pencil size={15} /> Edit report</button>
        </>
      ) : (
        <>
          <p className="day-report-empty">No work report for this date.</p>
          <button className="btn secondary" disabled={parseKey(date) > parseKey(todayKey)} onClick={() => onAdd(date)}><Plus size={15} /> Add report</button>
        </>
      )}
    </section>
  );
}

function RowActions({ row, onEdit, onDelete }) {
  return (
    <div className="row-actions">
      <button className="icon-button" title="Edit" aria-label="Edit record" onClick={() => onEdit(row)}><Pencil size={16} /></button>
      <button className="icon-button danger" title="Delete" aria-label="Delete record" onClick={() => onDelete(row)}><Trash2 size={16} /></button>
    </div>
  );
}

/* ───────────── app ───────────── */
function App() {
  const [user, setUser] = useState(null), [profile, setProfile] = useState(null), [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true), [loginBusy, setLoginBusy] = useState(false), [error, setError] = useState("");
  const [page, setPage] = useState("Overview"), [month, setMonth] = useState(new Date()), [search, setSearch] = useState("");
  const [selectedDate, setSelectedDate] = useState(toKey(new Date()));
  const [modal, setModal] = useState(false), [editing, setEditing] = useState(null), [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ date: toKey(new Date()), status: "Present", description: "" });
  const [notice, setNotice] = useState("");
  const [confirmRow, setConfirmRow] = useState(null), [deleting, setDeleting] = useState(false);
  const noticeTimer = useRef(null);

  const flash = msg => {
    setNotice(msg);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 3200);
  };

  useEffect(() => onAuthStateChanged(auth, async current => {
    setUser(current);
    if (!current) { setProfile(null); setAttendance([]); setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const usersRef = collection(db, "Users");
      const found = await getDocs(query(usersRef, where("userId", "==", current.uid)));
      if (found.empty) throw new Error("Your Firebase account is signed in, but no Users document matches this account's userId. Check the userId field in Firestore.");
      const profileDoc = found.docs[0];
      setProfile({ ...profileDoc.data(), _docId: profileDoc.id });
      const snap = await getDocs(collection(db, "Users", profileDoc.id, "Attendance"));
      const rows = snap.docs.map(d => ({ ...d.data(), _docId: d.id, id: d.data().id || d.id }));
      rows.sort((a, b) => parseKeySafe(b.id) - parseKeySafe(a.id));
      setAttendance(rows);
    } catch (e) { setError(e.message || "Unable to load your Firestore data."); }
    finally { setLoading(false); }
  }), []);

  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") { setModal(false); setConfirmRow(null); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    document.body.style.overflow = modal || confirmRow ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [modal, confirmRow]);

  const todayKey = toKey(new Date());
  const thisMonth = attendance.filter(a => a.id?.endsWith(`-${month.getFullYear()}`) && Number(a.id.split("-")[1]) === month.getMonth() + 1);
  const count = (arr, s) => arr.filter(a => a.status === s).length;
  const present = count(attendance, "Present"), holiday = count(attendance, "Holiday"), leave = count(attendance, "Leave");
  const monthPresent = count(thisMonth, "Present"), monthHoliday = count(thisMonth, "Holiday");
  const monthLeave = count(thisMonth, "Leave"), monthAbsent = count(thisMonth, "Absent");
  const rate = thisMonth.length ? Math.round(monthPresent / thisMonth.length * 100) : 0;
  const recent = [...attendance].sort((a, b) => parseKeySafe(b.id) - parseKeySafe(a.id)).slice(0, 5);
  const filtered = attendance.filter(a => (a.id + " " + a.date + " " + a.description + " " + a.status).toLowerCase().includes(search.toLowerCase()));
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";

  async function handleLogin(email, password) {
    setLoginBusy(true); setError("");
    try { await signInWithEmailAndPassword(auth, email, password); }
    catch (e) { setError(e.code === "auth/invalid-credential" ? "Email or password is incorrect." : e.message); }
    finally { setLoginBusy(false); }
  }
  function openNew(date = todayKey) {
    if (parseKeySafe(date) > parseKeySafe(todayKey)) { setError("Future dates cannot have attendance records."); return; }
    if (attendance.some(row => row.id === date)) { setError("An attendance record already exists for this date. Edit the existing record instead."); return; }
    setError(""); setEditing(null); setForm({ date, status: "Present", description: "" }); setModal(true);
  }
  function openEdit(row) { setEditing(row); setForm({ date: row.id, status: row.status || "Present", description: row.description || "" }); setModal(true); }

  async function saveRecord(e) {
    e.preventDefault(); if (!profile) return;
    if (parseKeySafe(form.date) > parseKeySafe(todayKey)) { setError("Future dates cannot have attendance records."); return; }
    if (!editing && attendance.some(row => row.id === form.date)) { setError("An attendance record already exists for this date. Edit the existing record instead."); return; }
    setSaving(true);
    try {
      const key = form.date;
      const data = { id: key, date: toDisplay(parseKey(key)), status: form.status, description: form.description.trim(), timestamp: Date.now() };
      await setDoc(doc(db, "Users", profile._docId, "Attendance", key), data, { merge: true });
      setAttendance(prev => [...prev.filter(a => a._docId !== key && a.id !== key), { ...data, _docId: key }].sort((a, b) => parseKeySafe(b.id) - parseKeySafe(a.id)));
      setModal(false); flash("Attendance record saved.");
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  }
  async function confirmDelete() {
    const row = confirmRow; if (!row) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, "Users", profile._docId, "Attendance", row._docId));
      setAttendance(prev => prev.filter(a => a._docId !== row._docId));
      setConfirmRow(null); flash("Record deleted.");
    } catch (e) { setError(e.message); setConfirmRow(null); } finally { setDeleting(false); }
  }
  /* ── gate screens ── */
  if (loading) return (
    <div className="loading-screen">
      <div className="brand-mark pulse"><Activity /></div>
      <div className="loader-bar"><span /></div>
      <span>Loading your workspace…</span>
    </div>
  );
  if (!user) return <Login onLogin={handleLogin} busy={loginBusy} error={error} />;
  if (!profile) return (
    <div className="loading-screen">
      <div className="error-panel"><h2>Profile not found</h2><p>{error}</p>
        <button className="btn secondary" onClick={() => signOut(auth)}>Sign out</button></div>
    </div>
  );

  const nav = [["Overview", LayoutDashboard], ["Attendance", CalendarDays], ["Work log", ClipboardList]];
  const todayHasRecord = attendance.some(row => row.id === todayKey);

  return (
    <div className="app-shell">
      {/* sidebar (tablet + desktop) */}
      <aside className="sidebar">
        <div className="logo-row">
          <div className="brand-mark"><Activity size={21} /></div>
          <div className="logo-text"><b>Attendance<span>Report</span></b><small>Personal workspace</small></div>
        </div>
        <div className="nav-label">Workspace</div>
        <nav>
          {nav.map(([name, Icon]) => (
            <button key={name} title={name} className={page === name ? "nav-item active" : "nav-item"} onClick={() => setPage(name)}>
              <Icon size={19} /><span className="nav-text">{name}</span>{page === name && <i className="nav-indicator" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="profile-mini">
            <div className="avatar">{initials(profile.name)}</div>
            <div className="profile-copy"><b>{profile.name}</b><small>{profile.company || "Personal account"}</small></div>
          </div>
          <button className="nav-item signout" title="Sign out" onClick={() => signOut(auth)}><LogOut size={18} /><span className="nav-text">Sign out</span></button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <div className="brand-mark sm mobile-only"><Activity size={18} /></div>
            <div><div className="eyebrow">Your personal workspace</div><h2>{page}</h2></div>
          </div>
          <div className="top-actions">
            <div className="today-pill"><span className="online-dot" />{new Date().toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })}</div>
            <div className="avatar">{initials(profile.name)}</div>
            <button className="icon-button mobile-only" aria-label="Sign out" onClick={() => signOut(auth)}><LogOut size={17} /></button>
          </div>
        </header>

        {/* toasts */}
        <div className="toast-stack" aria-live="polite">
          {error && <div className="toast error"><AlertTriangle size={17} /><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss"><X size={16} /></button></div>}
          {notice && <div className="toast success"><Check size={17} /><span>{notice}</span></div>}
        </div>

        <div className="content">
          <div className="page" key={page}>
            {page === "Overview" && <>
              <div className="welcome-row">
                <div>
                  <h1>Good {greeting}, {profile.name?.split(" ")[0]} <Zap className="spark" size={22} /></h1>
                  <p>Here’s your attendance and activity at a glance.</p>
                </div>
                <button className="btn primary" onClick={() => openNew()} disabled={todayHasRecord}><Plus size={17} /> Add today’s record</button>
              </div>

              <div className="stats-grid">
                <Stat index={0} title="Total records" value={attendance.length} note="All-time" icon={ClipboardList} tone="amber" />
                <Stat index={1} title="Present days" value={present} note="All records" icon={Check} tone="solid" />
                <Stat index={2} title="Holiday days" value={holiday} note="All records" icon={CalendarDays} tone="slate" />
                <Stat index={3} title="Leave days" value={leave} note="All records" icon={CalendarDays} tone="light" />
              </div>

              <div className="dashboard-grid">
                <section className="panel attendance-panel">
                  <div className="panel-head">
                    <div><h3>Attendance overview</h3><p>Monthly attendance performance</p></div>
                    <MonthSwitch month={month} setMonth={setMonth} />
                  </div>

                  <div className="rate-card">
                    <Ring value={rate} />
                    <div className="breakdown">
                      <div className="breakdown-title"><TrendingUp size={15} /> {thisMonth.length} record{thisMonth.length === 1 ? "" : "s"} this month</div>
                      {[["Present", monthPresent], ["Leave", monthLeave], ["Holiday", monthHoliday], ["Absent", monthAbsent]].map(([label, val], i) => (
                        <div className="bar-row" key={label}>
                          <span><i className={`dot ${label.toLowerCase()}`} />{label}</span>
                          <div className="bar"><span className={label.toLowerCase()} style={{ width: `${thisMonth.length ? val / thisMonth.length * 100 : 0}%`, "--d": `${i * 90}ms` }} /></div>
                          <b>{val}</b>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Calendar month={month} rows={attendance} selectedDate={selectedDate} onSelect={setSelectedDate} />
                  <DayReport date={selectedDate} rows={attendance} onAdd={openNew} onEdit={openEdit} todayKey={todayKey} />
                </section>

                <section className="panel recent-panel">
                  <div className="panel-head">
                    <div><h3>Recent activity</h3><p>Your latest work updates</p></div>
                    <button className="text-button" onClick={() => setPage("Work log")}>View all <ChevronRight size={15} /></button>
                  </div>
                  {recent.length ? (
                    <div className="recent-list">
                      {recent.map((r, i) => (
                        <div className="recent-item" key={r._docId || i} style={{ "--i": i }}>
                          <StatusIcon status={r.status} />
                          <div className="recent-copy"><b>{r.date || r.id}</b><p>{r.description || "No description added"}</p></div>
                          <Status status={r.status} />
                        </div>
                      ))}
                    </div>
                  ) : <Empty text="No records yet. Add your first attendance entry." />}
                </section>
              </div>
            </>}

            {page === "Attendance" && <>
              <div className="page-intro">
                <div><h1>Attendance calendar</h1><p>Select a date to view its work report. Past dates can be added if they have no record.</p></div>
                <button className="btn primary" onClick={() => openNew(selectedDate)}
                  disabled={parseKeySafe(selectedDate) > parseKeySafe(todayKey) || attendance.some(row => row.id === selectedDate)}>
                  <Plus size={17} /> Add record
                </button>
              </div>
              <section className="panel full-calendar">
                <div className="panel-head">
                  <div>
                    <h3>{monthLabel(month)}</h3>
                    <div className="legend">
                      <span><i className="dot present" />Present</span><span><i className="dot leave" />Leave</span>
                      <span><i className="dot holiday" />Holiday</span><span><i className="dot absent" />Absent</span>
                    </div>
                  </div>
                  <MonthSwitch month={month} setMonth={setMonth} showLabel={false} />
                </div>
                <Calendar month={month} rows={attendance} selectedDate={selectedDate} onSelect={setSelectedDate} large />
                <DayReport date={selectedDate} rows={attendance} onAdd={openNew} onEdit={openEdit} todayKey={todayKey} />
              </section>
            </>}

            {page === "Work log" && <>
              <div className="page-intro">
                <div><h1>Daily work log</h1><p>All your recorded tasks and attendance notes in one place.</p></div>
                <button className="btn primary" onClick={() => openNew()}><Plus size={17} /> Add record</button>
              </div>
              <section className="panel table-panel">
                <div className="table-toolbar">
                  <div className="search-box"><Search size={17} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search date, status or description…" /></div>
                  <WorkReportExport attendance={attendance} />
                </div>

                {/* desktop / tablet table */}
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Date</th><th>Status</th><th>Work description</th><th className="right">Actions</th></tr></thead>
                    <tbody>
                      {filtered.map((r, i) => (
                        <tr key={r._docId || i} style={{ "--i": Math.min(i, 14) }}>
                          <td className="date-cell">{r.date || r.id}</td>
                          <td><Status status={r.status} /></td>
                          <td className="description-cell">{r.description || "—"}</td>
                          <td className="right"><RowActions row={r} onEdit={openEdit} onDelete={setConfirmRow} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* mobile cards */}
                <div className="log-cards">
                  {filtered.map((r, i) => (
                    <article className="log-card" key={r._docId || i} style={{ "--i": Math.min(i, 14) }}>
                      <div className="log-card-top"><b>{r.date || r.id}</b><Status status={r.status} /></div>
                      <p>{r.description || "No description added"}</p>
                      <RowActions row={r} onEdit={openEdit} onDelete={setConfirmRow} />
                    </article>
                  ))}
                </div>

                {!filtered.length && <Empty text="No matching attendance records found." />}
                <div className="table-foot">{filtered.length} record{filtered.length === 1 ? "" : "s"} <span>Stored in your existing Firestore account</span></div>
              </section>
            </>}
          </div>
          <footer>AttendanceReport <span>·</span> Your work, organized.</footer>
        </div>
      </main>

      {/* mobile nav */}
      <nav className="bottom-nav" aria-label="Primary">
        {nav.map(([name, Icon]) => (
          <button key={name} className={page === name ? "active" : ""} onClick={() => setPage(name)}>
            <Icon size={20} /><span>{name}</span>
          </button>
        ))}
      </nav>
      {page !== "Overview" && (
        <button className="fab" aria-label="Add record" onClick={() => openNew(page === "Attendance" ? selectedDate : todayKey)}><Plus size={24} /></button>
      )}

      {/* add / edit modal */}
      {modal && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setModal(false); }}>
          <form className="modal" onSubmit={saveRecord}>
            <div className="sheet-handle" />
            <div className="modal-head">
              <div><div className="eyebrow">Attendance entry</div><h2>{editing ? "Edit record" : "Add daily record"}</h2></div>
              <button type="button" className="icon-button" aria-label="Close" onClick={() => setModal(false)}><X size={18} /></button>
            </div>
            <div className="field"><label>Date</label>
              <input type="date" max={isoFromKey(todayKey)} value={isoFromKey(form.date)}
                onChange={e => { const [y, m, d] = e.target.value.split("-"); if (y) setForm({ ...form, date: `${d}-${m}-${y}` }); }} required />
            </div>
            <div className="field"><label>Attendance status</label>
              <div className="segmented">
                {["Present", "Absent", "Leave", "Holiday"].map(s => (
                  <button type="button" key={s} className={`${form.status === s ? "on" : ""} ${s.toLowerCase()}`} onClick={() => setForm({ ...form, status: s })}>{s}</button>
                ))}
              </div>
            </div>
            <div className="field"><label>Work description</label>
              <textarea rows="5" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="What did you work on today?" />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setModal(false)}>Cancel</button>
              <button className="btn primary" disabled={saving}>{saving ? <LoaderCircle className="spin" size={16} /> : "Save record"}</button>
            </div>
          </form>
        </div>
      )}

      {/* delete confirm */}
      {confirmRow && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setConfirmRow(null); }}>
          <div className="modal confirm" role="alertdialog" aria-modal="true">
            <div className="sheet-handle" />
            <div className="confirm-icon"><AlertTriangle size={24} /></div>
            <h2>Delete this record?</h2>
            <p>The attendance record for <b>{confirmRow.date || confirmRow.id}</b> will be permanently removed. This cannot be undone.</p>
            <div className="modal-actions center">
              <button className="btn secondary" onClick={() => setConfirmRow(null)}>Cancel</button>
              <button className="btn danger-btn" onClick={confirmDelete} disabled={deleting}>{deleting ? <LoaderCircle className="spin" size={16} /> : <><Trash2 size={15} /> Delete</>}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
