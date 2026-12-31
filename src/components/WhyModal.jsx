import React, { useEffect, useState } from 'react';
import { Plus, ArrowRight } from 'lucide-react';

export default function WhyModal({
  attempt,
  outcome,
  defaultReasons,
  onAddGlobalReason,
  onSave,
  onSkip
}) {
  const [selected, setSelected] = useState(() =>
    outcome === 'timed_out' ? new Set(['Time ran out']) : new Set()
  );
  const [customReason, setCustomReason] = useState('');
  const [extraReasons, setExtraReasons] = useState([]);
  const [note, setNote] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');

  const allReasons = Array.from(new Set([...defaultReasons, ...extraReasons, ...selected]));

  const toggleReason = (reason) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(reason)) next.delete(reason);
      else next.add(reason);
      return next;
    });
  };

  const handleAddCustom = () => {
    const val = customReason.trim().slice(0, 48);
    if (!val) return;
    setExtraReasons((prev) => (prev.includes(val) ? prev : [...prev, val]));
    setSelected((prev) => {
      const next = new Set(prev);
      next.add(val);
      return next;
    });
    onAddGlobalReason?.(val);
    setCustomReason('');
  };

  useEffect(() => {
    document.title = 'Log reflection — Practice Logger';
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        onSave({
          failureReasons: Array.from(selected),
          failureNote: note.trim(),
          correctAnswer: correctAnswer.trim()
        });
        return;
      }
      const tag = e.target?.tagName || '';
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (!isTyping && e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (allReasons[idx]) {
          e.preventDefault();
          toggleReason(allReasons[idx]);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="whyModalTitle">
      <div className="modal-card modal-why">
        <div className="why-header">
          <span className="badge badge-danger">
            {outcome === 'timed_out'
              ? `Answer window expired (${attempt.answerWindowSeconds || 15}s)`
              : 'Marked unsolved'}
          </span>
          <h2 id="whyModalTitle">Why weren't you able to answer it?</h2>
          <p className="modal-desc">
            Take a quick honest second to log the reason — this helps you fix weak spots fast.
          </p>
        </div>

        <div className="reason-section-label">
          Select one or more reasons <span className="muted">(press 1–9)</span>
        </div>
        <div className="reason-chips">
          {allReasons.map((r, i) => (
            <button
              key={r}
              type="button"
              className={`reason-chip ${selected.has(r) ? 'selected' : ''}`}
              onClick={() => toggleReason(r)}
            >
              {i < 9 && <span className="reason-key">{i + 1}</span>}
              <span>{r}</span>
            </button>
          ))}
        </div>

        <div className="inline-add-row">
          <input
            type="text"
            value={customReason}
            onChange={(e) => setCustomReason(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustom();
              }
            }}
            placeholder="Add a custom reason…"
            maxLength={48}
          />
          <button type="button" className="btn btn-surface btn-sm" onClick={handleAddCustom}>
            <Plus size={14} /> Add
          </button>
        </div>

        <div className="field-group">
          <label htmlFor="whyNoteInput">
            What happened / what to remember next time? <span className="muted">(optional)</span>
          </label>
          <textarea
            id="whyNoteInput"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Got stuck differentiating the denominator, need to revise chain rule…"
          />
        </div>

        <div className="field-group">
          <label>
            Correct option <span className="muted">(optional — can add later)</span>
          </label>
          <div className="mcq-inline-row">
            {['A', 'B', 'C', 'D'].map((opt) => (
              <button
                key={opt}
                type="button"
                className={`mcq-mini-btn ${correctAnswer.trim().toUpperCase() === opt ? 'selected' : ''}`}
                onClick={() => setCorrectAnswer(correctAnswer.trim().toUpperCase() === opt ? '' : opt)}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onSkip}>
            Skip reflection
          </button>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() =>
              onSave({
                failureReasons: Array.from(selected),
                failureNote: note.trim(),
                correctAnswer: correctAnswer.trim()
              })
            }
          >
            <span>Save &amp; Next Question</span>
            <ArrowRight size={15} />
            <span className="btn-kbd">Ctrl+↵</span>
          </button>
        </div>
      </div>
    </div>
  );
}
