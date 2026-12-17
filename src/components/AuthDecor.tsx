import { imageUrl } from '../api/images';

/** Fresh, light backdrop: sunrise meadow photo with drifting colour blobs and floating leaves. */
export function AuthBackdrop() {
  return (
    <div className="auth-bg" aria-hidden="true" style={{ ['--auth-photo' as string]: `url(${imageUrl('auth-bg')})` }}>
      <span className="auth-bg__blob auth-bg__blob--a" />
      <span className="auth-bg__blob auth-bg__blob--b" />
      <span className="auth-bg__blob auth-bg__blob--c" />
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} className={`auth-bg__leaf auth-bg__leaf--${i}`} viewBox="0 0 24 24" width="28" height="28">
          <path d="M5 19C5 10 10 4 20 4c0 10-6 15-15 15Z" fill="currentColor" />
          <path d="M5 19 14 10" stroke="#fff" strokeWidth="1.2" fill="none" opacity="0.6" />
        </svg>
      ))}
    </div>
  );
}
