import React, { useEffect, useRef, useState } from 'react';
import { Send, HelpCircle } from 'lucide-react';
import { playTickSound } from '../lib/audio.js';

const OPTIONS = ['A', 'B', 'C', 'D'];

export default function AnswerModal({
  attempt,
  triggeredEarly,
  soundEnabled,
  onSubmit,
  onCantSolve,
  onExpired
}) {
  const windowSec = attempt.answerWindowSeconds || 15;
  const durationMs = windowSec * 1000;
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const [selectedOption, setSelectedOption] = useState('');
  const selectedRef = useRef('');
  const endAtRef = useRef(Date.now() + durationMs);
  const lastTickRef = useRef(-1);
  const expiredRef = useRef(false);

  useEffect(() => {
    selectedRef.current = selectedOption;
  }, [selectedOption]);

  useEffect(() => {
    const id = setInterval(() => {
      if (expiredRef.current) return;
      const rem = endAtRef.current - Date.now();
      const clamped = Math.max(0, rem);
      setRemainingMs(clamped);
      const secLeft = Math.ceil(clamped / 1000);
      document.title = `[${secLeft}s] ANSWER NOW! — Practice Logger`;

      if (secLeft > 0 && secLeft <= 3 && secLeft !== lastTickRef.current) {
        lastTickRef.current = secLeft;
        playTickSound(soundEnabled);
      }

      if (rem <= 0) {
        expiredRef.current = true;
        clearInterval(id);
        const picked = selectedRef.current;
        if (picked) {
          onSubmit(picked, true);
        } else {
          onExpired();
        }
      }
    }, 50);
    return () => clearInterval(id);
  }, [soundEnabled, onExpired, onSubmit]);

  const handleConfirm = (optionToSubmit = selectedRef.current) => {
    if (!optionToSubmit || expiredRef.current) return;
    expiredRef.current = true;
    onSubmit(optionToSubmit, false);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (expiredRef.current) return;
      const key = e.key.toUpperCase();
      if (OPTIONS.includes(key)) {
        e.preventDefault();
        setSelectedOption(key);
        return;
      }
      if (e.key >= '1' && e.key <= '4') {
        e.preventDefault();
        setSelectedOption(OPTIONS[Number(e.key) - 1]);
        return;
      }
      if (e.key === 'Enter' && selectedRef.current) {
        e.preventDefault();
        handleConfirm(selectedRef.current);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const secLeft = Math.ceil(remainingMs / 1000);
  const pct = durationMs > 0 ? (remainingMs / durationMs) * 100 : 0;
  const urgent = secLeft <= 4;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="answerModalTitle">
      <div className={`modal-card modal-answer ${urgent ? 'urgent' : ''}`}>
        <div className="answer-countdown-track">
          <div
            className={`answer-countdown-fill ${urgent ? 'urgent' : ''}`}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="answer-modal-header">
          <div>
            <span className="badge badge-warning">
              {triggeredEarly ? 'Ready to answer' : "Time's up!"}
            </span>
            <h2 id="answerModalTitle">
              {triggeredEarly ? 'Pick your option' : 'Pick your option now!'}
            </h2>
          </div>
          <div className={`answer-seconds-pill ${urgent ? 'urgent' : ''}`}>{secLeft}s</div>
        </div>

        <p className="modal-desc">
          Press <kbd>A</kbd>–<kbd>D</kbd> (or <kbd>1</kbd>–<kbd>4</kbd>). Press <kbd>Enter</kbd> to submit — your selected option auto-submits at 0s (blank opens the reflection prompt).
        </p>

        {attempt.questionText && (
          <div className="answer-question-snippet">{attempt.questionText.slice(0, 180)}</div>
        )}

        <div className="mcq-grid" role="radiogroup" aria-label="Answer options">
          {OPTIONS.map((opt, idx) => {
            const active = selectedOption === opt;
            return (
              <button
                key={opt}
                type="button"
                role="radio"
                aria-checked={active}
                className={`mcq-option-btn ${active ? 'selected' : ''}`}
                onClick={() => setSelectedOption(opt)}
                onDoubleClick={() => handleConfirm(opt)}
              >
                <span className="mcq-letter">{opt}</span>
                <span className="mcq-key-hint">Key {opt} / {idx + 1}</span>
              </button>
            );
          })}
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-danger-ghost"
            onClick={() => {
              expiredRef.current = true;
              onCantSolve();
            }}
          >
            <HelpCircle size={15} />
            <span>Couldn't solve</span>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={!selectedOption}
            onClick={() => handleConfirm(selectedOption)}
          >
            <Send size={15} />
            <span>{selectedOption ? `Submit Option ${selectedOption}` : 'Select A–D'}</span>
            {selectedOption && <span className="btn-kbd">↵</span>}
          </button>
        </div>
      </div>
    </div>
  );
}
