import React, { useEffect, useRef, useState } from 'react';
import { Send, HelpCircle } from 'lucide-react';
import { playTickSound } from '../lib/audio.js';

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
  const [answer, setAnswer] = useState('');
  const answerRef = useRef('');
  const endAtRef = useRef(Date.now() + durationMs);
  const lastTickRef = useRef(-1);
  const expiredRef = useRef(false);
  const inputRef = useRef(null);

  useEffect(() => {
    answerRef.current = answer;
  }, [answer]);

  useEffect(() => {
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(focusTimer);
  }, []);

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
        const typed = answerRef.current.trim();
        if (typed) {
          onSubmit(typed, true);
        } else {
          onExpired();
        }
      }
    }, 50);
    return () => clearInterval(id);
  }, [soundEnabled, onExpired, onSubmit]);

  const secLeft = Math.ceil(remainingMs / 1000);
  const pct = durationMs > 0 ? (remainingMs / durationMs) * 100 : 0;
  const urgent = secLeft <= 4;

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = answer.trim();
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }
    expiredRef.current = true;
    onSubmit(trimmed, false);
  };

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
              {triggeredEarly ? 'Enter your answer' : 'Put your answer now!'}
            </h2>
          </div>
          <div className={`answer-seconds-pill ${urgent ? 'urgent' : ''}`}>{secLeft}s</div>
        </div>

        <p className="modal-desc">
          Submit before time runs out — anything you've typed is auto-submitted at 0s (if left blank, it opens the reflection prompt).
        </p>

        {attempt.questionText && (
          <div className="answer-question-snippet">{attempt.questionText.slice(0, 180)}</div>
        )}

        <form onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type="text"
            className="answer-input"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Type your final answer (e.g. 42, Option B, O(n log n))…"
            autoComplete="off"
          />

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
            <button type="submit" className="btn btn-primary btn-lg">
              <Send size={15} />
              <span>Submit Answer</span>
              <span className="btn-kbd">↵</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
