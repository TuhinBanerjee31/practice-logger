import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Timer,
  ClipboardCheck,
  History,
  BookOpen,
  AlertTriangle,
  BarChart3,
  Sun,
  Moon,
  Settings as SettingsIcon,
  Cloud,
  LogOut
} from 'lucide-react';
import { api, DEFAULT_SETTINGS } from './lib/api.js';
import { supabase, isCloudMode } from './lib/supabase.js';
import {
  unlockAudio,
  playTimerEndChime,
  playWindowExpiredSound,
  playSuccessSound,
  sendBrowserNotification
} from './lib/audio.js';
import { STATUS_LABELS } from './lib/format.js';
import AuthGate from './components/AuthGate.jsx';
import PracticeView from './components/PracticeView.jsx';
import ReviewView from './components/ReviewView.jsx';
import HistoryView from './components/HistoryView.jsx';
import DictionaryView from './components/DictionaryView.jsx';
import ErrorLogView from './components/ErrorLogView.jsx';
import InsightsView from './components/InsightsView.jsx';
import SolveOverlay from './components/SolveOverlay.jsx';
import AnswerModal from './components/AnswerModal.jsx';
import WhyModal from './components/WhyModal.jsx';
import DetailModal from './components/DetailModal.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import Lightbox from './components/Lightbox.jsx';
import ToastStack from './components/ToastStack.jsx';

const NAV_ITEMS = [
  { id: 'practice', label: 'Practice', Icon: Timer },
  { id: 'review', label: 'Review', Icon: ClipboardCheck },
  { id: 'history', label: 'History', Icon: History },
  { id: 'dictionary', label: 'Dictionary', Icon: BookOpen },
  { id: 'errors', label: 'Error Log', Icon: AlertTriangle },
  { id: 'insights', label: 'Insights', Icon: BarChart3 }
];

