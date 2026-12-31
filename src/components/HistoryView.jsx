import React, { useMemo, useState } from 'react';
import { Search, Download } from 'lucide-react';
import AttemptRow from './AttemptRow.jsx';
import { downloadCsv, downloadJson } from '../lib/export.js';

const STATUS_PILLS = [
  ['', 'All'],
  ['right', 'Right'],
  ['wrong', 'Wrong'],
  ['partial', 'Partial'],
  ['pending_review', 'Pending'],
  ['missed', 'Missed']
];

export default function HistoryView({
  attempts,
  settings,
  subjects,
  failureReasons,
  onOpenDetail
}) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [subject, setSubject] = useState('');
  const [reason, setReason] = useState('');

  const allSubjects = useMemo(() => {
    const set = new Set(subjects);
    attempts.forEach((a) => {
      if (a.subject) set.add(a.subject);
    });
    return Array.from(set);
  }, [subjects, attempts]);

  const allReasons = useMemo(() => {
    const set = new Set(failureReasons);
    attempts.forEach((a) => {
      if (Array.isArray(a.failureReasons)) a.failureReasons.forEach((r) => set.add(r));
    });
    return Array.from(set);
  }, [failureReasons, attempts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return attempts.filter((a) => {
      if (a.status === 'cancelled' && status !== 'cancelled') return false;
      if (status && a.status !== status) return false;
      if (subject && (a.subject || 'General') !== subject) return false;
      if (reason && !(Array.isArray(a.failureReasons) && a.failureReasons.includes(reason))) return false;
      if (q) {
        const hay = [
          a.questionText,
          a.subject,
          a.topic,
          a.userAnswer,
          a.correctAnswer,
          a.failureNote,
          a.reviewNote,
          ...(Array.isArray(a.failureReasons) ? a.failureReasons : [])
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [attempts, search, status, subject, reason]);

  return (
    <section className="view-section">
      <div className="view-header">
        <div>
          <h1>Attempt History</h1>
          <p className="subtitle">
            Every question, screenshot, answer, and reflection — synced privately in Supabase Cloud.
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-surface btn-sm"
            onClick={() => downloadCsv(attempts)}
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            type="button"
            className="btn btn-surface btn-sm"
            onClick={() => downloadJson(attempts, settings)}
          >
            <Download size={14} /> Export JSON
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions, answers, topics, notes…"
          />
        </div>
        <select value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Filter by subject">
          <option value="">All subjects</option>
          {allSubjects.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Filter by reason">
          <option value="">All reasons</option>
          {allReasons.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      <div className="status-pills">
        {STATUS_PILLS.map(([val, label]) => (
          <button
            key={val || 'all'}
            type="button"
            className={`status-pill ${status === val ? 'active' : ''}`}
            onClick={() => setStatus(val)}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3>No matching attempts</h3>
          <p>Try clearing your filters or start a new practice question.</p>
        </div>
      ) : (
        <div className="history-list">
          {filtered.map((a) => (
            <AttemptRow key={a.id} attempt={a} onClick={() => onOpenDetail(a.id)} />
          ))}
        </div>
      )}
    </section>
  );
}
