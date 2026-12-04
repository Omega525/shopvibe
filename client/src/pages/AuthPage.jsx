import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role');

  const [isLogin, setIsLogin] = useState(initialRole !== 'seller');
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: initialRole === 'seller' ? 'seller' : 'customer',
    storeName: '',
  });
  const [message, setMessage] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (searchParams.get('role') === 'seller') {
      setIsLogin(false);
      setForm((prev) => ({ ...prev, role: 'seller' }));
    }
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    try {
      if (isLogin) {
        const { data } = await API.post('/auth/login', { email: form.email, password: form.password });
        login(data.user, data.token);
        if (data.user.role === 'seller') navigate('/seller');
        else if (data.user.role === 'admin') navigate('/admin');
        else navigate('/');
      } else {
        const { data } = await API.post('/auth/register', form);
        setMessage(data.message);
        setIsLogin(true);
      }
    } catch (err) {
      setMessage(err.response?.data?.message || 'Something went wrong');
    }
  };

  return (
    <div className="max-w-md mx-auto mt-14 p-8 bg-white rounded-2xl shadow-md">
      <h2 className="text-2xl font-bold text-center mb-6">
        {isLogin ? 'Welcome Back to ShopVibe' : form.role === 'seller' ? 'Open Your ShopVibe Store' : 'Create a ShopVibe Account'}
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
              className="w-full p-3 border rounded-lg"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <select
              className="w-full p-3 border rounded-lg bg-white"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="customer">Customer (Shop & Buy)</option>
              <option value="seller">Seller (Open a Store)</option>
            </select>
            {form.role === 'seller' && (
              <input
                type="text"
                placeholder="Store Name"
                required
                className="w-full p-3 border rounded-lg"
                value={form.storeName}
                onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              />
            )}
          </>
        )}

        <input
          type="email"
          placeholder="Email Address"
          required
          className="w-full p-3 border rounded-lg"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />

        {/* Password Field with Eye Toggle */}
        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Password"
            required
            className="w-full p-3 pr-11 border rounded-lg"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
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
          className="w-full py-3 font-semibold text-white rounded-lg bg-gradient-to-r from-vibe-blue via-vibe-purple to-vibe-coral cursor-pointer"
        >
          {isLogin ? 'Sign In' : 'Register'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-slate-600">
        {isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
        <button onClick={() => setIsLogin(!isLogin)} className="text-vibe-blue font-semibold underline cursor-pointer">
          {isLogin ? 'Register' : 'Login'}
        </button>
      </p>
    </div>
  );
}