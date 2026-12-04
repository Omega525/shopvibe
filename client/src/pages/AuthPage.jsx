import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();

  const rawRole = searchParams?.get('role') || 'customer';
  const initialRole = ['customer', 'seller', 'admin'].includes(rawRole) ? rawRole : 'customer';
  const rawMode = searchParams?.get('mode');
  const rawRedirect = searchParams?.get('redirect') || '';
  const redirectPath = rawRedirect.startsWith('/') ? rawRedirect : '';

  const [isLogin, setIsLogin] = useState(
    rawMode === 'register' ? false : rawMode === 'login' ? true : initialRole !== 'seller'
  );
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: initialRole,
    storeName: '',
  });
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const nextRoleParam = searchParams?.get('role');
    const nextModeParam = searchParams?.get('mode');

    if (nextRoleParam && ['customer', 'seller', 'admin'].includes(nextRoleParam)) {
      setForm((prev) => ({ ...prev, role: nextRoleParam }));
      if (!nextModeParam) {
        setIsLogin(nextRoleParam !== 'seller');
      }
    }

    if (nextModeParam === 'login') {
      setIsLogin(true);
    } else if (nextModeParam === 'register') {
      setIsLogin(false);
    }
  }, [searchParams]);

  const navigateAfterAuth = (loggedInUser) => {
    const role = loggedInUser?.role;
    if (role === 'customer' && redirectPath) {
      navigate(redirectPath);
      return;
    }
    if (role === 'seller') {
      navigate('/seller');
    } else if (role === 'admin') {
      navigate('/admin');
    } else {
      navigate('/');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setMessage('');
    setSubmitting(true);

    try {
      if (isLogin) {
        const { data } = await API.post('/auth/login', {
          email: form.email.trim(),
          password: form.password,
        });
        if (!data?.user || !data?.token) {
          setMessage('Invalid login response from server.');
          return;
        }
        login(data.user, data.token);
        navigateAfterAuth(data.user);
      } else {
        const payload = {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          ...(form.role === 'seller' ? { storeName: form.storeName.trim() } : {}),
        };
        const { data } = await API.post('/auth/register', payload);
        setMessage(data?.message || 'Registration successful. Please sign in.');
        setIsLogin(true);
      }
    } catch (err) {
      setMessage(err?.response?.data?.message || err?.message || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto mt-14 p-8 bg-white rounded-2xl shadow-md border border-slate-100">
      <h2 className="text-2xl font-bold text-center mb-6 text-slate-900">
        {isLogin
          ? 'Welcome Back to ShopVibe'
          : form.role === 'seller'
          ? 'Open Your ShopVibe Store'
          : 'Create a ShopVibe Account'}
      </h2>

      {message && (
        <div className="mb-4 p-3 text-sm rounded-lg bg-purple-50 text-vibe-purple border border-purple-200">
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {!isLogin && (
          <>
            <input
              type="text"
              placeholder="Full Name"
              required
              className="w-full p-3 border rounded-lg text-sm"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            />
            <select
              className="w-full p-3 border rounded-lg bg-white text-sm"
              value={form.role}
              onChange={(e) => setForm((prev) => ({ ...prev, role: e.target.value }))}
            >
              <option value="customer">Customer (Shop &amp; Buy)</option>
              <option value="seller">Seller (Open a Store)</option>
              <option value="admin">Admin (Platform Manager)</option>
            </select>
            {form.role === 'seller' && (
              <input
                type="text"
                placeholder="Store Name"
                required
                className="w-full p-3 border rounded-lg text-sm"
                value={form.storeName}
                onChange={(e) => setForm((prev) => ({ ...prev, storeName: e.target.value }))}
              />
            )}
          </>
        )}

        <input
          type="email"
          placeholder="Email Address"
          required
          className="w-full p-3 border rounded-lg text-sm"
          value={form.email}
          onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
        />

        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Password"
            required
            className="w-full p-3 pr-11 border rounded-lg text-sm"
            value={form.password}
            onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-3 flex items-center text-slate-500 hover:text-slate-700 cursor-pointer"
          >
            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 font-semibold text-white rounded-lg bg-gradient-to-r from-vibe-blue via-vibe-purple to-vibe-coral disabled:opacity-60 cursor-pointer"
        >
          {submitting ? 'Please wait...' : isLogin ? 'Sign In' : 'Register'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-slate-600">
        {isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
        <button
          type="button"
          onClick={() => {
            setMessage('');
            setIsLogin((prev) => !prev);
          }}
          className="text-vibe-blue font-semibold underline cursor-pointer"
        >
          {isLogin ? 'Register' : 'Login'}
        </button>
      </p>
    </div>
  );
}