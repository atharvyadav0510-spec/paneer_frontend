import { useState, type FormEvent } from 'react';
import { AuthBackdrop } from '../components/AuthDecor';
import { imgProps } from '../api/images';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';
import { ApiError } from '../api/client';
import Button from '../components/Button';
import { useAuth } from '../context/AuthContext';
import '../styles/Login.css';

const EMPTY = { name: '', username: '', phone: '', email: '', password: '' };
type Errors = Partial<Record<keyof typeof EMPTY, string>>;

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setF((v) => ({ ...v, [k]: e.target.value }));

  const validate = (): Errors => {
    const e: Errors = {};
    if (f.name.trim().length < 2) e.name = 'Enter your name.';
    if (!/^[A-Za-z0-9_.@+-]{3,}$/.test(f.username.trim())) e.username = 'Enter at least 3 characters using letters or numbers.';
    if (!/^[6-9]\d{9}$/.test(f.phone.replace(/\s|-/g, ''))) e.phone = 'Enter a valid 10-digit mobile number.';
    if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'Enter a valid email address.';
    if (f.password.length < 6) e.password = 'Use a password with at least 6 characters.';
    return e;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    setFormError('');
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await register({ name: f.name.trim(), username: f.username.trim(), phone_number: f.phone.replace(/\s|-/g, ''), email: f.email.trim() || undefined, password: f.password });
      navigate(from ?? '/profile', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        const map: Errors = {};
        for (const [k, v] of Object.entries(err.fieldErrors)) {
          const key = k === 'phone_number' ? 'phone' : (k as keyof typeof EMPTY);
          if (key in EMPTY) map[key] = Array.isArray(v) ? String(v[0]) : String(v);
        }
        setErrors(map);
      }
      setFormError(err instanceof Error ? err.message : 'Could not create your account.');
    } finally {
      setBusy(false);
    }
  };

  const field = (k: keyof typeof EMPTY, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className={`field ${errors[k] ? 'field--invalid' : ''}`}>
      <label className="field__label" htmlFor={`reg-${k}`}>{label}</label>
      <input id={`reg-${k}`} className="field__input" value={f[k]} onChange={set(k)} aria-invalid={!!errors[k]} {...props} />
      {errors[k] && <span className="field__error">{errors[k]}</span>}
    </div>
  );

  return (
    <div className="auth">
      <AuthBackdrop />
      <motion.div className="auth__card" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
        <img className="auth__logo" {...imgProps('logo')} alt="Yadav Bandhu" />
        <h1 className="auth__title">Create an account</h1>
        <p className="auth__sub">Register to get your own referral link.</p>
        <form className="auth__form" onSubmit={submit} noValidate>
          {field('name', 'Full name', { autoComplete: 'name' })}
          {field('username', 'Username', { autoComplete: 'username', autoCapitalize: 'none' })}
          {field('phone', 'Mobile number', { type: 'tel', inputMode: 'numeric', maxLength: 10, autoComplete: 'tel' })}
          {field('email', 'Email (Optional)', { type: 'email', autoComplete: 'email' })}
          <div className={`field ${errors.password ? 'field--invalid' : ''}`}>
            <label className="field__label" htmlFor="reg-password">Password</label>
            <div className="auth__pw">
              <input id="reg-password" className="field__input" type={show ? 'text' : 'password'} value={f.password} onChange={set('password')} autoComplete="new-password" aria-invalid={!!errors.password} />
              <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
            {errors.password && <span className="field__error">{errors.password}</span>}
          </div>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <Button type="submit" size="lg" block loading={busy}>Register</Button>
        </form>
        <p className="auth__alt">Already have an account? <Link to="/login" state={{ from }}>Sign in</Link></p>
      </motion.div>
    </div>
  );
}
