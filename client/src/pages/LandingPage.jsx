import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Building2, Users, BarChart3, Shield } from 'lucide-react';

const LandingPage = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    department: 'SALES'
  });

  const { user, login, register } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      const dashboardPath = getDashboardPath(user.department);
      navigate(dashboardPath);
    }
  }, [user, navigate]);

  const getDashboardPath = (department) => {
    switch (department) {
      case 'ADMIN': return '/dashboard/admin';
      case 'SALES': return '/dashboard/sales';
      case 'OPS': return '/dashboard/ops';
      case 'ACCOUNTS': return '/dashboard/accounts';
      default: return '/dashboard/sales';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (isLogin) {
        const result = await login({
          email: formData.email,
          password: formData.password
        });

        if (result.success) {
          const dashboardPath = getDashboardPath(result.user.department);
          navigate(dashboardPath);
        } else {
          setError(result.error || 'Login failed');
        }
      } else {
        const result = await register(formData);

        if (result.success) {
          if (result.data && result.data.needsApproval) {
            setSuccess('Registration successful! Please wait for admin approval.');
          } else {
            setSuccess('Registration successful! You can now login.');
          }
          setIsLogin(true);
          setFormData({
            name: '',
            email: '',
            phone: '',
            password: '',
            department: 'SALES'
          });
        } else {
          setError(result.error || 'Registration failed');
        }
      }
    } catch (error) {
      console.error('Auth error:', error);
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden">
      {/* Simplified background - remove video for now */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary-900 via-primary-800 to-secondary-900"></div>
      
      {/* Main content */}
      <div className="relative z-20 flex min-h-screen">
        {/* Left side - Branding */}
        <div className="hidden lg:flex lg:flex-1 lg:flex-col lg:justify-center lg:px-8">
          <div className="mx-auto max-w-md bg-black bg-opacity-40 rounded-xl p-8 shadow-2xl">
            <div className="flex items-center mb-8">
              <Building2 className="h-12 w-12 text-primary-300 drop-shadow-lg" />
              <h1 className="ml-3 text-3xl font-bold text-white drop-shadow-lg">BM CRM Pro</h1>
            </div>
            
            <h2 className="text-2xl font-semibold text-white mb-4 drop-shadow-lg">
              Complete Customer Relationship Management
            </h2>
            
            <p className="text-gray-200 mb-8 drop-shadow-lg">
              Streamline your sales process, manage leads effectively, and boost your team's productivity with our comprehensive CRM solution.
            </p>

            <div className="space-y-4">
              <div className="flex items-center">
                <Users className="h-5 w-5 text-primary-300 mr-3" />
                <span className="text-gray-100">Multi-department access control</span>
              </div>
              <div className="flex items-center">
                <BarChart3 className="h-5 w-5 text-primary-300 mr-3" />
                <span className="text-gray-100">Real-time analytics and reporting</span>
              </div>
              <div className="flex items-center">
                <Shield className="h-5 w-5 text-primary-300 mr-3" />
                <span className="text-gray-100">Secure data management</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right side - Login/Register Form */}
        <div className="flex flex-1 flex-col justify-center py-12 px-4 sm:px-6 lg:flex-none lg:px-20 xl:px-24">
          <div className="mx-auto w-full max-w-sm lg:w-96 bg-black bg-opacity-40 rounded-xl p-8 shadow-2xl">
            <div className="lg:hidden mb-8">
              <div className="flex items-center justify-center">
                <Building2 className="h-10 w-10 text-primary-300" />
                <h1 className="ml-3 text-2xl font-bold text-white drop-shadow-lg">CRM Pro</h1>
              </div>
            </div>

            <div>
              <h2 className="text-2xl font-bold text-white mb-2 drop-shadow-lg">
                {isLogin ? 'Welcome back' : 'Create your account'}
              </h2>
              <p className="text-gray-200 mb-8 drop-shadow-lg">
                {isLogin ? 'Sign in to your account' : 'Get started with CRM Pro'}
              </p>
            </div>

            <div className="mb-6">
              <div className="flex space-x-1 bg-gray-900 bg-opacity-60 p-1 rounded-lg">
                <button
                  type="button"
                  className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                    isLogin
                      ? 'bg-white text-primary-600 shadow-sm'
                      : 'text-gray-200 hover:text-white'
                  }`}
                  onClick={() => {
                    setIsLogin(true);
                    setError('');
                    setSuccess('');
                  }}
                >
                  Login
                </button>
                <button
                  type="button"
                  className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                    !isLogin
                      ? 'bg-white text-primary-600 shadow-sm'
                      : 'text-gray-200 hover:text-white'
                  }`}
                  onClick={() => {
                    setIsLogin(false);
                    setError('');
                    setSuccess('');
                  }}
                >
                  Sign Up
                </button>
              </div>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-error-50 border border-error-200 rounded-md">
                <p className="text-sm text-error-600">{String(error)}</p>
              </div>
            )}

            {success && (
              <div className="mb-4 p-3 bg-success-50 border border-success-200 rounded-md">
                <p className="text-sm text-success-600">{String(success)}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {!isLogin && (
                <div>
                  <label htmlFor="name" className="label text-white">
                    Full Name
                  </label>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    required
                    className="input mt-1"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Enter your full name"
                  />
                </div>
              )}

              <div>
                <label htmlFor="email" className="label text-white">
                  Email Address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  className="input mt-1"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Enter your email"
                />
              </div>

              {!isLogin && (
                <div>
                  <label htmlFor="phone" className="label text-white">
                    Phone Number
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    className="input mt-1"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="Enter your phone number"
                  />
                </div>
              )}

              <div>
                <label htmlFor="password" className="label text-white">
                  Password
                </label>
                <div className="relative mt-1">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    className="input pr-10"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4 text-gray-400" />
                    ) : (
                      <Eye className="h-4 w-4 text-gray-400" />
                    )}
                  </button>
                </div>
              </div>

              {!isLogin && (
                <div>
                  <label htmlFor="department" className="label text-white">
                    Department
                  </label>
                  <select
                    id="department"
                    name="department"
                    required
                    className="select mt-1"
                    value={formData.department}
                    onChange={handleChange}
                  >
                    <option value="SALES">Sales</option>
                    {/* <option value="ADMIN">Admin</option> */}
                    <option value="OPS">Operations</option>
                    <option value="ACCOUNTS">Accounts</option>
                  </select>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary btn-lg w-full"
              >
                {loading ? 'Processing...' : isLogin ? 'Sign In' : 'Create Account'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LandingPage;