export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(!isCloudMode);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [attempts, setAttempts] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('practice');

  // Capture composer state
  const [subject, setSubject] = useState('Maths');
  const [topic, setTopic] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [draftImageDataUrl, setDraftImageDataUrl] = useState(null);
  const [sessionSolveSeconds, setSessionSolveSeconds] = useState(180);
  const [sessionAnswerSeconds, setSessionAnswerSeconds] = useState(15);
  const [starting, setStarting] = useState(false);

  // Active flow state
  const [phase, setPhase] = useState('idle'); // 'idle' | 'solving' | 'answering' | 'why'
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [timeSpentSeconds, setTimeSpentSeconds] = useState(0);
  const [triggeredEarly, setTriggeredEarly] = useState(false);
  const [whyOutcome, setWhyOutcome] = useState('timed_out');

  // Modals & UI chrome
  const [detailAttemptId, setDetailAttemptId] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState(null);
  const [toasts, setToasts] = useState([]);

  const textareaRef = useRef(null);
  const toastIdRef = useRef(0);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((message, type = 'info', actionLabel = null, onAction = null, durationMs = 4000) => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev, { id, message, type, actionLabel, onAction }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, durationMs);
  }, []);

  const refreshData = useCallback(async () => {
    const attemptsRes = await api.getAttempts();
    const list = attemptsRes.attempts || [];
    const statsRes = await api.getStats(list);
    setAttempts(list);
    setStats(statsRes);
  }, []);

  // Track Supabase Auth session when in cloud mode
  useEffect(() => {
    if (!isCloudMode || !supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data?.session || null);
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession || null);
      setAuthReady(true);
      if (!nextSession) {
        setAttempts([]);
        setStats(null);
        setSettings(DEFAULT_SETTINGS);
        setPhase('idle');
        setActiveAttempt(null);
      }
    });
    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (isCloudMode && !session) {
      setLoading(false);
      return;
    }
    let mounted = true;
    setLoading(true);
    (async () => {
      try {
        const [savedSettings, attemptsRes] = await Promise.all([
          api.getSettings(),
          api.getAttempts()
        ]);
        const list = attemptsRes.attempts || [];
        const statsRes = await api.getStats(list);
        if (!mounted) return;
        setSettings(savedSettings);
        setAttempts(list);
        setStats(statsRes);
        setSubject(savedSettings.subjects?.[0] || 'General');
        setSessionSolveSeconds(savedSettings.solveDurationSeconds);
        setSessionAnswerSeconds(savedSettings.answerWindowSeconds);
        document.documentElement.setAttribute('data-theme', savedSettings.theme === 'light' ? 'light' : 'dark');
      } catch (err) {
        addToast(`Failed to load data: ${err.message}`, 'error');
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [authReady, session?.user?.id, addToast]);

  const handleSignOut = async () => {
    if (!isCloudMode || !supabase) return;
    await supabase.auth.signOut();
    setSettingsOpen(false);
    addToast('Signed out.', 'info');
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme === 'light' ? 'light' : 'dark');
  }, [settings.theme]);

  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (phase !== 'idle') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [phase]);

  const handleImageFile = useCallback(
    (file) => {
      if (!file) return;
      if (!file.type || !file.type.startsWith('image/')) {
        addToast('Please paste or select an image file.', 'warning');
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        addToast('Image is larger than 15 MB limit.', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setDraftImageDataUrl(reader.result);
        addToast('Screenshot attached — press Enter to start timer!', 'info', null, null, 2400);
      };
      reader.onerror = () => addToast('Could not read image file.', 'error');
      reader.readAsDataURL(file);
    },
    [addToast]
  );

  // Global clipboard image paste on Practice view
  useEffect(() => {
    const onPaste = (e) => {
      if (phase !== 'idle' || activeTab !== 'practice' || settingsOpen || detailAttemptId) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type?.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleImageFile(file);
            return;
          }
        }
      }
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [phase, activeTab, settingsOpen, detailAttemptId, handleImageFile]);

  const resetToIdle = useCallback(() => {
    setPhase('idle');
    setActiveAttempt(null);
    setTriggeredEarly(false);
    document.title = 'Practice Logger';
    setTimeout(() => textareaRef.current?.focus(), 40);
  }, []);

  const handleStart = useCallback(
    async (overridePayload = null) => {
      if (phase !== 'idle') return;
      unlockAudio();

      const qText = overridePayload ? overridePayload.questionText || '' : questionText.trim();
      const imgData = overridePayload ? null : draftImageDataUrl;
      const copyImgFrom = overridePayload ? overridePayload.copyImageFromAttemptId || null : null;
      const subj =
        (overridePayload ? overridePayload.subject : subject.trim()) ||
        settings.subjects[0] ||
        'Maths';
      const top = overridePayload ? overridePayload.topic || '' : topic.trim();

      if (!qText && !imgData && !copyImgFrom) {
        addToast('Paste a screenshot (Ctrl+V) or type a question first.', 'warning');
        textareaRef.current?.focus();
        return;
      }

      setStarting(true);
      try {
        const res = await api.createAttempt({
          questionText: qText,
          imageDataUrl: imgData,
          copyImageFromAttemptId: copyImgFrom,
          subject: subj,
          topic: top,
          solveDurationSeconds: Math.max(10, Math.min(7200, Math.round(Number(sessionSolveSeconds) || 180))),
          answerWindowSeconds: Math.max(5, Math.min(120, Math.round(Number(sessionAnswerSeconds) || 15)))
        });

        setActiveAttempt(res.attempt);
        setTimeSpentSeconds(0);
        setTriggeredEarly(false);
        setPhase('solving');

        if (!overridePayload) {
          setQuestionText('');
          setDraftImageDataUrl(null);
          setTopic('');
        }
        if (!settings.subjects.some((s) => s.toLowerCase() === subj.toLowerCase())) {
          setSettings((prev) => ({ ...prev, subjects: [...prev.subjects, subj] }));
        }
        if (top) {
          setSettings((prev) => {
            const map = { ...(prev.topicsBySubject || {}) };
            const key = Object.keys(map).find((k) => k.toLowerCase() === subj.toLowerCase()) || subj;
            const list = map[key] ? [...map[key]] : [];
            if (list.some((t) => t.toLowerCase() === top.toLowerCase())) return prev;
            map[key] = [...list, top];
            return { ...prev, topicsBySubject: map };
          });
        }
        refreshData().catch(() => {});
      } catch (err) {
        addToast(err.message, 'error');
      } finally {
        setStarting(false);
      }
    },
    [
      phase,
      questionText,
      draftImageDataUrl,
      subject,
      topic,
      settings.subjects,
      sessionSolveSeconds,
      sessionAnswerSeconds,
      addToast,
      refreshData
    ]
  );

  // Press Enter anywhere on Practice view when a screenshot is attached
  useEffect(() => {
    const onKey = (e) => {
      if (phase !== 'idle' || activeTab !== 'practice' || settingsOpen || detailAttemptId || lightboxSrc) return;
      const tag = e.target?.tagName || '';
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === 'Enter' && !isTyping && tag !== 'BUTTON' && draftImageDataUrl) {
        e.preventDefault();
        handleStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, activeTab, settingsOpen, detailAttemptId, lightboxSrc, draftImageDataUrl, handleStart]);

  const handleToggleTheme = async () => {
    const next = settings.theme === 'dark' ? 'light' : 'dark';
    setSettings((prev) => ({ ...prev, theme: next }));
    try {
      await api.updateSettings({ theme: next });
    } catch {
      // Ignore transient error
    }
  };

  const handleToggleSound = async () => {
    const next = !settings.soundEnabled;
    setSettings((prev) => ({ ...prev, soundEnabled: next }));
    try {
      await api.updateSettings({ soundEnabled: next });
    } catch {
      // Ignore transient error
    }
  };

  const handleSaveTimerDefault = async () => {
    try {
      const updated = await api.updateSettings({
        solveDurationSeconds: sessionSolveSeconds,
        answerWindowSeconds: sessionAnswerSeconds
      });
      setSettings(updated);
      addToast('Default timer updated!', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleSolveTimeUp = useCallback(
    (spent) => {
      setTimeSpentSeconds(spent);
      setTriggeredEarly(false);
      playTimerEndChime(settings.soundEnabled);
      sendBrowserNotification(
        settings.notificationsEnabled,
        "Time's up!",
        `You have ${activeAttempt?.answerWindowSeconds || 15}s to enter your answer.`
      );
      setPhase('answering');
    },
    [settings.soundEnabled, settings.notificationsEnabled, activeAttempt]
  );

  const handleSolveFinishEarly = useCallback((spent) => {
    setTimeSpentSeconds(spent);
    setTriggeredEarly(true);
    setPhase('answering');
  }, []);

  const handleSolveCancel = useCallback(
    async (spent) => {
      if (!activeAttempt) return;
      if (spent >= 10 && !window.confirm('Cancel this question? It will be discarded from active stats.')) {
        return;
      }
      const id = activeAttempt.id;
      resetToIdle();
      try {
        await api.deleteAttempt(id);
        await refreshData();
        addToast('Attempt cancelled.', 'info');
      } catch (err) {
        addToast(err.message, 'error');
      }
    },
    [activeAttempt, resetToIdle, refreshData, addToast]
  );

  const handleSubmitAnswer = useCallback(
    async (userAnswer, autoSubmitted = false) => {
      if (!activeAttempt) return;
      try {
        await api.updateAttempt(activeAttempt.id, {
          userAnswer,
          timeSpentSeconds: timeSpentSeconds || activeAttempt.solveDurationSeconds,
          outcome: 'answered',
          status: 'pending_review',
          answeredAt: new Date().toISOString()
        });
        playSuccessSound(settings.soundEnabled);
        resetToIdle();
        await refreshData();
        addToast(
          autoSubmitted
            ? `Time's up — Option ${userAnswer} was auto-submitted!`
            : `Option ${userAnswer} saved to Review Queue!`,
          autoSubmitted ? 'warning' : 'success',
          'Grade now',
          () => setActiveTab('review'),
          5500
        );
      } catch (err) {
        addToast(`Failed to save answer: ${err.message}`, 'error');
        resetToIdle();
      }
    },
    [activeAttempt, timeSpentSeconds, settings.soundEnabled, resetToIdle, refreshData, addToast]
  );

  const handleAnswerExpired = useCallback(() => {
    playWindowExpiredSound(settings.soundEnabled);
    setWhyOutcome('timed_out');
    setPhase('why');
  }, [settings.soundEnabled]);

  const handleCantSolve = useCallback(() => {
    setWhyOutcome('skipped');
    setPhase('why');
  }, []);

  const handleAddGlobalReason = async (reason) => {
    if (settings.failureReasons.some((r) => r.toLowerCase() === reason.toLowerCase())) return;
    const nextReasons = [...settings.failureReasons, reason];
    setSettings((prev) => ({ ...prev, failureReasons: nextReasons }));
    try {
      await api.updateSettings({ failureReasons: nextReasons });
    } catch {
      // Ignore
    }
  };

  const handleSaveWhy = async ({ failureReasons, failureNote, correctAnswer }) => {
    if (!activeAttempt) return;
    try {
      await api.updateAttempt(activeAttempt.id, {
        status: 'missed',
        outcome: whyOutcome,
        timeSpentSeconds: timeSpentSeconds || activeAttempt.solveDurationSeconds,
        failureReasons,
        failureNote,
        correctAnswer,
        answeredAt: new Date().toISOString()
      });
      resetToIdle();
      await refreshData();
      addToast('Reflection saved. Ready for the next one!', 'info');
    } catch (err) {
      addToast(`Failed to save reflection: ${err.message}`, 'error');
    }
  };

  const handleSkipWhy = async () => {
    if (!activeAttempt) return;
    try {
      await api.updateAttempt(activeAttempt.id, {
        status: 'missed',
        outcome: whyOutcome,
        timeSpentSeconds: timeSpentSeconds || activeAttempt.solveDurationSeconds,
        failureReasons: [],
        failureNote: '',
        correctAnswer: '',
        answeredAt: new Date().toISOString()
      });
      resetToIdle();
      await refreshData();
      addToast('Logged as missed.', 'info');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleGrade = async (id, payload) => {
    try {
      await api.updateAttempt(id, payload);
      if (payload.status === 'right') playSuccessSound(settings.soundEnabled);
      const label =
        payload.status === 'pending_review'
          ? 'Saved to Pending Answer'
          : payload.status === 'missed'
            ? 'Marked as reviewed'
            : `Marked as ${STATUS_LABELS[payload.status]}`;
      addToast(
        label,
        payload.status === 'right' ? 'success' : payload.status === 'partial' || payload.status === 'pending_review' ? 'warning' : 'info'
      );
      await refreshData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDetailSave = async (id, payload) => {
    try {
      await api.updateAttempt(id, payload);
      if (payload.subject && payload.topic) {
        setSettings((prev) => {
          const map = { ...(prev.topicsBySubject || {}) };
          const key =
            Object.keys(map).find((k) => k.toLowerCase() === payload.subject.toLowerCase()) ||
            payload.subject;
          const list = map[key] ? [...map[key]] : [];
          if (list.some((t) => t.toLowerCase() === payload.topic.toLowerCase())) return prev;
          map[key] = [...list, payload.topic];
          return { ...prev, topicsBySubject: map };
        });
      }
      setDetailAttemptId(null);
      await refreshData();
      addToast('Changes saved.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDetailDelete = async (id) => {
    if (!window.confirm('Permanently delete this attempt and its screenshot?')) return;
    try {
      await api.deleteAttempt(id);
      setDetailAttemptId(null);
      await refreshData();
      addToast('Attempt deleted.', 'info');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDetailRetry = (attempt) => {
    setDetailAttemptId(null);
    setActiveTab('practice');
    handleStart({
      questionText: attempt.questionText || '',
      copyImageFromAttemptId: attempt.imageFile ? attempt.id : null,
      subject: attempt.subject || 'General',
      topic: attempt.topic || ''
    });
  };

  const handleDictionaryRetry = (entry) => {
    setActiveTab('practice');
    handleStart({
      questionText: entry.questionText || '',
      copyImageFromAttemptId: entry.imageFile ? entry.sourceAttemptId : null,
      subject: entry.subject || 'Maths',
      topic: entry.hasExplicitTopic ? entry.topic : ''
    });
  };

  const handleSaveSettings = async (draft) => {
    let notificationsEnabled = draft.notificationsEnabled;
    if (notificationsEnabled && 'Notification' in window && Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        notificationsEnabled = false;
        addToast('Browser notifications blocked — sound chimes still work.', 'warning');
      }
    }
    try {
      const updated = await api.updateSettings({ ...draft, notificationsEnabled });
      setSettings(updated);
      setSessionSolveSeconds(updated.solveDurationSeconds);
      setSessionAnswerSeconds(updated.answerWindowSeconds);
      setSettingsOpen(false);
      addToast('Settings saved.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const getTopicsForSubject = useCallback(
    (subj) => {
      const target = (subj || '').trim().toLowerCase();
      if (!target) return [];
      const seen = new Set();
      const out = [];
      const push = (t) => {
        const clean = String(t || '').trim();
        if (!clean) return;
        const key = clean.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        out.push(clean);
      };

      const map = settings.topicsBySubject || {};
      for (const [k, list] of Object.entries(map)) {
        if (k.toLowerCase() === target && Array.isArray(list)) {
          list.forEach(push);
        }
      }
      for (const a of attempts) {
        if ((a.subject || '').trim().toLowerCase() === target && a.topic) {
          push(a.topic);
        }
      }
      return out.sort((a, b) => a.localeCompare(b));
    },
    [settings.topicsBySubject, attempts]
  );

  const handleSubjectChange = useCallback(
    (nextSubj) => {
      setSubject(nextSubj);
      setTopic((prev) => {
        if (!prev.trim()) return '';
        const list = getTopicsForSubject(nextSubj);
        return list.some((t) => t.toLowerCase() === prev.trim().toLowerCase()) ? prev : '';
      });
    },
    [getTopicsForSubject]
  );

  const recentAttempts = useMemo(
    () => attempts.filter((a) => a.status !== 'cancelled').slice(0, 4),
    [attempts]
  );

  const detailAttempt = useMemo(
    () => (detailAttemptId ? attempts.find((a) => a.id === detailAttemptId) || null : null),
    [detailAttemptId, attempts]
  );

  const pendingCount = stats?.needsReview ?? stats?.pendingReview ?? 0;

  if (!isCloudMode) {
    return (
      <div className="auth-shell">
        <div className="ambient-glow" aria-hidden="true" />
        <div className="auth-card">
          <div className="auth-brand">
            <div className="brand-mark">
              <Timer size={20} strokeWidth={2.4} />
            </div>
            <div>
              <h1>Practice Logger</h1>
              <p className="auth-subtitle" style={{ color: 'var(--amber)' }}>
                <Cloud size={13} /> Configuration required
              </p>
            </div>
          </div>
          <div className="auth-alert auth-alert-error">
            Missing Supabase environment variables.
          </div>
          <p className="muted small-text" style={{ lineHeight: 1.6 }}>
            Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in your <code>.env</code> file (local) or in <strong>Vercel → Project Settings → Environment Variables</strong>, then redeploy.
          </p>
        </div>
      </div>
    );
  }

  if (!authReady) {
    return (
      <div className="auth-shell">
        <div className="loading-state">Connecting to Supabase…</div>
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <AuthGate />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <div className="app-shell">
      <div className="ambient-glow" aria-hidden="true" />

      <header className="topbar">
        <div className="topbar-left">
          <div
            className="brand"
            role="button"
            tabIndex={0}
            onClick={() => setActiveTab('practice')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') setActiveTab('practice');
            }}
          >
            <div className="brand-mark">
              <Timer size={17} strokeWidth={2.4} />
            </div>
            <span className="brand-name">Practice Logger</span>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Primary">
          {NAV_ITEMS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-tab ${activeTab === id ? 'active' : ''}`}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={15} />
              <span>{label}</span>
              {id === 'review' && pendingCount > 0 && (
                <span className="nav-badge">{pendingCount}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="topbar-right">
          {isCloudMode && session?.user && (
            <span className="cloud-pill" title={`Synced to Supabase as ${session.user.email}`}>
              <Cloud size={13} />
              <span className="cloud-pill-text">Cloud</span>
            </span>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={handleToggleTheme}
            title="Toggle light/dark theme"
            aria-label="Toggle theme"
          >
            {settings.theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSettingsOpen(true)}
            title="Settings"
            aria-label="Open settings"
          >
            <SettingsIcon size={17} />
          </button>
          {isCloudMode && session?.user && (
            <button
              type="button"
              className="icon-btn"
              onClick={handleSignOut}
              title={`Sign out (${session.user.email})`}
              aria-label="Sign out"
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
      </header>

      <main className="main-content">
        {loading ? (
          <div className="loading-state">Loading Practice Logger…</div>
        ) : activeTab === 'practice' ? (
          <PracticeView
            stats={stats}
            recentAttempts={recentAttempts}
            subjects={settings.subjects}
            subject={subject}
            onSubjectChange={handleSubjectChange}
            topic={topic}
            onTopicChange={setTopic}
            topicsForSubject={getTopicsForSubject(subject)}
            questionText={questionText}
            onQuestionTextChange={setQuestionText}
            draftImageDataUrl={draftImageDataUrl}
            onImageFile={handleImageFile}
            onRemoveImage={() => setDraftImageDataUrl(null)}
            sessionSolveSeconds={sessionSolveSeconds}
            onSessionSolveChange={setSessionSolveSeconds}
            sessionAnswerSeconds={sessionAnswerSeconds}
            onSessionAnswerChange={setSessionAnswerSeconds}
            onSaveTimerDefault={handleSaveTimerDefault}
            onStart={handleStart}
            starting={starting}
            onZoom={setLightboxSrc}
            onOpenDetail={setDetailAttemptId}
            onSwitchTab={setActiveTab}
            textareaRef={textareaRef}
          />
        ) : activeTab === 'review' ? (
          <ReviewView
            attempts={attempts}
            defaultReasons={settings.failureReasons}
            onGrade={handleGrade}
            onDelete={handleDetailDelete}
            onZoom={setLightboxSrc}
            onOpenDetail={setDetailAttemptId}
          />
        ) : activeTab === 'history' ? (
          <HistoryView
            attempts={attempts}
            settings={settings}
            subjects={settings.subjects}
            failureReasons={settings.failureReasons}
            onOpenDetail={setDetailAttemptId}
          />
        ) : activeTab === 'dictionary' ? (
          <DictionaryView
            attempts={attempts}
            onRetry={handleDictionaryRetry}
            onZoom={setLightboxSrc}
            onOpenAttempt={setDetailAttemptId}
          />
        ) : activeTab === 'errors' ? (
          <ErrorLogView
            attempts={attempts}
            onOpenDetail={setDetailAttemptId}
            onRetry={handleDetailRetry}
          />
        ) : (
          <InsightsView stats={stats} />
        )}
      </main>

      {phase === 'solving' && activeAttempt && (
        <SolveOverlay
          attempt={activeAttempt}
          soundEnabled={settings.soundEnabled}
          onToggleSound={handleToggleSound}
          onTimeUp={handleSolveTimeUp}
          onFinishEarly={handleSolveFinishEarly}
          onCancel={handleSolveCancel}
          onZoom={setLightboxSrc}
        />
      )}

      {phase === 'answering' && activeAttempt && (
        <AnswerModal
          attempt={activeAttempt}
          triggeredEarly={triggeredEarly}
          soundEnabled={settings.soundEnabled}
          onSubmit={handleSubmitAnswer}
          onCantSolve={handleCantSolve}
          onExpired={handleAnswerExpired}
        />
      )}

      {phase === 'why' && activeAttempt && (
        <WhyModal
          attempt={activeAttempt}
          outcome={whyOutcome}
          defaultReasons={settings.failureReasons}
          onAddGlobalReason={handleAddGlobalReason}
          onSave={handleSaveWhy}
          onSkip={handleSkipWhy}
        />
      )}

      {detailAttempt && (
        <DetailModal
          attempt={detailAttempt}
          subjects={settings.subjects}
          getTopicsForSubject={getTopicsForSubject}
          defaultReasons={settings.failureReasons}
          onSave={handleDetailSave}
          onDelete={handleDetailDelete}
          onRetry={handleDetailRetry}
          onZoom={setLightboxSrc}
          onClose={() => setDetailAttemptId(null)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          attempts={attempts}
          user={session?.user || null}
          onSave={handleSaveSettings}
          onImported={() => refreshData().catch(() => {})}
          onSignOut={handleSignOut}
          onNotify={addToast}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      <Lightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
