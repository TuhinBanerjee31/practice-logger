import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  RotateCcw,
  Eye,
  EyeOff,
  FileText,
  Clock,
  X,
  ZoomIn,
  CheckCircle2,
  BookOpen,
  Layers
} from 'lucide-react';
import { buildDictionary } from '../lib/dictionary.js';
import { STATUS_LABELS, formatCompactDuration, formatRelativeTime } from '../lib/format.js';

const MASTERY_FILTERS = [
  ['all', 'All'],
  ['needs_work', 'Needs Work'],
  ['mastered', 'Mastered'],
  ['unreviewed', 'Unreviewed'],
  ['has_image', 'Screenshots']
];

function masteryBadge(entry) {
  if (entry.mastery === 'mastered') {
    return { label: 'Mastered', cls: 'badge-right' };
  }
  if (entry.latestStatus === 'right' && entry.latestLate) {
    return { label: 'Right (Late)', cls: 'badge-partial' };
  }
  if (entry.latestStatus === 'partial') {
    return { label: 'Partial', cls: 'badge-partial' };
  }
  if (entry.latestStatus === 'wrong') {
    return { label: 'Wrong', cls: 'badge-wrong' };
  }
  if (entry.latestStatus === 'missed') {
    return { label: 'Missed', cls: 'badge-missed' };
  }
  return { label: STATUS_LABELS[entry.latestStatus] || 'Pending', cls: 'badge-pending_review' };
}

