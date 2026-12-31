import React, { useState } from 'react';
import { Timer, Mail, Lock, LogIn, UserPlus, Cloud } from 'lucide-react';
import { supabase } from '../lib/supabase.js';

export default function AuthGate() {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password
        });
        if (err) throw err;
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password
        });
        if (err) throw err;
        if (!data.session) {
          setNotice(
            'Account created! Check your email to confirm your address, then sign in.'
          );
          setMode('signin');
        }
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin }
      });
      if (err) throw err;
    } catch (err) {
      setError(err.message || 'Google sign-in is not enabled in Supabase yet.');
      setLoading(false);
    }
  };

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
            <p className="auth-subtitle">
              <Cloud size={13} /> Synced with Supabase Cloud
            </p>
          </div>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${mode === 'signin' ? 'active' : ''}`}
            onClick={() => {
              setMode('signin');
              setError('');
              setNotice('');
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
            onClick={() => {
              setMode('signup');
              setError('');
              setNotice('');
            }}
          >
            Create Account
          </button>
        </div>

        {error && <div className="auth-alert auth-alert-error">{error}</div>}
        {notice && <div className="auth-alert auth-alert-success">{notice}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="field-group">
            <label htmlFor="authEmail">Email</label>
            <div className="auth-input-wrap">
              <Mail size={16} />
              <input
                id="authEmail"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="authPassword">Password</label>
            <div className="auth-input-wrap">
              <Lock size={16} />
              <input
                id="authPassword"
                type="password"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={loading}>
            {mode === 'signin' ? <LogIn size={16} /> : <UserPlus size={16} />}
            <span>
              {loading
                ? 'Please wait…'
                : mode === 'signin'
                  ? 'Sign In'
                  : 'Create Free Account'}
            </span>
          </button>
        </form>

        <div className="auth-divider">
          <span>or</span>
        </div>

        <button
          type="button"
          className="btn btn-surface btn-block"
          disabled={loading}
          onClick={handleGoogle}
        >
          Continue with Google
        </button>

        <p className="auth-footnote">
          Your questions, answers, and screenshots are private to your account via Supabase Row Level Security.
        </p>
      </div>
    </div>
  );
}
