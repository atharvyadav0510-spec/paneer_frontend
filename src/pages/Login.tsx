import { useState, type FormEvent } from 'react';
import { AuthBackdrop } from '../components/AuthDecor';
import { imgProps } from '../api/images';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';
import { config } from '../api/client';
import Button from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { isAdminUser } from '../models/UserModel';
import '../styles/Login.css';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Enter your username and password.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const user = await login({ username: username.trim(), password });
      if (isAdminUser(user)) {
        // is_admin / is_superuser → admin dashboard (a separate app on another domain is supported)
        if (/^https?:\/\//i.test(config.adminUrl)) window.location.assign(config.adminUrl);
        else navigate(config.adminUrl, { replace: true });
        return;
      }
      navigate(from ?? '/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth">
      <AuthBackdrop />
      <motion.div className="auth__card" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
        <img className="auth__logo" {...imgProps('logo')} alt="Yadav Bandhu" />
        <h1 className="auth__title">Welcome back</h1>
        <p className="auth__sub">You can also <Link to="/#product">order as a guest</Link>.</p>

        <form className="auth__form" onSubmit={submit} noValidate>
          <div className="field">
            <label className="field__label" htmlFor="login-user">Username</label>
            <input id="login-user" className="field__input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="login-pw">Password</label>
            <div className="auth__pw">
              <input id="login-pw" className="field__input" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
              <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <Button type="submit" size="lg" block loading={submitting}>Sign in</Button>
        </form>
        <p className="auth__alt">New here? <Link to="/register" state={{ from }}>Register</Link></p>
      </motion.div>
    </div>
  );
}
