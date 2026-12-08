import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { ArrowRight, Camera, Layers, Lock, Mail, Sparkles, User } from 'lucide-react';
import { auth, googleAuthProvider } from '../lib/firebase';

type AuthMode = 'welcome' | 'login' | 'signup' | 'forgot';

interface AuthScreenProps {
  onContinueAsGuest: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onContinueAsGuest }) => {
  const [mode, setMode] = useState<AuthMode>('welcome');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const translateAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-closed-by-user') {
      return 'Sign-in window was closed before completing authentication.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password sign-in is not yet enabled in this Firebase project. Use Continue with Google below, or enable Email/Password in Firebase Console > Authentication.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Incorrect email or password. Double-check your credentials or reset your password.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists. Try logging in instead.';
    }
    if (code === 'auth/weak-password') {
      return 'Please choose a password with at least 6 characters.';
    }
    if (code === 'auth/network-request-failed') {
      return 'Network error while connecting to authentication. Check your internet connection.';
    }
    return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      setError(translateAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === 'signup') {
        if (!fullName.trim()) {
          throw new Error('Please enter your full name.');
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: fullName.trim() });
        await sendEmailVerification(cred.user);
        setNotice(
          'Account created! Check your inbox for a verification link so cloud deck saving is unlocked.'
        );
      } else if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else if (mode === 'forgot') {
        await sendPasswordResetEmail(auth, email.trim());
        setNotice('Password reset instructions were sent to your email address.');
      }
    } catch (err) {
      setError(translateAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090B1A] text-slate-100 flex flex-col justify-between px-5 py-8 md:px-10">
      <div className="max-w-5xl w-full mx-auto my-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Brand Showcase */}
        <div className="lg:col-span-6 space-y-6">
          <div className="flex items-center gap-3.5">
            <img
              src="/src/assets/images/snap_study_emblem_1796694045085.jpg"
              alt="Snap-to-Study AI logo"
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-2xl object-cover border border-white/10 shadow-lg shadow-violet-950/50"
            />
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
                Snap-to-Study AI
              </h1>
              <p className="text-sm text-indigo-300 font-medium">
                Snap it. Learn it. Remember it.
              </p>
            </div>
          </div>

          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.12]">
            Turn textbook pages and notes into 20 flashcards in seconds.
          </h2>

          <p className="text-base text-slate-300 leading-relaxed max-w-xl">
            Point your camera at handwritten lecture notes or printed chapters. Our vision AI extracts definitions, formulas, and key concepts into a ready-to-study deck.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="bg-[#11142D] border border-white/10 rounded-2xl p-4 space-y-2">
              <Camera className="w-5 h-5 text-sky-400" />
              <p className="text-sm font-semibold text-white">Snap or Upload</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Supports live camera capture, crop, rotate, and gallery photos.
              </p>
            </div>
            <div className="bg-[#11142D] border border-white/10 rounded-2xl p-4 space-y-2">
              <Sparkles className="w-5 h-5 text-violet-400" />
              <p className="text-sm font-semibold text-white">20 Grounded Cards</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Accurate definitions and concept checks drawn directly from your page.
              </p>
            </div>
            <div className="bg-[#11142D] border border-white/10 rounded-2xl p-4 space-y-2">
              <Layers className="w-5 h-5 text-indigo-400" />
              <p className="text-sm font-semibold text-white">Cloud Library</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Organize by subject, track mastery, and review anytime.
              </p>
            </div>
          </div>
        </div>

        {/* Right Auth Panel */}
        <div className="lg:col-span-6">
          <div className="bg-[#11142D] border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-indigo-950/40 space-y-6">
            <div className="space-y-1.5">
              <h3 className="text-xl font-bold text-white">
                {mode === 'welcome' && 'Sign in to sync your decks'}
                {mode === 'login' && 'Welcome back'}
                {mode === 'signup' && 'Create your student account'}
                {mode === 'forgot' && 'Reset your password'}
              </h3>
              <p className="text-sm text-slate-400">
                {mode === 'welcome' && 'Save flashcard collections and study progress securely across sessions.'}
                {mode === 'login' && 'Enter your email and password to access your flashcard library.'}
                {mode === 'signup' && 'Start scanning notes into organized flashcards.'}
                {mode === 'forgot' && 'Enter your email and we will send a reset link.'}
              </p>
            </div>

            {error && (
              <div role="alert" className="rounded-2xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-200 leading-relaxed">
                {error}
              </div>
            )}

            {notice && (
              <div role="status" className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-200 leading-relaxed">
                {notice}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white font-semibold text-sm flex items-center justify-center gap-2.5 shadow-lg shadow-violet-600/25 hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-60 cursor-pointer"
            >
              <span>{loading ? 'Connecting...' : 'Continue with Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-xs text-slate-400">or use email</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            {mode === 'welcome' ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('login');
                  }}
                  className="min-h-[44px] rounded-xl bg-[#191D3D] border border-white/10 text-sm font-medium text-slate-100 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('signup');
                  }}
                  className="min-h-[44px] rounded-xl bg-[#191D3D] border border-white/10 text-sm font-medium text-slate-100 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Sign up
                </button>
              </div>
            ) : (
              <form onSubmit={handleEmailSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">Full Name</span>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Alex Rivera"
                        className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[#090B1A] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                    </div>
                  </label>
                )}

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">Email Address</span>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@university.edu"
                      className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[#090B1A] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
                    />
                  </div>
                </label>

                {mode !== 'forgot' && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-300">Password</span>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[#090B1A] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
                      />
                    </div>
                  </label>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] rounded-xl bg-[#191D3D] border border-violet-500/40 text-white font-semibold text-sm hover:bg-violet-600/20 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {loading
                    ? 'Processing...'
                    : mode === 'login'
                      ? 'Log in with Email'
                      : mode === 'signup'
                        ? 'Create Account'
                        : 'Send Reset Link'}
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pt-1">
                  {mode === 'login' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setMode('forgot');
                        }}
                        className="hover:text-white underline-offset-4 hover:underline cursor-pointer min-h-[36px]"
                      >
                        Forgot password?
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setMode('signup');
                        }}
                        className="hover:text-white underline-offset-4 hover:underline cursor-pointer min-h-[36px]"
                      >
                        Need an account? Sign up
                      </button>
                    </>
                  )}
                  {mode === 'signup' && (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setMode('login');
                      }}
                      className="hover:text-white underline-offset-4 hover:underline cursor-pointer min-h-[36px]"
                    >
                      Already have an account? Log in
                    </button>
                  )}
                  {mode === 'forgot' && (
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setMode('login');
                      }}
                      className="hover:text-white underline-offset-4 hover:underline cursor-pointer min-h-[36px]"
                    >
                      Back to log in
                    </button>
                  )}
                </div>
              </form>
            )}

            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-400">Want to try scanning first?</span>
              <button
                type="button"
                onClick={onContinueAsGuest}
                className="text-xs font-semibold text-sky-300 hover:text-sky-200 min-h-[40px] px-2 cursor-pointer whitespace-nowrap"
              >
                Try Local Mode
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
