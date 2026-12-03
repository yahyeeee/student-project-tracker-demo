import React, { useState } from 'react';

export default function Login({ api, lecturerSetup }) {
  const [role, setRole] = useState('student');
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const creating = mode !== 'login';
  const lecturer = role === 'lecturer';
  const title = creating ? (lecturer ? 'Set up lecturer account' : 'Create student account') : 'Sign in';

  function select(nextRole, nextMode = 'login') {
    setRole(nextRole);
    setMode(nextMode);
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      await api('auth', { method: 'POST', body: { ...values, role, action: mode } });
      window.location.replace('/' + window.location.hash);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return (
    <>
      <header className="navbar border-bottom py-3">
        <div className="container">
          <span className="navbar-brand d-flex align-items-center gap-2">
            <img src="/assets/icons/brand.svg" width="30" height="30" alt="" />
            Project Tracker
          </span>
        </div>
      </header>
      <main className="container py-5">
        <div className="row justify-content-center">
          <section className="col-12 col-md-8 col-lg-5" aria-labelledby="loginTitle">
            <div className="card rounded-4 shadow-sm">
              <div className="card-body p-4 p-lg-5">
                <p className="eyebrow text-body-secondary mb-2">Internet Programming II</p>
                <h1 id="loginTitle" className="h2 fw-bold mb-3">{title}</h1>
                <div className="d-flex gap-2 mb-4" role="group" aria-label="Account role">
                  <button type="button" disabled={busy} aria-pressed={!lecturer}
                    className={`btn flex-fill ${lecturer ? 'btn-outline-primary' : 'btn-primary'}`}
                    onClick={() => select('student')}>Student</button>
                  <button type="button" disabled={busy} aria-pressed={lecturer}
                    className={`btn flex-fill ${lecturer ? 'btn-primary' : 'btn-outline-primary'}`}
                    onClick={() => select('lecturer')}>Lecturer</button>
                </div>
                <form key={role + mode} onSubmit={submit}>
                  <fieldset disabled={busy}>
                    {creating && <div className="mb-3">
                      <label htmlFor="authName" className="form-label small fw-semibold">Full name</label>
                      <input id="authName" name="name" autoComplete="name" className="form-control" maxLength={80} required />
                    </div>}
                    <div className="mb-3">
                      <label htmlFor="authEmail" className="form-label small fw-semibold">Email address</label>
                      <input id="authEmail" name="email" type="email" autoComplete="username" className="form-control" maxLength={254} required />
                    </div>
                    <div className="mb-3">
                      <label htmlFor="authPassword" className="form-label small fw-semibold">Password</label>
                      <input id="authPassword" name="password" type="password" className="form-control"
                        autoComplete={creating ? 'new-password' : 'current-password'} minLength={creating ? 12 : undefined}
                        maxLength={128} required />
                      {creating && <div className="form-text">Use at least 12 characters.</div>}
                    </div>
                    {mode === 'setupLecturer' && <div className="mb-3">
                      <label htmlFor="setupToken" className="form-label small fw-semibold">Lecturer setup code</label>
                      <input id="setupToken" name="setupToken" type="password" autoComplete="off" className="form-control" required />
                    </div>}
                    <button type="submit" className="btn btn-primary w-100 py-2">{busy ? 'Please wait…' : title}</button>
                  </fieldset>
                </form>
                {error && <p className="small text-danger mt-3 mb-0" role="alert">{error}</p>}
                {creating && <button type="button" disabled={busy} className="btn btn-link px-0 mt-2"
                  onClick={() => select(role)}>Back to sign in</button>}
                {!creating && !lecturer && <button type="button" disabled={busy} className="btn btn-link px-0 mt-2"
                  onClick={() => select(role, 'register')}>Create student account</button>}
                {!creating && lecturer && lecturerSetup && <button type="button" disabled={busy} className="btn btn-link px-0 mt-2"
                  onClick={() => select(role, 'setupLecturer')}>Set up lecturer account</button>}
              </div>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
