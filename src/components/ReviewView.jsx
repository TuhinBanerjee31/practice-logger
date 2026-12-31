import React, { useMemo, useState } from 'react';
import { Check, Minus, X, MoreHorizontal, Sparkles, Clock, Trash2, CheckCircle2, XCircle } from 'lucide-react';
import { formatCompactDuration, formatRelativeTime, getAttemptImageUrl } from '../lib/format.js';

const OPTIONS = ['A', 'B', 'C', 'D'];

function normalizeOption(val) {
  const clean = String(val || '').trim().toUpperCase();
  return OPTIONS.includes(clean) ? clean : '';
}

function ReviewCard({ attempt, defaultReasons, onGrade, onDelete, onZoom, onOpenDetail }) {
  const isMissed = attempt.status === 'missed';
  const isUnfinished = attempt.status === 'in_progress';
  const isLate = attempt.outcome === 'timed_out' || attempt.outcome === 'skipped';

  const normalizedUserAns = normalizeOption(attempt.userAnswer);

  const [userAnswer, setUserAnswer] = useState(attempt.userAnswer || '');
  const [correctAnswer, setCorrectAnswer] = useState(normalizeOption(attempt.correctAnswer) || attempt.correctAnswer || '');
  const [reviewNote, setReviewNote] = useState(attempt.reviewNote || '');
  const [selectedReasons, setSelectedReasons] = useState(
    () => new Set(Array.isArray(attempt.failureReasons) ? attempt.failureReasons : [])
  );
  const [saving, setSaving] = useState(false);

  const normalizedCorrectAns = normalizeOption(correctAnswer);
  const isPendingMcq = !isMissed && !isUnfinished && Boolean(normalizedUserAns);
  const isMatch = isPendingMcq && Boolean(normalizedCorrectAns) && normalizedCorrectAns === normalizedUserAns;
  const isMismatch = isPendingMcq && Boolean(normalizedCorrectAns) && normalizedCorrectAns !== normalizedUserAns;

  const toggleReason = (r) => {
    setSelectedReasons((prev) => {
      const next = new Set(prev);
      if (next.has(r)) next.delete(r);
      else next.add(r);
      return next;
    });
  };

  const handleGrade = async (status, extra = {}) => {
    setSaving(true);
    try {
      const payload = {
        status,
        correctAnswer: String(extra.correctAnswer ?? correctAnswer).trim(),
        reviewNote: reviewNote.trim(),
        reviewedAt: new Date().toISOString(),
        ...extra
      };
      if (isMissed || isUnfinished) {
        payload.userAnswer = userAnswer.trim();
      }
      if (status !== 'right' && selectedReasons.size > 0) {
        payload.failureReasons = Array.from(selectedReasons);
      } else if (isMissed && selectedReasons.size > 0) {
        payload.failureReasons = Array.from(selectedReasons);
      }
      await onGrade(attempt.id, payload);
    } finally {
      setSaving(false);
    }
  };

  const handlePickCorrectOption = async (opt) => {
    setCorrectAnswer(opt);
    // For on-time pending MCQ answers, auto-mark Right immediately when it matches!
    if (isPendingMcq && opt === normalizedUserAns && !saving) {
      await handleGrade('right', { correctAnswer: opt });
    }
  };

  const imgUrl = getAttemptImageUrl(attempt);
  const chipReasons = Array.from(new Set([...defaultReasons.slice(0, 6), ...selectedReasons]));

  return (
    <div className="review-card">
      <div className="review-question-box">
        <div className="attempt-meta-line">
          <span className={`badge badge-${attempt.status}`}>
            {isUnfinished ? 'Unfinished' : isMissed ? 'Missed / Timed Out' : 'Pending Answer'}
          </span>
          <span className="badge badge-neutral">{attempt.subject || 'General'}</span>
          {attempt.topic && <span className="attempt-topic">{attempt.topic}</span>}
          <span className="attempt-time">
            {formatCompactDuration(attempt.timeSpentSeconds)} · {formatRelativeTime(attempt.createdAt)}
          </span>
        </div>

        {imgUrl && (
          <img
            className="review-image"
            src={imgUrl}
            alt="Question screenshot"
            onClick={() => onZoom(imgUrl)}
          />
        )}
        {attempt.questionText && <div className="review-text">{attempt.questionText}</div>}

        {attempt.failureNote && (
          <div className="review-reflection-box">
            <div className="review-reflection-label">Your reflection note</div>
            <div>{attempt.failureNote}</div>
          </div>
        )}
      </div>

      <div className="review-grading-box">
        {(isMissed || isLate) && (
          <div className="late-penalty-banner">
            <Clock size={14} />
            <span>
              {attempt.outcome === 'skipped' ? 'Marked unsolved' : 'Time ran out'} — still counts negatively against your accuracy even if you solve it right later.
            </span>
          </div>
        )}

        {isMissed || isUnfinished ? (
          <div className="field-group" style={{ marginBottom: 0 }}>
            <label>
              {isUnfinished ? 'Your option (if you solved it)' : 'After-review option (optional)'}
            </label>
            <div className="mcq-inline-row">
              {OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`mcq-mini-btn ${normalizeOption(userAnswer) === opt ? 'selected' : ''}`}
                  onClick={() => setUserAnswer(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="your-answer-box">
            <div className="your-answer-label">Your Selected Option</div>
            <div className="your-answer-value">
              {normalizedUserAns ? `Option ${normalizedUserAns}` : attempt.userAnswer || '—'}
            </div>
          </div>
        )}

        <div className="field-group" style={{ marginBottom: 0 }}>
          <label>
            Correct option{' '}
            <span className="muted">
              {isPendingMcq ? '(matching your option auto-marks Right)' : '(optional)'}
            </span>
          </label>
          <div className="mcq-inline-row">
            {OPTIONS.map((opt) => {
              const selected = normalizedCorrectAns === opt;
              const isUserPick = isPendingMcq && opt === normalizedUserAns;
              let cls = 'mcq-mini-btn';
              if (selected && isMatch) cls += ' match';
              else if (selected && isMismatch) cls += ' correct-choice';
              else if (selected) cls += ' selected';
              else if (isUserPick && isMismatch) cls += ' user-wrong';
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={saving}
                  className={cls}
                  onClick={() => handlePickCorrectOption(opt)}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        {isMatch && (
          <div className="match-banner match-ok">
            <CheckCircle2 size={15} />
            <span>Matched! Option {normalizedUserAns} — marking Right…</span>
          </div>
        )}

        {isMismatch && (
          <div className="match-banner match-wrong">
            <XCircle size={15} />
            <span>
              Didn't match — you picked <strong>{normalizedUserAns}</strong>, correct is{' '}
              <strong>{normalizedCorrectAns}</strong>. Tag why below &amp; mark Wrong.
            </span>
          </div>
        )}

        <div className="field-group" style={{ marginBottom: 0 }}>
          <label>
            Takeaway / note <span className="muted">(optional)</span>
          </label>
          <textarea
            rows={2}
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder="What to remember for next time…"
          />
        </div>

        <div>
          <div className="muted" style={{ fontSize: 11.5, marginBottom: 6, fontWeight: 600 }}>
            {isMissed ? 'Reasons logged:' : 'If wrong or partial, tag why (optional):'}
          </div>
          <div className="reason-chips" style={{ marginBottom: 0, gap: 5 }}>
            {chipReasons.map((r) => (
              <button
                key={r}
                type="button"
                className={`reason-chip reason-chip-sm ${selectedReasons.has(r) ? 'selected' : ''}`}
                onClick={() => toggleReason(r)}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {isUnfinished ? (
          <div className="grade-buttons">
            <button
              type="button"
              className="btn btn-right"
              disabled={saving}
              onClick={() =>
                handleGrade('pending_review', {
                  outcome: 'answered',
                  reviewedAt: null,
                  timeSpentSeconds: attempt.timeSpentSeconds ?? attempt.solveDurationSeconds
                })
              }
            >
              <Check size={15} /> Save Answer
            </button>
            <button
              type="button"
              className="btn btn-partial"
              disabled={saving}
              onClick={() =>
                handleGrade('missed', {
                  outcome: 'timed_out',
                  timeSpentSeconds: attempt.timeSpentSeconds ?? attempt.solveDurationSeconds
                })
              }
            >
              <Clock size={15} /> Mark Missed
            </button>
            <button
              type="button"
              className="btn btn-wrong"
              disabled={saving}
              onClick={() => onDelete?.(attempt.id)}
            >
              <Trash2 size={15} /> Discard
            </button>
          </div>
        ) : isMissed ? (
          <div className="grade-buttons">
            <button
              type="button"
              className="btn btn-right"
              disabled={saving}
              title="Counts as solved late — still earns 0% accuracy credit"
              onClick={() => handleGrade('right')}
            >
              <Check size={15} /> Right (Late)
            </button>
            <button
              type="button"
              className="btn btn-wrong"
              disabled={saving}
              onClick={() => handleGrade('wrong')}
            >
              <X size={15} /> Wrong
            </button>
            <button
              type="button"
              className="btn btn-surface"
              disabled={saving}
              onClick={() => handleGrade('missed')}
            >
              <Check size={15} /> Reviewed
            </button>
          </div>
        ) : (
          <div className="grade-buttons">
            <button
              type="button"
              className="btn btn-right"
              disabled={saving}
              onClick={() => handleGrade('right')}
            >
              <Check size={16} /> Right
            </button>
            <button
              type="button"
              className="btn btn-partial"
              disabled={saving}
              onClick={() => handleGrade('partial')}
            >
              <Minus size={16} /> Partial
            </button>
            <button
              type="button"
              className="btn btn-wrong"
              disabled={saving}
              onClick={() => handleGrade('wrong')}
            >
              <X size={16} /> {isMismatch ? 'Save Wrong' : 'Wrong'}
            </button>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => onOpenDetail(attempt.id)}
          >
            <MoreHorizontal size={14} /> More options
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ReviewView({ attempts, defaultReasons, onGrade, onDelete, onZoom, onOpenDetail }) {
  const [filter, setFilter] = useState('all');

  const pendingList = useMemo(
    () => attempts.filter((a) => a.status === 'pending_review'),
    [attempts]
  );
  const missedList = useMemo(
    () => attempts.filter((a) => a.status === 'missed' && !a.reviewedAt),
    [attempts]
  );
  const unfinishedList = useMemo(
    () => attempts.filter((a) => a.status === 'in_progress'),
    [attempts]
  );

  const visible = useMemo(() => {
    if (filter === 'pending') return pendingList;
    if (filter === 'missed') return missedList;
    if (filter === 'unfinished') return unfinishedList;
    return [...pendingList, ...missedList, ...unfinishedList];
  }, [filter, pendingList, missedList, unfinishedList]);

  const totalCount = pendingList.length + missedList.length + unfinishedList.length;

  return (
    <section className="view-section">
      <div className="view-header">
        <div>
          <h1>Review Queue</h1>
          <p className="subtitle">
            Pick the correct option (A–D) — if it matches your selected option, it's automatically marked Right.
          </p>
        </div>
        <span className="pill-counter">{totalCount} to review</span>
      </div>

      <div className="status-pills" style={{ marginBottom: 16 }}>
        <button
          type="button"
          className={`status-pill ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All ({totalCount})
        </button>
        <button
          type="button"
          className={`status-pill ${filter === 'pending' ? 'active' : ''}`}
          onClick={() => setFilter('pending')}
        >
          Pending Answer ({pendingList.length})
        </button>
        <button
          type="button"
          className={`status-pill ${filter === 'missed' ? 'active' : ''}`}
          onClick={() => setFilter('missed')}
        >
          Missed / Timed Out ({missedList.length})
        </button>
        {unfinishedList.length > 0 && (
          <button
            type="button"
            className={`status-pill ${filter === 'unfinished' ? 'active' : ''}`}
            onClick={() => setFilter('unfinished')}
          >
            Unfinished ({unfinishedList.length})
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="empty-state">
          <Sparkles size={26} className="accent-text" style={{ marginBottom: 8 }} />
          <h3>All caught up!</h3>
          <p>
            {filter === 'pending'
              ? 'No answered questions waiting to be graded.'
              : filter === 'missed'
                ? 'No unreviewed missed or timed-out questions.'
                : 'Answered, missed, and timed-out questions waiting for review will appear here.'}
          </p>
        </div>
      ) : (
        <div className="review-list">
          {visible.map((a) => (
            <ReviewCard
              key={a.id}
              attempt={a}
              defaultReasons={defaultReasons}
              onGrade={onGrade}
              onDelete={onDelete}
              onZoom={onZoom}
              onOpenDetail={onOpenDetail}
            />
          ))}
        </div>
      )}
    </section>
  );
}
