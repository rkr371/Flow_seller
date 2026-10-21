import React, { useState } from 'react';
import {
  Store,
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
  Zap,
  TrendingUp,
  Layers,
  KeyRound,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import { loginUser, registerUser, forgotPasswordUser } from '../services/api';
import { SellerProfile } from '../types';
import { UtrajLogo } from './UtrajLogo';

interface LoginPageProps {
  onLogin: (profile: SellerProfile) => void;
  onReplayIntro?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin, onReplayIntro }) => {
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>('login');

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

  const handleSwitchMode = (mode: 'login' | 'register' | 'forgot') => {
    setAuthMode(mode);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  // Helper to fill demo credentials for seamless testing
  const handleFillDemoCredentials = () => {
    setLoginEmail('seller@flowseller.ai');
    setLoginPassword('demo12345');
    setErrorMessage(null);
    setSuccessMessage('Demo credentials filled! Click "Sign In to Dashboard" to continue.');
  };

  const handleDirectLogin = async (email: string, password = 'demo12345') => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setLoginEmail(email);
    setLoginPassword(password);
    setLoading(true);

    try {
      const response = await loginUser(email, password);
      if (response && response.sellerProfile) {
        onLogin(response.sellerProfile);
      } else {
        throw new Error('Authentication succeeded but seller profile was not received.');
      }
    } catch (err: any) {
      setErrorMessage(
        err.message || 'Authentication could not be completed. Please try again.'
      );
    } finally {
      setLoading(false);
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
      const response = await loginUser(trimmedEmail, loginPassword);
      if (response && response.sellerProfile) {
        onLogin(response.sellerProfile);
      } else {
        throw new Error('Authentication succeeded but seller profile was not received.');
      }
    } catch (err: any) {
      // Clean, secure error message displayed in UI without polluting console with uncaught error telemetry
      setErrorMessage(
        err.message || 'Invalid email or password. Please verify your credentials and try again.'
      );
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

    // Client-side validations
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
      setErrorMessage('Please enter a valid email address (e.g. seller@domain.com).');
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
                  className="mt-3.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold backdrop-blur-md transition-all cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FFD700]" />
                  <span>Replay Animated Intro</span>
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
                  <Sparkles className="w-3.5 h-3.5 text-[#FF6B35]" />
                  <span>Watch Animated Intro</span>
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
                  <p className="font-semibold text-rose-900">Authentication Error</p>
                  <p className="mt-0.5">{errorMessage}</p>
                  {authMode === 'login' && (
                    <button
                      type="button"
                      onClick={handleFillDemoCredentials}
                      className="mt-2 inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800 underline cursor-pointer text-xs"
                    >
                      <Zap className="w-3 h-3 text-amber-500" />
                      Click here to load valid demo account credentials
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Quick Demo Credentials Action Box (Available on Sign In) */}
            {authMode === 'login' && (
              <div className="mb-5 p-3.5 bg-indigo-50/70 border border-indigo-100 rounded-xl space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                  <div>
                    <span className="font-semibold text-indigo-950 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-600 fill-amber-500" />
                      Instant Demo & Owner Accounts
                    </span>
                    <span className="text-indigo-700 text-[11px] block mt-0.5 font-mono">
                      seller@flowseller.ai • rkr24112008@gmail.com
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleDirectLogin('seller@flowseller.ai', 'demo12345')}
                      className="px-2.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors shadow-2xs cursor-pointer inline-flex items-center gap-1"
                    >
                      <LogIn className="w-3 h-3" />
                      <span>1-Click Demo Login</span>
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleDirectLogin('rkr24112008@gmail.com', 'demo12345')}
                      className="px-2.5 py-1.5 text-xs font-medium text-indigo-700 bg-white border border-indigo-200 hover:bg-indigo-50 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <span>Owner Account</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* -------------------- SIGN IN FORM -------------------- */}
            {authMode === 'login' ? (
              <div>
                <div className="mb-4">
                  <h2 className="text-base sm:text-lg font-bold text-gray-900">Sign in to your seller dashboard</h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Enter your email and password to access multi-channel sales.
                  </p>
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
                        placeholder="seller@flowseller.ai"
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
                    Connect Amazon, Flipkart, Meesho & Shopify in one dashboard.
                  </p>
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
                    Enter your registered email address and set a new secure password.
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
                        placeholder="seller@flowseller.ai or rkr24112008@gmail.com"
                      />
                    </div>
                  </div>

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
                          <span>Updating password...</span>
                        </>
                      ) : (
                        <>
                          <span>Save New Password & Sign In</span>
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
                PBKDF2 Secured
              </span>
              <span>Amazon • Flipkart • Meesho • Shopify</span>
            </div>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-gray-500">
          FlowSeller AI &copy; 2026. Unified Indian E-Commerce Management.
        </p>
      </div>
    </div>
  );
};
