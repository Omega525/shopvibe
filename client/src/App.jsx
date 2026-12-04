import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import Navbar from './components/Navbar';
import AuthPage from './pages/AuthPage';
import CustomerPortal from './pages/CustomerPortal';
import SellerPortal from './pages/SellerPortal';
import AdminPortal from './pages/AdminPortal';
import AccountPage from './pages/AccountPage';
import CartPage from './pages/CartPage';
import ProductDetailPage from './pages/ProductDetailPage';
import PaymentPage from './pages/PaymentPage';  

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <div className="min-h-screen bg-slate-50 text-slate-900">
            <Navbar />
            <Routes>
              <Route path="/" element={<CustomerPortal />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/seller" element={<SellerPortal />} />
              <Route path="/admin" element={<AdminPortal />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/product/:id" element={<ProductDetailPage />} />
              <Route path="/payment" element={<PaymentPage />} />
            </Routes>
          </div>
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}