function QuestionDetailModal({ entry, hideAnswers, onRetry, onZoom, onOpenAttempt, onClose }) {
  const [revealAnswer, setRevealAnswer] = useState(!hideAnswers);

  useEffect(() => {
    setRevealAnswer(!hideAnswers);
  }, [hideAnswers, entry.key]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const badge = masteryBadge(entry);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dictModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card modal-detail">
        <div className="modal-header-row">
          <div>
            <div className="detail-badges">
              <span className={`badge ${badge.cls}`}>{badge.label}</span>
              <span className="badge badge-neutral">{entry.subject}</span>
              <span className="badge badge-neutral">{entry.topic}</span>
              <span className="attempt-time" style={{ alignSelf: 'center' }}>
                {entry.attemptCount} {entry.attemptCount === 1 ? 'attempt' : 'attempts'}
              </span>
            </div>
            <h2 id="dictModalTitle">Question Entry</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="detail-body">
          <div className="dv-question-card">
            <div className="dv-section-label">Question</div>
            {entry.imageUrl && (
              <div className="dv-image-wrap">
                <img
                  className="detail-image"
                  src={entry.imageUrl}
                  alt="Question screenshot"
                  onClick={() => onZoom(entry.imageUrl)}
                />
                <span className="zoom-hint">
                  <ZoomIn size={12} /> Click screenshot to zoom
                </span>
              </div>
            )}
            {entry.questionText && (
              <div className="dv-question-text">{entry.questionText}</div>
            )}
          </div>

          <div className="detail-meta-grid">
            <div className="detail-meta-item">
              <div className="label">Attempts</div>
              <div className="value">{entry.attemptCount}×</div>
            </div>
            <div className="detail-meta-item">
              <div className="label">On-Time Wins</div>
              <div className="value">
                {entry.onTimeRights} / {entry.totalScored}
              </div>
            </div>
            <div className="detail-meta-item">
              <div className="label">Best Time</div>
              <div className="value">{formatCompactDuration(entry.bestTimeSeconds)}</div>
            </div>
          </div>

          {(entry.correctAnswer || entry.reviewNote) && (
            <div className="dv-answer-card dv-answer-correct">
              <div className="dict-answer-header">
                <div className="dv-section-label" style={{ marginBottom: 0 }}>
                  <CheckCircle2 size={12} /> Official Answer &amp; Takeaway
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() => setRevealAnswer((v) => !v)}
                >
                  {revealAnswer ? <EyeOff size={13} /> : <Eye size={13} />}
                  <span>{revealAnswer ? 'Hide' : 'Reveal'}</span>
                </button>
              </div>
              {revealAnswer ? (
                <div style={{ marginTop: 8 }}>
                  {entry.correctAnswer && (
                    <div className="dv-answer-value">{entry.correctAnswer}</div>
                  )}
                  {entry.reviewNote && (
                    <p className="dv-note-text" style={{ marginTop: entry.correctAnswer ? 8 : 0 }}>
                      {entry.reviewNote}
                    </p>
                  )}
                </div>
              ) : (
                <div className="muted small-text" style={{ marginTop: 6, fontStyle: 'italic' }}>
                  Answer hidden for self-testing — click Reveal to check.
                </div>
              )}
            </div>
          )}

          {entry.topReasons.length > 0 && (
            <div>
              <div className="dv-section-label">Past Mistake Reasons</div>
              <div className="dv-reason-list">
                {entry.topReasons.map((r) => (
                  <span key={r} className="dv-reason-pill">
                    {r}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="dv-section-label">Attempt Timeline (click to view)</div>
            <div className="dict-timeline">
              {entry.attempts.map((a, idx) => {
                const late = a.outcome === 'timed_out' || a.outcome === 'skipped';
                const label =
                  a.status === 'right' && late
                    ? 'Right (Late)'
                    : a.status === 'partial' && late
                      ? 'Partial (Late)'
                      : STATUS_LABELS[a.status] || a.status;
                return (
                  <button
                    key={a.id}
                    type="button"
                    className="dict-timeline-row"
                    onClick={() => onOpenAttempt(a.id)}
                  >
                    <div className="dict-timeline-left">
                      <span className="dict-timeline-num">#{entry.attempts.length - idx}</span>
                      <span className={`badge badge-${a.status}`}>{label}</span>
                      <span className="attempt-time">{formatRelativeTime(a.createdAt)}</span>
                    </div>
                    <div className="dict-timeline-right">
                      {a.userAnswer && (
                        <span className="dict-timeline-ans">{a.userAnswer.slice(0, 32)}</span>
                      )}
                      <span className="attempt-duration">
                        <Clock size={12} /> {formatCompactDuration(a.timeSpentSeconds)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="modal-actions" style={{ justifyContent: 'space-between' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onClose();
                onRetry(entry);
              }}
            >
              <RotateCcw size={15} /> Practice Again
            </button>
            <button type="button" className="btn btn-surface" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DictionaryView({
  attempts,
  onRetry,
  onZoom,
  onOpenAttempt
}) {
  const [selectedSubject, setSelectedSubject] = useState('ALL');
  const [selectedTopic, setSelectedTopic] = useState('ALL');
  const [masteryFilter, setMasteryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [hideAnswers, setHideAnswers] = useState(false);
  const [openEntryKey, setOpenEntryKey] = useState(null);

  const { totalUnique, entries, subjectTree } = useMemo(
    () => buildDictionary(attempts),
    [attempts]
  );

  const activeSubjectNode = useMemo(
    () => (selectedSubject === 'ALL' ? null : subjectTree.find((s) => s.subject === selectedSubject) || null),
    [selectedSubject, subjectTree]
  );

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (selectedSubject !== 'ALL' && e.subject !== selectedSubject) return false;
      if (selectedTopic !== 'ALL' && e.topic !== selectedTopic) return false;
      if (masteryFilter === 'needs_work' && e.mastery !== 'needs_work') return false;
      if (masteryFilter === 'mastered' && e.mastery !== 'mastered') return false;
      if (masteryFilter === 'unreviewed' && e.mastery !== 'unreviewed') return false;
      if (masteryFilter === 'has_image' && !e.imageUrl) return false;
      if (q) {
        const hay = [
          e.questionText,
          e.subject,
          e.topic,
          e.correctAnswer,
          e.reviewNote,
          ...e.topReasons
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, selectedSubject, selectedTopic, masteryFilter, search]);

  // Group filtered entries by Subject -> Topic
  const grouped = useMemo(() => {
    const map = new Map();
    for (const e of filteredEntries) {
      const groupKey = `${e.subject}|||${e.topic}`;
      let g = map.get(groupKey);
      if (!g) {
        g = { groupKey, subject: e.subject, topic: e.topic, items: [] };
        map.set(groupKey, g);
      }
      g.items.push(e);
    }
    return Array.from(map.values()).sort(
      (a, b) => a.subject.localeCompare(b.subject) || a.topic.localeCompare(b.topic)
    );
  }, [filteredEntries]);

  const openEntry = useMemo(
    () => (openEntryKey ? entries.find((e) => e.key === openEntryKey) || null : null),
    [openEntryKey, entries]
  );

  return (
    <section className="view-section">
      <div className="view-header">
        <div>
          <h1>Question Dictionary</h1>
          <p className="subtitle">
            Unique questions automatically organized by Subject &amp; Topic — revisit, quiz yourself, or re-attempt anytime.
          </p>
        </div>
        <div className="header-actions" style={{ alignItems: 'center' }}>
          <button
            type="button"
            className={`btn btn-sm ${hideAnswers ? 'btn-primary' : 'btn-surface'}`}
            onClick={() => setHideAnswers((v) => !v)}
            title="Hide answers for quick self-quizzing"
          >
            {hideAnswers ? <EyeOff size={14} /> : <Eye size={14} />}
            <span>{hideAnswers ? 'Answers Hidden' : 'Hide Answers'}</span>
          </button>
          <span className="pill-counter">{totalUnique} unique</span>
        </div>
      </div>

      {/* Subject Explorer Pills */}
      {subjectTree.length > 0 && (
        <div className="dict-explorer">
          <div className="dict-pill-row">
            <span className="dict-row-label">
              <Layers size={13} /> Subject
            </span>
            <button
              type="button"
              className={`dict-pill ${selectedSubject === 'ALL' ? 'active' : ''}`}
              onClick={() => {
                setSelectedSubject('ALL');
                setSelectedTopic('ALL');
              }}
            >
              All <span className="dict-count">{totalUnique}</span>
            </button>
            {subjectTree.map((s) => (
              <button
                key={s.subject}
                type="button"
                className={`dict-pill ${selectedSubject === s.subject ? 'active' : ''}`}
                onClick={() => {
                  setSelectedSubject(s.subject);
                  setSelectedTopic('ALL');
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
                className={`dict-pill dict-pill-topic ${selectedTopic === 'ALL' ? 'active' : ''}`}
                onClick={() => setSelectedTopic('ALL')}
              >
                All Topics <span className="dict-count">{activeSubjectNode.count}</span>
              </button>
              {activeSubjectNode.topics.map((t) => (
                <button
                  key={t.topic}
                  type="button"
                  className={`dict-pill dict-pill-topic ${selectedTopic === t.topic ? 'active' : ''}`}
                  onClick={() => setSelectedTopic(t.topic)}
                >
                  <span>{t.topic}</span>
                  <span className="dict-count">{t.count}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Search & Mastery Filters */}
      <div className="dict-toolbar">
        <div className="search-box" style={{ flex: 1 }}>
          <Search size={16} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search unique questions, answers, topics, takeaways…"
          />
        </div>
        <div className="status-pills" style={{ marginBottom: 0 }}>
          {MASTERY_FILTERS.map(([val, label]) => (
            <button
              key={val}
              type="button"
              className={`status-pill ${masteryFilter === val ? 'active' : ''}`}
              onClick={() => setMasteryFilter(val)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Question Bank */}
      {grouped.length === 0 ? (
        <div className="empty-state">
          <BookOpen size={26} className="accent-text" style={{ marginBottom: 8 }} />
          <h3>{totalUnique === 0 ? 'Your dictionary is empty' : 'No matching questions'}</h3>
          <p>
            {totalUnique === 0
              ? 'Practice a question and it will automatically be saved here under its Subject and Topic.'
              : 'Try clearing your search or choosing a different Subject / Topic.'}
          </p>
        </div>
      ) : (
        <div className="dict-groups">
          {grouped.map((group) => (
            <div key={group.groupKey} className="dict-group">
              <div className="dict-group-header">
                <span className="dict-group-subject">{group.subject}</span>
                <span className="dict-group-sep">/</span>
                <span className="dict-group-topic">{group.topic}</span>
                <span className="dict-group-count">
                  {group.items.length} {group.items.length === 1 ? 'question' : 'questions'}
                </span>
              </div>

              <div className="dict-grid">
                {group.items.map((entry) => {
                  const badge = masteryBadge(entry);
                  return (
                    <div
                      key={entry.key}
                      className="dict-card"
                      role="button"
                      tabIndex={0}
                      onClick={() => setOpenEntryKey(entry.key)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setOpenEntryKey(entry.key);
                        }
                      }}
                    >
                      <div className="dict-card-top">
                        <div className="dict-card-thumb">
                          {entry.imageUrl ? (
                            <img src={entry.imageUrl} alt="Question preview" loading="lazy" />
                          ) : (
                            <FileText size={18} className="muted" />
                          )}
                        </div>
                        <div className="dict-card-body">
                          <div className="dict-card-badges">
                            <span className={`badge ${badge.cls}`}>{badge.label}</span>
                            <span className="attempt-time">{entry.attemptCount}×</span>
                          </div>
                          <div className="dict-card-text">
                            {entry.questionText
                              ? entry.questionText.replace(/\s+/g, ' ').slice(0, 120)
                              : <span className="muted">Screenshot question</span>}
                          </div>
                        </div>
                      </div>

                      {entry.correctAnswer && !hideAnswers && (
                        <div className="dict-card-ans">
                          <CheckCircle2 size={12} />
                          <span>{entry.correctAnswer.slice(0, 60)}</span>
                        </div>
                      )}

                      <div className="dict-card-foot">
                        <div className="dict-card-meta">
                          {entry.bestTimeSeconds != null && (
                            <span className="attempt-duration">
                              <Clock size={11} /> Best {formatCompactDuration(entry.bestTimeSeconds)}
                            </span>
                          )}
                          <span className="attempt-time">
                            {formatRelativeTime(entry.lastPracticedAt)}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-surface btn-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRetry(entry);
                          }}
                          title="Start a fresh countdown for this question"
                        >
                          <RotateCcw size={12} /> Practice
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

      {openEntry && (
        <QuestionDetailModal
          entry={openEntry}
          hideAnswers={hideAnswers}
          onRetry={onRetry}
          onZoom={onZoom}
          onOpenAttempt={(id) => {
            setOpenEntryKey(null);
            onOpenAttempt(id);
          }}
          onClose={() => setOpenEntryKey(null)}
        />
      )}
    </section>
  );
}
