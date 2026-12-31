import React, { useEffect, useState } from 'react';
import {
  X,
  RotateCcw,
  Trash2,
  Pencil,
  Clock,
  ZoomIn,
  CheckCircle2,
  AlertCircle,
  BookOpen
} from 'lucide-react';
import { STATUS_LABELS, formatCompactDuration, formatRelativeTime, getAttemptImageUrl } from '../lib/format.js';
import TopicCombobox from './TopicCombobox.jsx';

function formatOutcomeLabel(outcome) {
  if (outcome === 'timed_out') return 'Timed out';
  if (outcome === 'skipped') return 'Marked unsolved';
  if (outcome === 'answered') return 'Answered on time';
  if (outcome === 'in_progress') return 'In progress';
  return String(outcome || '—').replace('_', ' ');
}

export default function DetailModal({
  attempt,
  subjects,
  getTopicsForSubject,
  defaultReasons,
  onSave,
  onDelete,
  onRetry,
  onZoom,
  onClose
}) {
  const [editing, setEditing] = useState(false);

  const [subject, setSubject] = useState(attempt.subject || 'General');
  const [topic, setTopic] = useState(attempt.topic || '');
  const [status, setStatus] = useState(attempt.status || 'pending_review');
  const [userAnswer, setUserAnswer] = useState(attempt.userAnswer || '');
  const [correctAnswer, setCorrectAnswer] = useState(attempt.correctAnswer || '');
  const [failureNote, setFailureNote] = useState(attempt.failureNote || '');
  const [reviewNote, setReviewNote] = useState(attempt.reviewNote || '');
  const [selectedReasons, setSelectedReasons] = useState(
    () => new Set(Array.isArray(attempt.failureReasons) ? attempt.failureReasons : [])
  );
  const [saving, setSaving] = useState(false);

  // Sync draft state if switching attempts
  useEffect(() => {
    setSubject(attempt.subject || 'General');
    setTopic(attempt.topic || '');
    setStatus(attempt.status || 'pending_review');
    setUserAnswer(attempt.userAnswer || '');
    setCorrectAnswer(attempt.correctAnswer || '');
    setFailureNote(attempt.failureNote || '');
    setReviewNote(attempt.reviewNote || '');
    setSelectedReasons(new Set(Array.isArray(attempt.failureReasons) ? attempt.failureReasons : []));
    setEditing(false);
  }, [attempt]);

  const allReasons = Array.from(new Set([...defaultReasons, ...selectedReasons]));
  const existingReasons = Array.isArray(attempt.failureReasons) ? attempt.failureReasons : [];
  const isLate = attempt.outcome === 'timed_out' || attempt.outcome === 'skipped';
  const statusText =
    attempt.status === 'right' && isLate
      ? 'Right (Late)'
      : attempt.status === 'partial' && isLate
        ? 'Partial (Late)'
        : STATUS_LABELS[attempt.status] || attempt.status;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (editing) setEditing(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing, onClose]);

  const toggleReason = (r) => {
    setSelectedReasons((prev) => {
      const next = new Set(prev);
      if (next.has(r)) next.delete(r);
      else next.add(r);
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(attempt.id, {
        subject: subject.trim() || 'General',
        topic: topic.trim(),
        status,
        userAnswer: userAnswer.trim(),
        correctAnswer: correctAnswer.trim(),
        failureReasons: Array.from(selectedReasons),
        failureNote: failureNote.trim(),
        reviewNote: reviewNote.trim(),
        reviewedAt: ['right', 'wrong', 'partial'].includes(status)
          ? attempt.reviewedAt || new Date().toISOString()
          : attempt.reviewedAt
      });
    } finally {
      setSaving(false);
    }
  };

  const imgUrl = getAttemptImageUrl(attempt);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detailModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card modal-detail">
        <div className="modal-header-row">
          <div>
            <div className="detail-badges">
              <span className={`badge badge-${attempt.status}`}>{statusText}</span>
              <span className="badge badge-neutral">{attempt.subject || 'General'}</span>
              {attempt.topic && <span className="badge badge-neutral">{attempt.topic}</span>}
              <span className="attempt-time" style={{ alignSelf: 'center' }}>
                {formatRelativeTime(attempt.createdAt)}
              </span>
            </div>
            <h2 id="detailModalTitle">{editing ? 'Edit Attempt' : 'Attempt Summary'}</h2>
          </div>

          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {!editing && (
              <button
                type="button"
                className="btn btn-surface btn-xs"
                onClick={() => setEditing(true)}
                title="Edit this attempt"
              >
                <Pencil size={13} /> Edit
              </button>
            )}
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <X size={16} />
            </button>
          </div>
        </div>

        {!editing ? (
          /* ---------- CLEAN READ-ONLY VIEW ---------- */
          <div className="detail-body">
            {isLate && (
              <div className="late-penalty-banner">
                <Clock size={14} />
                <span>
                  {attempt.outcome === 'skipped' ? 'Originally marked unsolved' : 'Originally timed out'} — counts as 0% toward accuracy even if solved right later.
                </span>
              </div>
            )}

            {(imgUrl || attempt.questionText) && (
              <div className="dv-question-card">
                <div className="dv-section-label">Question</div>
                {imgUrl && (
                  <div className="dv-image-wrap">
                    <img
                      className="detail-image"
                      src={imgUrl}
                      alt="Question screenshot"
                      onClick={() => onZoom(imgUrl)}
                    />
                    <span className="zoom-hint">
                      <ZoomIn size={12} /> Click screenshot to zoom
                    </span>
                  </div>
                )}
                {attempt.questionText && (
                  <div className="dv-question-text">{attempt.questionText}</div>
                )}
              </div>
            )}

            <div className="dv-answers-grid">
              <div className={`dv-answer-card ${attempt.userAnswer ? 'dv-answer-user' : 'dv-answer-empty'}`}>
                <div className="dv-section-label">Your Answer</div>
                <div className="dv-answer-value">
                  {attempt.userAnswer || <span className="muted">No answer submitted</span>}
                </div>
              </div>

              <div className={`dv-answer-card ${attempt.correctAnswer ? 'dv-answer-correct' : 'dv-answer-empty'}`}>
                <div className="dv-section-label">
                  <CheckCircle2 size={12} /> Correct Answer
                </div>
                <div className="dv-answer-value">
                  {attempt.correctAnswer || <span className="muted">Not added yet</span>}
                </div>
              </div>
            </div>

            <div className="detail-meta-grid">
              <div className="detail-meta-item">
                <div className="label">Time Spent</div>
                <div className="value">
                  {formatCompactDuration(attempt.timeSpentSeconds)} /{' '}
                  {formatCompactDuration(attempt.solveDurationSeconds)}
                </div>
              </div>
              <div className="detail-meta-item">
                <div className="label">Outcome</div>
                <div className="value">{formatOutcomeLabel(attempt.outcome)}</div>
              </div>
              <div className="detail-meta-item">
                <div className="label">Answer Window</div>
                <div className="value">{attempt.answerWindowSeconds || 15}s</div>
              </div>
            </div>

            {(existingReasons.length > 0 || attempt.failureNote) && (
              <div className="dv-note-card dv-note-danger">
                <div className="dv-section-label">
                  <AlertCircle size={12} /> Why Missed / Wrong
                </div>
                {existingReasons.length > 0 && (
                  <div className="dv-reason-list">
                    {existingReasons.map((r) => (
                      <span key={r} className="dv-reason-pill">
                        {r}
                      </span>
                    ))}
                  </div>
                )}
                {attempt.failureNote && (
                  <p className="dv-note-text">{attempt.failureNote}</p>
                )}
              </div>
            )}

            {attempt.reviewNote && (
              <div className="dv-note-card dv-note-accent">
                <div className="dv-section-label">
                  <BookOpen size={12} /> Key Takeaway / Review Note
                </div>
                <p className="dv-note-text">{attempt.reviewNote}</p>
              </div>
            )}

            <div className="modal-actions" style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-sm"
                  onClick={() => onDelete(attempt.id)}
                >
                  <Trash2 size={14} /> Delete
                </button>
                <button
                  type="button"
                  className="btn btn-surface btn-sm"
                  onClick={() => onRetry(attempt)}
                >
                  <RotateCcw size={14} /> Re-attempt
                </button>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-surface"
                  onClick={() => setEditing(true)}
                >
                  <Pencil size={14} /> Edit
                </button>
                <button type="button" className="btn btn-primary" onClick={onClose}>
                  Done
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ---------- EDITABLE FORM MODE ---------- */
          <div className="detail-body">
            {isLate && (
              <div className="late-penalty-banner">
                <Clock size={14} />
                <span>
                  {attempt.outcome === 'skipped' ? 'Originally skipped' : 'Originally timed out'} — still counts as 0% toward accuracy even if marked Right or Partial.
                </span>
              </div>
            )}

            <div className="settings-grid-2">
              <div className="field-group">
                <label>Subject</label>
                <select value={subject} onChange={(e) => setSubject(e.target.value)}>
                  {subjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                  {subject && !subjects.some((s) => s.toLowerCase() === subject.toLowerCase()) && (
                    <option value={subject}>{subject}</option>
                  )}
                </select>
              </div>
              <div className="field-group">
                <label>Topic</label>
                <TopicCombobox
                  value={topic}
                  onChange={setTopic}
                  topics={getTopicsForSubject ? getTopicsForSubject(subject) : []}
                  placeholder="Select or type topic"
                  className="topic-combobox-field"
                />
              </div>
            </div>

            <div className="settings-grid-2">
              <div className="field-group">
                <label>Status</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="pending_review">Pending Review</option>
                  <option value="right">Right</option>
                  <option value="partial">Partial</option>
                  <option value="wrong">Wrong</option>
                  <option value="missed">Missed</option>
                </select>
              </div>
              <div className="field-group">
                <label>Your Answer</label>
                <input
                  type="text"
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  placeholder="—"
                />
              </div>
            </div>

            <div className="field-group">
              <label>Correct Answer / Key Takeaway</label>
              <input
                type="text"
                value={correctAnswer}
                onChange={(e) => setCorrectAnswer(e.target.value)}
                placeholder="Add the correct answer…"
              />
            </div>

            <div className="field-group">
              <label>Why missed / wrong</label>
              <div className="reason-chips" style={{ marginBottom: 0 }}>
                {allReasons.map((r) => (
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

            <div className="field-group">
              <label>Reflection / Mistake Note</label>
              <textarea
                rows={2}
                value={failureNote}
                onChange={(e) => setFailureNote(e.target.value)}
                placeholder="Why did you miss it?"
              />
            </div>

            <div className="field-group">
              <label>Review Note</label>
              <textarea
                rows={2}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Extra notes after checking solution…"
              />
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setEditing(false)}
              >
                Cancel
              </button>
              <button type="button" className="btn btn-primary" disabled={saving} onClick={handleSave}>
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
