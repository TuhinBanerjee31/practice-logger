import React, { useState } from 'react';
import { Check, Minus, X, MoreHorizontal, Sparkles } from 'lucide-react';
import { formatCompactDuration, formatRelativeTime, getAttemptImageUrl } from '../lib/format.js';

function ReviewCard({ attempt, defaultReasons, onGrade, onZoom, onOpenDetail }) {
  const [correctAnswer, setCorrectAnswer] = useState(attempt.correctAnswer || '');
  const [reviewNote, setReviewNote] = useState(attempt.reviewNote || '');
  const [selectedReasons, setSelectedReasons] = useState(() => new Set());
  const [saving, setSaving] = useState(false);

  const toggleReason = (r) => {
    setSelectedReasons((prev) => {
      const next = new Set(prev);
      if (next.has(r)) next.delete(r);
      else next.add(r);
      return next;
    });
  };

  const handleGrade = async (status) => {
    setSaving(true);
    try {
      await onGrade(attempt.id, {
        status,
        correctAnswer: correctAnswer.trim(),
        reviewNote: reviewNote.trim(),
        failureReasons: status !== 'right' && selectedReasons.size > 0 ? Array.from(selectedReasons) : undefined,
        reviewedAt: new Date().toISOString()
      });
    } finally {
      setSaving(false);
    }
  };

  const imgUrl = getAttemptImageUrl(attempt);

  return (
    <div className="review-card">
      <div className="review-question-box">
        <div className="attempt-meta-line">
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
      </div>

      <div className="review-grading-box">
        <div className="your-answer-box">
          <div className="your-answer-label">Your Answer</div>
          <div className="your-answer-value">{attempt.userAnswer || '—'}</div>
        </div>

        <div className="field-group" style={{ marginBottom: 0 }}>
          <label>
            Correct answer <span className="muted">(optional)</span>
          </label>
          <input
            type="text"
            value={correctAnswer}
            onChange={(e) => setCorrectAnswer(e.target.value)}
            placeholder="Enter official answer…"
          />
        </div>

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
            If wrong or partial, tag why (optional):
          </div>
          <div className="reason-chips" style={{ marginBottom: 0, gap: 5 }}>
            {defaultReasons.slice(0, 6).map((r) => (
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
            <X size={16} /> Wrong
          </button>
        </div>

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

export default function ReviewView({ attempts, defaultReasons, onGrade, onZoom, onOpenDetail }) {
  const pending = attempts.filter((a) => a.status === 'pending_review');

  return (
    <section className="view-section">
      <div className="view-header">
        <div>
          <h1>Review Queue</h1>
          <p className="subtitle">Check your submitted answers and mark them Right, Partial, or Wrong.</p>
        </div>
        <span className="pill-counter">{pending.length} pending</span>
      </div>

      {pending.length === 0 ? (
        <div className="empty-state">
          <Sparkles size={26} className="accent-text" style={{ marginBottom: 8 }} />
          <h3>All caught up!</h3>
          <p>Answered questions waiting to be marked Right or Wrong will show up here.</p>
        </div>
      ) : (
        <div className="review-list">
          {pending.map((a) => (
            <ReviewCard
              key={a.id}
              attempt={a}
              defaultReasons={defaultReasons}
              onGrade={onGrade}
              onZoom={onZoom}
              onOpenDetail={onOpenDetail}
            />
          ))}
        </div>
      )}
    </section>
  );
}
