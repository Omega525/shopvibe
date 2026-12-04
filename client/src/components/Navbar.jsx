import { Link, useNavigate } from 'react-router-dom';
import { UserCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 px-6 md:px-8 flex items-center justify-between">
      {/* Brand Logo: Bag + Cart + Vibe Wave SVG + Two-Tone Wordmark */}
      <Link to="/" className="flex items-center gap-2.5 group shrink-0 select-none">
        <svg
          viewBox="0 0 44 44"
          fill="none"
          className="w-9 h-9 shrink-0 group-hover:scale-105 transition-transform"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="bagGrad" x1="6" y1="10" x2="36" y2="34" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1e1b4b" />
              <stop offset="55%" stopColor="#6d28d9" />
              <stop offset="100%" stopColor="#f97316" />
            </linearGradient>
            <linearGradient id="waveGrad" x1="5" y1="24" x2="39" y2="14" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1e1b4b" />
              <stop offset="45%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#9333ea" />
            </linearGradient>
          </defs>

          {/* Shopping Bag Handle */}
          <path
            d="M16 12V9.5C16 6.73858 18.2386 4.5 21 4.5C23.7614 4.5 26 6.73858 26 9.5V12"
            stroke="#2e1065"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Shopping Bag Body */}
          <path
            d="M11.5 12H30.5L32.2 31C32.3 32.1 31.4 33 30.3 33H11.7C10.6 33 9.7 32.1 9.8 31L11.5 12Z"
            fill="url(#bagGrad)"
          />

          {/* Cart Grid Cutout Lines */}
          <path
            d="M15 24.5H28.5M14.5 28H28M18.5 22V30M22.5 22V30M26.5 22V30"
            stroke="white"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeOpacity="0.9"
          />

          {/* Cart Handle Extension */}
          <path
            d="M31 24.5L34.5 15.5H38"
            stroke="#9333ea"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Dynamic Vibe Pulse Wave */}
          <path
            d="M6.5 24.5C9.5 24.5 11 20.5 13.5 20.5C16 20.5 17 24 19 24C21 24 22.5 17.5 25 17.5C27.5 17.5 28.5 25.5 31 25.5C33.5 25.5 35 19.5 38.5 19.5"
            stroke="white"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 24.5C9.5 24.5 11 20.5 13.5 20.5C16 20.5 17 24 19 24C21 24 22.5 17.5 25 17.5C27.5 17.5 28.5 25.5 31 25.5C33.5 25.5 35 19.5 38.5 19.5"
            stroke="url(#waveGrad)"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Shopping Cart Wheels */}
          <circle cx="15" cy="37.5" r="2.3" fill="#1e1b4b" />
          <circle cx="15" cy="37.5" r="0.9" fill="white" />
          <circle cx="27" cy="37.5" r="2.3" fill="#1e1b4b" />
          <circle cx="27" cy="37.5" r="0.9" fill="white" />
        </svg>

        <span className="text-2xl font-extrabold tracking-tight leading-none">
          <span className="text-[#1e1b4b]">Shop</span>
          <span className="bg-gradient-to-r from-[#f97316] via-[#ec4899] to-[#9333ea] bg-clip-text text-transparent">
            Vibe
          </span>
        </span>
      </Link>

      {/* Navigation Links */}
      <div className="flex items-center gap-5 font-semibold text-sm text-slate-700">
        <Link to="/" className="hover:text-vibe-blue transition-colors">
          Storefront
        </Link>

        {user && (
          <Link
            to="/account"
            className="inline-flex items-center gap-1.5 text-vibe-purple hover:text-vibe-blue transition-colors"
          >
            <UserCircle className="w-4 h-4" />
            My Account
          </Link>
        )}

        {(!user || user.role === 'seller') && (
          <Link
            to={user?.role === 'seller' ? '/seller' : '/auth?role=seller'}
            className="text-vibe-purple hover:underline"
          >
            Sell on ShopVibe
          </Link>
        )}

        {user?.role === 'admin' && (
          <Link to="/admin" className="hover:text-vibe-coral transition-colors">
            Admin Portal
          </Link>
        )}

        {user ? (
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-block text-xs px-2.5 py-1 rounded-full bg-slate-100 font-bold uppercase tracking-wide">
              {user.name} ({user.role})
            </span>
            <button
              onClick={handleLogout}
              className="px-4 py-1.5 text-sm text-white bg-slate-800 rounded-lg hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Logout
            </button>
          </div>
        ) : (
          <Link
            to="/auth"
            className="px-4 py-2 text-sm font-bold text-white rounded-lg bg-gradient-to-r from-[#1e1b4b] via-vibe-purple to-vibe-coral shadow-sm hover:opacity-95 transition-opacity"
          >
            Login
          </Link>
        )}
      </div>
    </nav>
  );
}