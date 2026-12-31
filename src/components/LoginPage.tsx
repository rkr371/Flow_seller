import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  UserPlus,
  LogIn,
  Lock,
  Mail,
  User,
  ShoppingBag,
  Eye,
  EyeOff,
  TrendingUp,
  Layers,
  KeyRound,
  ArrowLeft,
  Play,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import {
  loginUser,
  registerUser,
  forgotPasswordUser,
  getSupabaseAuthStatus,
  getSupabaseGoogleOAuthUrl,
  redeemSupabaseAuthTicket,
  supabaseRegisterUser,
  supabaseVerifyEmailOtp,
  supabaseResendVerification,
  supabaseLoginUser,
  supabaseRequestPasswordReset,
  SupabaseAuthError,
  SupabaseAuthStatus,
} from '../services/api';
import { SellerProfile } from '../types';
import { UtrajLogo } from './UtrajLogo';

const GoogleIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.11A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.59H1.27a12 12 0 0 0 0 10.82l4.01-3.11z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.6 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.59l4.01 3.11C6.23 6.86 8.88 4.75 12 4.75z"
    />
  </svg>
);

interface LoginPageProps {
  onLogin: (profile: SellerProfile) => void;
  onReplayIntro?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin, onReplayIntro }) => {
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'verify' | 'forgot'>('login');

  // Supabase Auth state
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseAuthStatus | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [verifyEmail, setVerifyEmail] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Registration form state
  const [regName, setRegName] = useState('');
  const [regStoreName, setRegStoreName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);

  // Forgot password form state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [showForgotNewPassword, setShowForgotNewPassword] = useState(false);
  const [showForgotConfirmPassword, setShowForgotConfirmPassword] = useState(false);

  // UI status state
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const supabaseReady = Boolean(supabaseStatus?.configured);

  useEffect(() => {
    let active = true;
    getSupabaseAuthStatus().then((status) => {
      if (active) setSupabaseStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  const stopPopupPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (popupRef.current && event.source !== popupRef.current) return;

      const data = event.data;
      if (!data || data.type !== 'SUPABASE_AUTH_RESULT') return;

      stopPopupPolling();
      popupRef.current = null;

      if (!data.ok || !data.ticket) {
        setGoogleLoading(false);
        setErrorMessage(data.error || 'Google sign-in was not completed. Please try again.');
        return;
      }

      try {
        const session = await redeemSupabaseAuthTicket(data.ticket);
        setGoogleLoading(false);
        setSuccessMessage('Signed in successfully! Opening your dashboard...');
        if (session?.sellerProfile) {
          onLogin(session.sellerProfile);
        }
      } catch (err: any) {
        setGoogleLoading(false);
        setErrorMessage(err?.message || 'Unable to complete sign-in session. Please try again.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPopupPolling();
    };
  }, [onLogin]);

  const handleSwitchMode = (mode: 'login' | 'register' | 'verify' | 'forgot') => {
    setAuthMode(mode);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!supabaseReady) {
      setErrorMessage(
        'Google / Gmail sign-in requires Supabase setup. Add SUPABASE_URL and SUPABASE_ANON_KEY in Settings > Secrets, then reload.'
      );
      return;
    }

    // Open popup synchronously inside the click gesture so browsers don't block it
    const width = 520;
    const height = 680;
    const left = window.screenX + Math.max(0, (window.outerWidth - width) / 2);
    const top = window.screenY + Math.max(0, (window.outerHeight - height) / 2);
    const popup = window.open(
      'about:blank',
      'utraj_supabase_google',
      `width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,status=no`
    );

    if (!popup) {
      setErrorMessage('Popup was blocked by your browser. Please allow popups for this site and try again.');
      return;
    }

    popupRef.current = popup;
    setGoogleLoading(true);

    try {
      const { url } = await getSupabaseGoogleOAuthUrl();
      if (!url) {
        throw new Error('Could not start Google sign-in.');
      }
      popup.location.href = url;

      stopPopupPolling();
      pollTimerRef.current = window.setInterval(() => {
        if (!popupRef.current || popupRef.current.closed) {
          stopPopupPolling();
          popupRef.current = null;
          setGoogleLoading(false);
        }
      }, 600);
    } catch (err: any) {
      stopPopupPolling();
      try {
        popup.close();
      } catch {
        // ignore
      }
      popupRef.current = null;
      setGoogleLoading(false);
      setErrorMessage(err?.message || 'Unable to start Google sign-in.');
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }
    if (!loginPassword) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setLoading(true);

    try {
      const response = supabaseReady
        ? await supabaseLoginUser(trimmedEmail, loginPassword)
        : await loginUser(trimmedEmail, loginPassword);

      if (response && response.sellerProfile) {
        onLogin(response.sellerProfile);
      } else {
        throw new Error('Authentication succeeded but seller profile was not received.');
      }
    } catch (err: any) {
      if (err instanceof SupabaseAuthError && err.code === 'EMAIL_NOT_VERIFIED') {
        setVerifyEmail(err.email || trimmedEmail);
        setVerifyCode('');
        setAuthMode('verify');
        setErrorMessage('Your Gmail/email address is not verified yet. Enter the code from your inbox or resend the verification email.');
      } else {
        setErrorMessage(
          err.message || 'Invalid email or password. Please verify your credentials and try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedName = regName.trim();
    const trimmedEmail = regEmail.trim();
    const trimmedStore = regStoreName.trim();

    if (!trimmedName) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!trimmedEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address (e.g. seller@gmail.com).');
      return;
    }

    if (!regPassword) {
      setErrorMessage('Please enter a secure password.');
      return;
    }

    if (regPassword.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter your confirmation password.');
      return;
    }

    setLoading(true);

    try {
      if (supabaseReady) {
        const response = await supabaseRegisterUser({
          name: trimmedName,
          email: trimmedEmail,
          password: regPassword,
          confirmPassword: regConfirmPassword,
          storeName: trimmedStore || undefined,
        });

        setRegPassword('');
        setRegConfirmPassword('');

        if (!response.requiresVerification && response.sellerProfile) {
          onLogin(response.sellerProfile);
          return;
        }

        setVerifyEmail(response.email || trimmedEmail);
        setVerifyCode('');
        setResendCooldown(30);
        setSuccessMessage(response.message);
        setAuthMode('verify');
        return;
      }

      const response = await registerUser({
        name: trimmedName,
        email: trimmedEmail,
        password: regPassword,
        confirmPassword: regConfirmPassword,
        storeName: trimmedStore || undefined,
      });

      setSuccessMessage(
        response.message ||
          'Account created successfully! Please sign in with your email and password.'
      );
      setLoginEmail(trimmedEmail);
      setLoginPassword('');
      setRegPassword('');
      setRegConfirmPassword('');
      setAuthMode('login');
    } catch (err: any) {
      setErrorMessage(
        err.message || 'Registration could not be completed. Please try again with valid details.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedEmail = verifyEmail.trim();
    const trimmedCode = verifyCode.trim();
    if (!trimmedEmail) {
      setErrorMessage('Email address is missing. Please go back and sign up again.');
      return;
    }
    if (!trimmedCode) {
      setErrorMessage('Please enter the verification code sent to your Gmail/email inbox.');
      return;
    }

    setLoading(true);
    try {
      const response = await supabaseVerifyEmailOtp({
        email: trimmedEmail,
        token: trimmedCode,
      });
      setSuccessMessage(response.message || 'Email verified! Opening your dashboard...');
      if (response.sellerProfile) {
        onLogin(response.sellerProfile);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Invalid or expired verification code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldown > 0 || !verifyEmail.trim()) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const res = await supabaseResendVerification(verifyEmail.trim());
      setResendCooldown(30);
      setSuccessMessage(res.message);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to resend verification email right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedEmail = forgotEmail.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (supabaseReady) {
      setLoading(true);
      try {
        const res = await supabaseRequestPasswordReset(trimmedEmail);
        setSuccessMessage(res.message);
      } catch (err: any) {
        setErrorMessage(err?.message || 'Unable to send reset email. Please try again.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!forgotNewPassword) {
      setErrorMessage('Please enter your new password.');
      return;
    }

    if (forgotNewPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters long.');
      return;
    }

    if (forgotNewPassword !== forgotConfirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter your confirmation password.');
      return;
    }

    setLoading(true);

    try {
      const res = await forgotPasswordUser({
        email: trimmedEmail,
        newPassword: forgotNewPassword,
        confirmPassword: forgotConfirmPassword,
      });

      setSuccessMessage(
        res.message || 'Password reset successful! Please log in with your new password.'
      );
      setLoginEmail(trimmedEmail);
      setLoginPassword('');
      setForgotNewPassword('');
      setForgotConfirmPassword('');
      setAuthMode('login');
    } catch (err: any) {
      setErrorMessage(
        err.message || 'Unable to reset password. Please verify the email and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-gray-100 to-indigo-50/30 flex items-center justify-center py-6 sm:py-12 px-3 sm:px-6 lg:px-8">
      <div className="w-full max-w-md lg:max-w-4xl mx-auto">
        <div className="bg-white border border-gray-200/90 rounded-2xl sm:rounded-3xl shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          
          {/* LEFT COLUMN: Feature Showcase (Visible on Large PC screens, hidden on phone) */}
          <div className="hidden lg:flex lg:col-span-5 bg-gradient-to-br from-indigo-900 via-indigo-800 to-slate-900 text-white p-8 flex-col justify-between relative overflow-hidden">
            {/* Background decorative glow */}
            <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

            {/* Top brand */}
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-3">
                <UtrajLogo variant="icon" size={40} glow />
                <div>
                  <span className="text-2xl font-black tracking-tight text-white font-['Montserrat',sans-serif]">
                    UTRAJ <span className="text-[#FF6B35]">Seller Desk</span>
                  </span>
                  <div className="text-[11px] text-cyan-300 font-mono font-medium">
                    All E-commerce Tools, One Desk
                  </div>
                </div>
              </div>
              <p className="text-indigo-200 text-xs sm:text-sm leading-relaxed">
                Centralized multi-channel operations platform for Amazon, Flipkart, Meesho & Shopify merchants.
              </p>
              {onReplayIntro && (
                <button
                  type="button"
                  onClick={onReplayIntro}
                  className="mt-3.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold backdrop-blur-md transition-all cursor-pointer shadow-xs hover:scale-105"
                >
                  <Play className="w-3.5 h-3.5 fill-current text-[#FF6B35]" />
                  <span>Watch Video Intro</span>
                </button>
              )}
            </div>

            {/* Middle Feature Highlights */}
            <div className="relative z-10 space-y-4 my-8">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-white/10 backdrop-blur-xs border border-white/10">
                <Layers className="w-5 h-5 text-indigo-300 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-semibold text-white">4 Connected Marketplaces</h4>
                  <p className="text-[11px] text-indigo-200 mt-0.5">
                    Sync catalog, stock & orders with Amazon SP-API, Flipkart, Meesho & Shopify.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl bg-white/10 backdrop-blur-xs border border-white/10">
                <TrendingUp className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-semibold text-white">Real-Time Profit & Margin</h4>
                  <p className="text-[11px] text-indigo-200 mt-0.5">
                    Live calculation of referral fees, GST, shipping slabs & net earnings.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl bg-white/10 backdrop-blur-xs border border-white/10">
                <ShieldCheck className="w-5 h-5 text-indigo-300 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-semibold text-white">Enterprise Security</h4>
                  <p className="text-[11px] text-indigo-200 mt-0.5">
                    Salted PBKDF2 hashing & verified HMAC-SHA256 session integrity.
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Footer Status */}
            <div className="relative z-10 pt-4 border-t border-indigo-700/60 flex items-center justify-between text-[11px] text-indigo-300">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>API Gateway Online</span>
              </div>
              <span>v2.4 Production</span>
            </div>
          </div>

          {/* RIGHT COLUMN: Sign In / Registration Form (Visible on both PC and Phone) */}
          <div className="lg:col-span-7 p-5 sm:p-8 lg:p-10 flex flex-col justify-center">
            {/* Mobile Header (Hidden on large screen where Left pane shows brand) */}
            <div className="lg:hidden text-center mb-6">
              <div className="inline-flex items-center justify-center gap-2 mb-1.5">
                <UtrajLogo variant="icon" size={34} glow />
                <span className="text-xl font-black tracking-tight text-gray-900 font-['Montserrat',sans-serif]">
                  UTRAJ <span className="text-[#FF6B35]">Seller Desk</span>
                </span>
              </div>
              <p className="text-xs text-gray-500 font-medium">
                All E-commerce Tools, One Desk
              </p>
              {onReplayIntro && (
                <button
                  type="button"
                  onClick={onReplayIntro}
                  className="mt-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current text-[#FF6B35]" />
                  <span>Watch Video Intro</span>
                </button>
              )}
            </div>

            {/* Mode Switch Tabs */}
            <div className="flex border-b border-gray-200 mb-6 bg-gray-50/80 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => handleSwitchMode('login')}
                className={`flex-1 py-2 sm:py-2.5 text-center text-xs sm:text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-white text-indigo-600 shadow-xs'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('register')}
                className={`flex-1 py-2 sm:py-2.5 text-center text-xs sm:text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  authMode === 'register'
                    ? 'bg-white text-indigo-600 shadow-xs'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Create Account</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setForgotEmail(loginEmail);
                  handleSwitchMode('forgot');
                }}
                className={`flex-1 py-2 sm:py-2.5 text-center text-xs sm:text-sm font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  authMode === 'forgot'
                    ? 'bg-white text-indigo-600 shadow-xs'
                    : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>

            {/* Success Banner */}
            {successMessage && (
              <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-xs text-emerald-800 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold text-emerald-900">Success</p>
                  <p className="mt-0.5">{successMessage}</p>
                </div>
              </div>
            )}

            {/* Error Banner with helpful guidance */}
            {errorMessage && (
              <div className="mb-4 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-800 animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold text-rose-900">Authentication Notice</p>
                  <p className="mt-0.5 leading-relaxed">{errorMessage}</p>
                </div>
              </div>
            )}

            {/* -------------------- SIGN IN FORM -------------------- */}
            {authMode === 'login' ? (
              <div>
                <div className="mb-4">
                  <h2 className="text-base sm:text-lg font-bold text-gray-900">Sign in to your seller dashboard</h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Continue with your verified Gmail account or email and password.
                  </p>
                </div>

                {/* Google / Gmail Sign-In via Supabase */}
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={googleLoading || loading}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 active:bg-gray-100 text-sm font-semibold text-gray-800 shadow-xs transition-all cursor-pointer disabled:opacity-60"
                >
                  {googleLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                      <span>Waiting for Google verification...</span>
                    </>
                  ) : (
                    <>
                      <GoogleIcon className="w-4 h-4 shrink-0" />
                      <span>Continue with Google / Gmail</span>
                    </>
                  )}
                </button>
                {supabaseStatus && !supabaseStatus.configured && (
                  <p className="mt-1.5 text-[11px] text-amber-700 text-center">
                    Supabase Google Sign-In awaits <span className="font-mono font-semibold">SUPABASE_URL</span> &amp; <span className="font-mono font-semibold">SUPABASE_ANON_KEY</span> in Settings &gt; Secrets.
                  </p>
                )}

                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-gray-200" />
                  </div>
                  <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                    <span className="bg-white px-2.5 text-gray-400 font-semibold">Or sign in with email</span>
                  </div>
                </div>

                <form className="space-y-4" onSubmit={handleLoginSubmit}>
                  {/* Email Input */}
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-semibold text-gray-700">
                      Email address
                    </label>
                    <div className="mt-1.5 relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        id="login-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={loading}
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 sm:py-2 border border-gray-300 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-60 transition-colors"
                        placeholder="name@company.com"
                      />
                    </div>
                  </div>

                  {/* Password Input with Show/Hide toggle */}
                  <div>
                    <div className="flex items-center justify-between">
                      <label htmlFor="login-password" className="block text-xs font-semibold text-gray-700">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotEmail(loginEmail);
                          handleSwitchMode('forgot');
                        }}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="mt-1.5 relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        id="login-password"
                        name="password"
                        type={showLoginPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        disabled={loading}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        className="w-full pl-9 pr-10 py-2.5 sm:py-2 border border-gray-300 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-60 transition-colors"
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
                        aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      >
                        {showLoginPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Options row */}
                  <div className="flex items-center justify-between pt-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        id="remember-me"
                        name="remember-me"
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                      />
                      <span className="text-xs text-gray-600">Remember this device</span>
                    </label>

                    <span className="text-[11px] text-gray-400 font-medium">
                      Encrypted SHA-256 session
                    </span>
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full min-h-[44px] flex justify-center items-center gap-2 py-2.5 sm:py-3 px-4 border border-transparent rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all shadow-md cursor-pointer disabled:opacity-60"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Verifying credentials...</span>
                        </>
                      ) : (
                        <>
                          <span>Sign In to Dashboard</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>

                <div className="mt-5 text-center">
                  <p className="text-xs text-gray-600">
                    New seller?{' '}
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('register')}
                      className="font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer underline"
                    >
                      Create free seller account
                    </button>
                  </p>
                </div>
              </div>
            ) : authMode === 'register' ? (
              /* -------------------- REGISTRATION FORM -------------------- */
              <div>
                <div className="mb-4">
                  <h2 className="text-base sm:text-lg font-bold text-gray-900">Create new seller account</h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Sign up instantly with Google or verify your Gmail address.
                  </p>
                </div>

                {/* Google / Gmail Quick Registration via Supabase */}
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={googleLoading || loading}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 active:bg-gray-100 text-sm font-semibold text-gray-800 shadow-xs transition-all cursor-pointer disabled:opacity-60"
                >
                  {googleLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                      <span>Waiting for Google verification...</span>
                    </>
                  ) : (
                    <>
                      <GoogleIcon className="w-4 h-4 shrink-0" />
                      <span>Register with Google / Gmail</span>
                    </>
                  )}
                </button>
                {supabaseStatus && !supabaseStatus.configured && (
                  <p className="mt-1.5 text-[11px] text-amber-700 text-center">
                    Add <span className="font-mono font-semibold">SUPABASE_URL</span> &amp; <span className="font-mono font-semibold">SUPABASE_ANON_KEY</span> in Settings &gt; Secrets to enable Gmail verification.
                  </p>
                )}

                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-gray-200" />
                  </div>
                  <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                    <span className="bg-white px-2.5 text-gray-400 font-semibold">Or register with email</span>
                  </div>
                </div>

                <form className="space-y-3.5" onSubmit={handleRegisterSubmit}>
                  {/* Full Name */}
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-semibold text-gray-700">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="mt-1 relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                        <User className="w-4 h-4" />
                      </div>
                      <input
                        id="reg-name"
                        name="name"
                        type="text"
                        required
                        disabled={loading}
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-60"
                        placeholder="Rajesh Sharma"
                      />
                    </div>
                  </div>

                  {/* Store Name (Optional) */}
                  <div>
                    <label htmlFor="reg-store" className="block text-xs font-semibold text-gray-700">
                      Store / Business Name <span className="text-gray-400 font-normal">(Optional)</span>
                    </label>
                    <div className="mt-1 relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                        <ShoppingBag className="w-4 h-4" />
                      </div>
                      <input
                        id="reg-store"
                        name="storeName"
                        type="text"
                        disabled={loading}
                        value={regStoreName}
                        onChange={(e) => setRegStoreName(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-60"
                        placeholder="Apex Retailers India"
                      />
                    </div>
                  </div>

                  {/* Email */}
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-semibold text-gray-700">
                      Email address <span className="text-rose-500">*</span>
                    </label>
                    <div className="mt-1 relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        id="reg-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={loading}
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-60"
                        placeholder="seller@company.com"
                      />
                    </div>
                  </div>

                  {/* Password with show/hide */}
                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-semibold text-gray-700">
                      Password (min. 8 chars) <span className="text-rose-500">*</span>
                    </label>
                    <div className="mt-1 relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        id="reg-password"
                        name="password"
                        type={showRegPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        disabled={loading}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="w-full pl-9 pr-10 py-2 border border-gray-300 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-60"
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword(!showRegPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
                        aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                      >
                        {showRegPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Confirm Password with show/hide */}
                  <div>
                    <label htmlFor="reg-confirm-password" className="block text-xs font-semibold text-gray-700">
                      Confirm Password <span className="text-rose-500">*</span>
                    </label>
                    <div className="mt-1 relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        id="reg-confirm-password"
                        name="confirmPassword"
                        type={showRegConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        disabled={loading}
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        className="w-full pl-9 pr-10 py-2 border border-gray-300 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-60"
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
                        aria-label={showRegConfirmPassword ? 'Hide password' : 'Show password'}
                      >
                        {showRegConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full min-h-[44px] flex justify-center items-center gap-2 py-2.5 sm:py-3 px-4 border border-transparent rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all shadow-md cursor-pointer disabled:opacity-60"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Creating account...</span>
                        </>
                      ) : (
                        <>
                          <span>Create Seller Account</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>

                <div className="mt-5 text-center">
                  <p className="text-xs text-gray-600">
                    Already registered?{' '}
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('login')}
                      className="font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer underline"
                    >
                      Sign in to your account
                    </button>
                  </p>
                </div>
              </div>
            ) : authMode === 'verify' ? (
              /* -------------------- GMAIL / EMAIL VERIFICATION -------------------- */
              <div>
                <div className="mb-5 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3 border border-indigo-100">
                    <MailCheck className="w-6 h-6" />
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-gray-900">Verify your Gmail / email</h2>
                  <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                    We sent a verification link and code to{' '}
                    <span className="font-semibold text-gray-800">{verifyEmail || 'your email'}</span>.
                    Click the link in your inbox or enter the code below.
                  </p>
                </div>

                <form className="space-y-4" onSubmit={handleVerifyOtpSubmit}>
                  <div>
                    <label htmlFor="verify-code" className="block text-xs font-semibold text-gray-700">
                      Verification Code
                    </label>
                    <input
                      id="verify-code"
                      name="code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      disabled={loading}
                      value={verifyCode}
                      onChange={(e) => setVerifyCode(e.target.value)}
                      className="mt-1.5 w-full px-4 py-2.5 border border-gray-300 rounded-xl text-center text-lg tracking-[0.35em] font-mono font-bold text-gray-900 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-60"
                      placeholder="123456"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[44px] flex justify-center items-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-all shadow-md cursor-pointer disabled:opacity-60"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Verifying code...</span>
                      </>
                    ) : (
                      <>
                        <span>Verify &amp; Open Dashboard</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={loading || resendCooldown > 0}
                    className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:text-indigo-800 disabled:text-gray-400 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {resendCooldown > 0
                        ? `Resend email in ${resendCooldown}s`
                        : 'Resend verification email'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('login')}
                    className="font-semibold text-gray-600 hover:text-gray-900 cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                </div>
              </div>
            ) : authMode === 'forgot' ? (
              /* -------------------- FORGOT / RESET PASSWORD FORM -------------------- */
              <div>
                <div className="mb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('login')}
                      className="p-1 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                      title="Back to Sign In"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <h2 className="text-base sm:text-lg font-bold text-gray-900">Reset your password</h2>
                  </div>
                  <p className="text-xs text-gray-500">
                    {supabaseReady
                      ? 'Enter your registered email and we will send you a secure reset link.'
                      : 'Enter your registered email address and set a new secure password.'}
                  </p>
                </div>

                <form className="space-y-4" onSubmit={handleForgotPasswordSubmit}>
                  {/* Email Input */}
                  <div>
                    <label htmlFor="forgot-email" className="block text-xs font-semibold text-gray-700">
                      Registered Email Address <span className="text-rose-500">*</span>
                    </label>
                    <div className="mt-1.5 relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        id="forgot-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={loading}
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 sm:py-2 border border-gray-300 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-60 transition-colors"
                        placeholder="name@company.com"
                      />
                    </div>
                  </div>

                  {!supabaseReady && (
                    <>
                      {/* New Password */}
                      <div>
                        <label htmlFor="forgot-new-password" className="block text-xs font-semibold text-gray-700">
                          New Password (min. 8 characters) <span className="text-rose-500">*</span>
                        </label>
                        <div className="mt-1.5 relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                            <Lock className="w-4 h-4" />
                          </div>
                          <input
                            id="forgot-new-password"
                            name="newPassword"
                            type={showForgotNewPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            disabled={loading}
                            value={forgotNewPassword}
                            onChange={(e) => setForgotNewPassword(e.target.value)}
                            className="w-full pl-9 pr-10 py-2.5 sm:py-2 border border-gray-300 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-60 transition-colors"
                            placeholder="••••••••"
                          />
                          <button
                            type="button"
                            onClick={() => setShowForgotNewPassword(!showForgotNewPassword)}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
                            aria-label={showForgotNewPassword ? 'Hide password' : 'Show password'}
                          >
                            {showForgotNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Confirm New Password */}
                      <div>
                        <label htmlFor="forgot-confirm-password" className="block text-xs font-semibold text-gray-700">
                          Confirm New Password <span className="text-rose-500">*</span>
                        </label>
                        <div className="mt-1.5 relative">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                            <Lock className="w-4 h-4" />
                          </div>
                          <input
                            id="forgot-confirm-password"
                            name="confirmPassword"
                            type={showForgotConfirmPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            disabled={loading}
                            value={forgotConfirmPassword}
                            onChange={(e) => setForgotConfirmPassword(e.target.value)}
                            className="w-full pl-9 pr-10 py-2.5 sm:py-2 border border-gray-300 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-60 transition-colors"
                            placeholder="••••••••"
                          />
                          <button
                            type="button"
                            onClick={() => setShowForgotConfirmPassword(!showForgotConfirmPassword)}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
                            aria-label={showForgotConfirmPassword ? 'Hide password' : 'Show password'}
                          >
                            {showForgotConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Submit Button */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full min-h-[44px] flex justify-center items-center gap-2 py-2.5 sm:py-3 px-4 border border-transparent rounded-xl text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all shadow-md cursor-pointer disabled:opacity-60"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{supabaseReady ? 'Sending reset link...' : 'Updating password...'}</span>
                        </>
                      ) : (
                        <>
                          <span>{supabaseReady ? 'Send Password Reset Email' : 'Save New Password & Sign In'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </form>

                <div className="mt-5 text-center">
                  <p className="text-xs text-gray-600">
                    Remembered your password?{' '}
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('login')}
                      className="font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer underline"
                    >
                      Return to Sign In
                    </button>
                  </p>
                </div>
              </div>
            ) : null}

            {/* Footer Notice */}
            <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                {supabaseReady ? 'Supabase Verified Auth' : 'PBKDF2 Secured'}
              </span>
              <span>Amazon • Flipkart • Meesho • Shopify</span>
            </div>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-gray-500">
          Utraj Seller Desk &copy; 2026. Unified Indian E-Commerce Management.
        </p>
      </div>
    </div>
  );
};
