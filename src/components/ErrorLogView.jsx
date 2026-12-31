import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Search,
  RotateCcw,
  Download,
  Layers,
  BookOpen,
  FileText,
  Clock,
  CheckCircle2,
  Sparkles
} from 'lucide-react';
import { STATUS_LABELS, formatCompactDuration, formatRelativeTime, getAttemptImageUrl } from '../lib/format.js';
import { getQuestionKey } from '../lib/dictionary.js';

function isErrorAttempt(a) {
  if (!a || a.status === 'cancelled' || a.status === 'in_progress' || a.status === 'pending_review') {
    return false;
  }
  const late = a.outcome === 'timed_out' || a.outcome === 'skipped';
  return a.status === 'wrong' || a.status === 'missed' || a.status === 'partial' || (a.status === 'right' && late);
}

function escapeCsvCell(value) {
  const str = value == null ? '' : String(value);
  if (/[",\r\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function exportErrorLogCsv(errors) {
  const headers = [
    'Date',
    'Subject',
    'Topic',
    'Status',
    'Outcome',
    'Reasons',
    'Mistake / Reflection Note',
    'Key Takeaway',
    'Your Answer',
    'Correct Answer',
    'Question',
    'Time Spent (s)'
  ];
  const rows = [headers.join(',')];
  for (const a of errors) {
    rows.push(
      [
        a.createdAt,
        a.subject || 'General',
        a.topic || 'General',
        a.status,
        a.outcome,
        Array.isArray(a.failureReasons) ? a.failureReasons.join('; ') : '',
        a.failureNote || '',
        a.reviewNote || '',
        a.userAnswer || '',
        a.correctAnswer || '',
        a.questionText || '',
        a.timeSpentSeconds ?? ''
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  const blob = new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const el = document.createElement('a');
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  el.href = url;
  el.download = `error-log-${stamp}.csv`;
  document.body.appendChild(el);
  el.click();
  el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ErrorLogView({ attempts, onOpenDetail, onRetry }) {
  const [selectedSubject, setSelectedSubject] = useState('ALL');
  const [selectedTopic, setSelectedTopic] = useState('ALL');
  const [selectedReason, setSelectedReason] = useState('ALL');
  const [search, setSearch] = useState('');

  const allErrors = useMemo(
    () =>
      attempts
        .filter(isErrorAttempt)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [attempts]
  );

  // Build Subject -> Topic error count tree
  const subjectTree = useMemo(() => {
    const map = new Map();
    for (const a of allErrors) {
      const subj = (a.subject || 'General').trim();
      const topic = (a.topic || '').trim() || 'General';
      let sNode = map.get(subj);
      if (!sNode) {
        sNode = { subject: subj, count: 0, topics: new Map() };
        map.set(subj, sNode);
      }
      sNode.count++;
      sNode.topics.set(topic, (sNode.topics.get(topic) || 0) + 1);
    }
    return Array.from(map.values())
      .map((s) => ({
        subject: s.subject,
        count: s.count,
        topics: Array.from(s.topics.entries())
          .map(([topic, count]) => ({ topic, count }))
          .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic))
      }))
      .sort((a, b) => b.count - a.count || a.subject.localeCompare(b.subject));
  }, [allErrors]);

  const activeSubjectNode = useMemo(
    () => (selectedSubject === 'ALL' ? null : subjectTree.find((s) => s.subject === selectedSubject) || null),
    [selectedSubject, subjectTree]
  );

  // Scoped by Subject & Topic (used for reason breakdown & KPIs)
  const scopedErrors = useMemo(() => {
    return allErrors.filter((a) => {
      const subj = (a.subject || 'General').trim();
      const topic = (a.topic || '').trim() || 'General';
      if (selectedSubject !== 'ALL' && subj !== selectedSubject) return false;
      if (selectedTopic !== 'ALL' && topic !== selectedTopic) return false;
      return true;
    });
  }, [allErrors, selectedSubject, selectedTopic]);

  const reasonBreakdown = useMemo(() => {
    const counts = new Map();
    for (const a of scopedErrors) {
      const reasons = Array.isArray(a.failureReasons) ? a.failureReasons : [];
      if (reasons.length === 0) {
        counts.set('Untagged', (counts.get('Untagged') || 0) + 1);
      } else {
        for (const r of reasons) {
          if (!r) continue;
          counts.set(r, (counts.get(r) || 0) + 1);
        }
      }
    }
    return Array.from(counts.entries())
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count);
  }, [scopedErrors]);

  const weakestTopic = useMemo(() => {
    const counts = new Map();
    for (const a of scopedErrors) {
      const key = `${(a.subject || 'General').trim()} / ${(a.topic || '').trim() || 'General'}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    let best = null;
    for (const [label, count] of counts.entries()) {
      if (!best || count > best.count) best = { label, count };
    }
    return best;
  }, [scopedErrors]);

  const repeatErrorCount = useMemo(() => {
    const qCounts = new Map();
    for (const a of scopedErrors) {
      const key = getQuestionKey(a);
      qCounts.set(key, (qCounts.get(key) || 0) + 1);
    }
    let repeats = 0;
    for (const count of qCounts.values()) {
      if (count >= 2) repeats++;
    }
    return repeats;
  }, [scopedErrors]);

  // Apply Reason + Search filters
  const filteredErrors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedErrors.filter((a) => {
      const reasons = Array.isArray(a.failureReasons) ? a.failureReasons : [];
      if (selectedReason !== 'ALL') {
        if (selectedReason === 'Untagged') {
          if (reasons.length > 0) return false;
        } else if (!reasons.includes(selectedReason)) {
          return false;
        }
      }
      if (q) {
        const hay = [
          a.subject,
          a.topic,
          a.questionText,
          a.failureNote,
          a.reviewNote,
          a.userAnswer,
          a.correctAnswer,
          ...reasons
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedErrors, selectedReason, search]);

  // Group filtered errors by Subject / Topic
  const grouped = useMemo(() => {
    const map = new Map();
    for (const a of filteredErrors) {
      const subj = (a.subject || 'General').trim();
      const topic = (a.topic || '').trim() || 'General';
      const gKey = `${subj}|||${topic}`;
      let g = map.get(gKey);
      if (!g) {
        g = { gKey, subject: subj, topic, items: [] };
        map.set(gKey, g);
      }
      g.items.push(a);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.items.length - a.items.length || a.subject.localeCompare(b.subject)
    );
  }, [filteredErrors]);

  const maxReasonCount = reasonBreakdown[0]?.count || 1;
  const totalReasonTags = reasonBreakdown.reduce((acc, r) => acc + r.count, 0);

  return (
    <section className="view-section">
      <div className="view-header">
        <div>
          <h1>Error Log</h1>
          <p className="subtitle">
            Dedicated mistake tracker organized by Subject &amp; Topic so you stop repeating the same errors.
          </p>
        </div>
        <div className="header-actions" style={{ alignItems: 'center' }}>
          {filteredErrors.length > 0 && (
            <button
              type="button"
              className="btn btn-surface btn-sm"
              onClick={() => exportErrorLogCsv(filteredErrors)}
            >
              <Download size={14} /> Export Error CSV
            </button>
          )}
          <span className="pill-counter err-pill-counter">{allErrors.length} errors</span>
        </div>
      </div>

      {/* KPI Strip scoped to selected Subject / Topic */}
      <div className="stats-strip">
        <div className="mini-stat">
          <div className="mini-stat-top">
            <span className="mini-stat-label">Errors Logged</span>
            <span className="stat-icon stat-icon-rose">
              <AlertTriangle size={15} />
            </span>
          </div>
          <span className="mini-stat-value">{scopedErrors.length}</span>
        </div>

        <div className="mini-stat">
          <div className="mini-stat-top">
            <span className="mini-stat-label">Top Pattern</span>
          </div>
          <span className="err-kpi-text">
            {reasonBreakdown[0] ? reasonBreakdown[0].reason : '—'}
          </span>
        </div>

        <div className="mini-stat">
          <div className="mini-stat-top">
            <span className="mini-stat-label">Weakest Topic</span>
          </div>
          <span className="err-kpi-text">
            {weakestTopic ? weakestTopic.label : '—'}
          </span>
        </div>

        <div className="mini-stat">
          <div className="mini-stat-top">
            <span className="mini-stat-label">Repeat Mistakes</span>
          </div>
          <span className="mini-stat-value" style={{ color: repeatErrorCount > 0 ? 'var(--rose)' : 'inherit' }}>
            {repeatErrorCount}
          </span>
        </div>
      </div>

      {/* Subject -> Topic Explorer */}
      {subjectTree.length > 0 && (
        <div className="dict-explorer">
          <div className="dict-pill-row">
            <span className="dict-row-label">
              <Layers size={13} /> Subject
            </span>
            <button
              type="button"
              className={`dict-pill ${selectedSubject === 'ALL' ? 'active err-pill-active' : ''}`}
              onClick={() => {
                setSelectedSubject('ALL');
                setSelectedTopic('ALL');
                setSelectedReason('ALL');
              }}
            >
              All <span className="dict-count">{allErrors.length}</span>
            </button>
            {subjectTree.map((s) => (
              <button
                key={s.subject}
                type="button"
                className={`dict-pill ${selectedSubject === s.subject ? 'active err-pill-active' : ''}`}
                onClick={() => {
                  setSelectedSubject(s.subject);
                  setSelectedTopic('ALL');
                  setSelectedReason('ALL');
                }}
              >
                <span>{s.subject}</span>
                <span className="dict-count">{s.count}</span>
              </button>
            ))}
          </div>

          {activeSubjectNode && activeSubjectNode.topics.length > 0 && (
            <div className="dict-pill-row">
              <span className="dict-row-label">
                <BookOpen size={13} /> Topic
              </span>
              <button
                type="button"
                className={`dict-pill dict-pill-topic ${selectedTopic === 'ALL' ? 'active err-topic-active' : ''}`}
                onClick={() => {
                  setSelectedTopic('ALL');
                  setSelectedReason('ALL');
                }}
              >
                All Topics <span className="dict-count">{activeSubjectNode.count}</span>
              </button>
              {activeSubjectNode.topics.map((t) => (
                <button
                  key={t.topic}
                  type="button"
                  className={`dict-pill dict-pill-topic ${selectedTopic === t.topic ? 'active err-topic-active' : ''}`}
                  onClick={() => {
                    setSelectedTopic(t.topic);
                    setSelectedReason('ALL');
                  }}
                >
                  <span>{t.topic}</span>
                  <span className="dict-count">{t.count}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Dynamic Reason Breakdown for current Subject/Topic */}
      {reasonBreakdown.length > 0 && (
        <div className="panel-card" style={{ marginBottom: 16 }}>
          <div className="panel-title-row" style={{ marginBottom: 10 }}>
            <span className="panel-title">
              Mistake Reasons — {selectedSubject === 'ALL' ? 'All Subjects' : selectedSubject}
              {selectedTopic !== 'ALL' ? ` / ${selectedTopic}` : ''}
            </span>
            {selectedReason !== 'ALL' && (
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => setSelectedReason('ALL')}
              >
                Clear reason filter
              </button>
            )}
          </div>
          <div className="err-reasons-grid">
            {reasonBreakdown.slice(0, 8).map((r) => {
              const pct = Math.max(5, Math.round((r.count / maxReasonCount) * 100));
              const share = Math.round((r.count / totalReasonTags) * 100);
              const active = selectedReason === r.reason;
              return (
                <button
                  key={r.reason}
                  type="button"
                  className={`err-reason-bar-btn ${active ? 'active' : ''}`}
                  onClick={() => setSelectedReason(active ? 'ALL' : r.reason)}
                  title="Click to filter error log by this reason"
                >
                  <div className="bar-item-head">
                    <strong>{r.reason}</strong>
                    <span className="muted">
                      {r.count} ({share}%)
                    </span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Search */}
      <div className="dict-toolbar">
        <div className="search-box" style={{ flex: 1 }}>
          <Search size={16} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search mistake notes, takeaways, questions, or reasons…"
          />
        </div>
      </div>

      {/* Grouped Error Cards */}
      {grouped.length === 0 ? (
        <div className="empty-state">
          <Sparkles size={26} className="accent-text" style={{ marginBottom: 8 }} />
          <h3>{allErrors.length === 0 ? 'Zero errors logged!' : 'No matching errors'}</h3>
          <p>
            {allErrors.length === 0
              ? 'Wrong, missed, partial, and late-solved questions will appear here organized by Subject and Topic.'
              : 'Try clearing your search or choosing a different Subject, Topic, or Reason filter.'}
          </p>
        </div>
      ) : (
        <div className="dict-groups">
          {grouped.map((group) => (
            <div key={group.gKey} className="dict-group">
              <div className="dict-group-header">
                <span className="dict-group-subject">{group.subject}</span>
                <span className="dict-group-sep">/</span>
                <span className="err-group-topic">{group.topic}</span>
                <span className="dict-group-count">
                  {group.items.length} {group.items.length === 1 ? 'error' : 'errors'}
                </span>
              </div>

              <div className="err-list">
                {group.items.map((a) => {
                  const late = a.outcome === 'timed_out' || a.outcome === 'skipped';
                  const statusLabel =
                    a.status === 'right' && late
                      ? 'Right (Late)'
                      : a.status === 'partial' && late
                        ? 'Partial (Late)'
                        : STATUS_LABELS[a.status] || a.status;
                  const imgUrl = getAttemptImageUrl(a);
                  const reasons = Array.isArray(a.failureReasons) ? a.failureReasons : [];

                  return (
                    <div
                      key={a.id}
                      className="err-card"
                      role="button"
                      tabIndex={0}
                      onClick={() => onOpenDetail(a.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenDetail(a.id);
                        }
                      }}
                    >
                      <div className="err-card-main">
                        <div className="err-card-thumb">
                          {imgUrl ? (
                            <img src={imgUrl} alt="Error question screenshot" loading="lazy" />
                          ) : (
                            <FileText size={18} className="muted" />
                          )}
                        </div>

                        <div className="err-card-body">
                          <div className="attempt-meta-line">
                            <span className={`badge badge-${a.status}`}>{statusLabel}</span>
                            {reasons.map((r) => (
                              <span key={r} className="mini-reason-tag">
                                {r}
                              </span>
                            ))}
                            <span className="attempt-time">
                              <Clock size={11} style={{ verticalAlign: '-1px', marginRight: 3 }} />
                              {formatCompactDuration(a.timeSpentSeconds)} · {formatRelativeTime(a.createdAt)}
                            </span>
                          </div>

                          <div className="err-card-question">
                            {a.questionText
                              ? a.questionText.replace(/\s+/g, ' ').slice(0, 150)
                              : <span className="muted">Screenshot question</span>}
                          </div>

                          {a.failureNote && (
                            <div className="err-note-line err-note-mistake">
                              <strong>Mistake:</strong> {a.failureNote}
                            </div>
                          )}

                          {a.reviewNote && (
                            <div className="err-note-line err-note-takeaway">
                              <strong>Takeaway:</strong> {a.reviewNote}
                            </div>
                          )}

                          {(a.userAnswer || a.correctAnswer) && (
                            <div className="err-answers-inline">
                              {a.userAnswer && (
                                <span>
                                  Your ans: <strong>{a.userAnswer.slice(0, 48)}</strong>
                                </span>
                              )}
                              {a.correctAnswer && (
                                <span className="err-correct-inline">
                                  <CheckCircle2 size={12} /> Correct: <strong>{a.correctAnswer.slice(0, 48)}</strong>
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="err-card-actions">
                        <button
                          type="button"
                          className="btn btn-surface btn-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRetry(a);
                          }}
                          title="Retry this question on a fresh countdown"
                        >
                          <RotateCcw size={12} /> Retry
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
