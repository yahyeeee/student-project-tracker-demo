import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Login from './Login.jsx';
import { fields, statuses } from './project-fields.js';

async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch('/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Project-Tracker': '1' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(data.error || 'The request failed. Please try again.'), { status: response.status });
  }
  return data;
}

function Icon({ name, className = 'icon' }) {
  return <img className={className} src={`/assets/icons/${name}.svg`} alt="" />;
}

function Navigation({ lecturer }) {
  return (
    <nav className="navbar navbar-expand-md border-bottom py-3" aria-label="Main navigation">
      <div className="container">
        <a className="navbar-brand d-flex align-items-center gap-2" href="#">
          <img src="/assets/icons/brand.svg" width="30" height="30" alt="" />
          Project Tracker
        </a>
        <button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainMenu"
          aria-controls="mainMenu" aria-expanded="false" aria-label="Toggle navigation">
          <span className="navbar-toggler-icon" />
        </button>
        <div className="collapse navbar-collapse" id="mainMenu">
          <ul className="navbar-nav ms-auto gap-md-3">
            <li className="nav-item"><a className="nav-link active" aria-current="page" href="#overview">Overview</a></li>
            <li className="nav-item"><a className="nav-link" href="#projects">Projects</a></li>
            <li className="nav-item"><a className="nav-link" href="#submission">{lecturer ? 'Review proposals' : 'Submit a title'}</a></li>
          </ul>
        </div>
      </div>
    </nav>
  );
}

function Hero({ lecturer }) {
  return (
    <section className="hero rounded-4 p-4 p-lg-5 mb-4" aria-labelledby="pageTitle">
      <div className="row align-items-center g-4">
        <div className="col-12 col-md-7">
          <p className="eyebrow mb-3">Internet Programming II / Project workspace</p>
          <h1 id="pageTitle" className="display-5 fw-bold mb-3">Small ideas.<br />Real projects.</h1>
          <p className="text-body-secondary mb-4">Give your idea a place to grow. Submit a project title and follow your group's progress.</p>
          <a href="#submission" className="btn btn-primary rounded-3 px-4 py-2">{lecturer ? 'Review proposals' : 'Explore the form'} <span aria-hidden="true">→</span></a>
        </div>
        <div className="col-12 col-md-5 text-center">
          <img src="/assets/images/project-board.svg" className="img-fluid" width="480" height="280"
            alt="Illustration of a project board with task cards and completion marks" />
        </div>
      </div>
    </section>
  );
}

function Summary({ projects }) {
  const cards = [
    { icon: 'folder', label: 'Total projects', count: projects?.length },
    { icon: 'clock', label: 'Pending review', count: projects?.filter((project) => project.status === 'pending').length },
    { icon: 'check', label: 'Approved', count: projects?.filter((project) => project.status === 'approved').length },
  ];
  return (
    <section className="row g-3 mb-4" aria-label="Project summary">
      {cards.map(({ icon, label, count }) => (
        <div className="col-12 col-md-4" key={icon}>
          <div className="card h-100 rounded-4 shadow-sm">
            <div className="card-body d-flex align-items-center gap-3 p-4">
              <span className={icon === 'clock' ? 'icon-box warm' : 'icon-box'}><Icon name={icon} /></span>
              <div>
                <p className="small text-body-secondary mb-1">{label}</p>
                <p className="h2 fw-bold mb-0">{count ?? '—'}</p>
              </div>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}

function ProjectForm({ project, available, onSave, onCancel }) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const formRef = useRef(null);

  useEffect(() => {
    if (project) formRef.current?.elements.title.focus();
  }, [project]);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await onSave(values, project);
      if (!project) {
        form.reset();
        setMessage('Project submitted for review.');
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="col-12 col-lg-4" id="submission" aria-labelledby="formTitle">
      <div className="card rounded-4 shadow-sm h-100"><div className="card-body p-4">
        <p className="eyebrow text-body-secondary mb-2">{project ? 'Review' : 'Start here'}</p>
        <h2 id="formTitle" className="h4 fw-bold mb-2">{project ? 'Edit project' : 'Your next big idea'}</h2>
        <p className="small text-body-secondary mb-4">{project ? 'Update the proposal or its review status.' : 'A clear title is the first step.'}</p>
        <form ref={formRef} onSubmit={submit} aria-describedby="previewNote">
          <fieldset disabled={saving}>
            {fields.map(({ id, name, label, placeholder, max }) => {
              const props = { id, name, className: 'form-control', placeholder, maxLength: max, required: true, defaultValue: project?.[name] };
              return (
                <div className="mb-3" key={name}>
                  <label htmlFor={id} className="form-label small fw-semibold">{label}</label>
                  {name === 'description' ? <textarea {...props} rows="3" /> : <input {...props} />}
                </div>
              );
            })}
            {project && (
              <div className="mb-3">
                <label htmlFor="projectStatus" className="form-label small fw-semibold">Review status</label>
                <select id="projectStatus" name="status" className="form-select" defaultValue={project.status}>
                  {Object.entries(statuses).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
            )}
            <button type="submit" disabled={!available} className="btn btn-primary w-100 py-2">
              {saving ? 'Saving…' : project ? 'Save changes' : 'Submit project'}
            </button>
            {project && <button type="button" className="btn btn-outline-primary w-100 mt-2" onClick={onCancel}>Cancel edit</button>}
          </fieldset>
          <p id="previewNote" className="small text-body-secondary mt-3 mb-0">
            {project ? 'Saved changes appear on the class board.' : 'Signed-in class members can see submissions. Use a group label and leave out personal details.'}
          </p>
          {error && <p className="small text-danger mt-3 mb-0" role="alert">{error}</p>}
          {message && <p className="small text-success mt-3 mb-0" role="status">{message}</p>}
        </form>
      </div></div>
    </section>
  );
}

function ProjectBoard({ projects, loading, failure, onRefresh, reviewer, onEdit, onDelete, notice }) {
  return (
    <section className="col-12 col-lg-8" id="projects" aria-labelledby="listTitle">
      <div className="card rounded-4 shadow-sm h-100">
        <div className="card-body p-4 pb-2">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
            <h2 id="listTitle" className="h4 fw-bold mb-0">Project board</h2>
            <span className="badge text-bg-light border rounded-pill">
              {projects ? `${projects.length} ${projects.length === 1 ? 'project' : 'projects'}` : 'Project records'}
            </span>
          </div>
          <p className="small text-body-secondary">A shared class view of ideas and review decisions.</p>
          <p className="small text-body-secondary d-md-none mb-2">Swipe the table to see all columns →</p>
        </div>
        <div className="table-responsive px-2">
          <table className="table table-striped align-middle mb-0">
            <caption className="px-3">Project proposals and their current review status.</caption>
            <thead><tr>
              <th scope="col">Project</th><th scope="col">Group</th><th scope="col">Status</th>
              {reviewer && <th scope="col">Actions</th>}
            </tr></thead>
            <tbody>
              {projects?.map((project) => {
                const status = statuses[project.status] || statuses.pending;
                return (
                  <tr key={project.id}>
                    <td className="project-name">
                      <span className="fw-semibold text-break">{project.title}</span>
                      <span className="d-block small text-body-secondary mt-1 text-break">{project.description}</span>
                    </td>
                    <td className="text-nowrap small">{project.groupName}</td>
                    <td><span className={`badge text-bg-${status.badge} rounded-pill`}>{status.label}</span></td>
                    {reviewer && <td>
                      <div className="d-flex gap-2">
                        <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => onEdit(project)}
                          aria-label={`Edit ${project.title}`}>Edit</button>
                        <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => onDelete(project)}
                          aria-label={`Delete ${project.title}`}>Delete</button>
                      </div>
                    </td>}
                  </tr>
                );
              })}
              {!projects?.length && <tr>
                <td colSpan={reviewer ? 4 : 3} className="small text-body-secondary" role={failure ? 'alert' : 'status'}>
                  {loading ? 'Loading projects…' : failure || 'No project proposals yet.'}
                </td>
              </tr>}
            </tbody>
          </table>
        </div>
        <div className="card-body p-4 pt-3">
          <div className="alert alert-light small d-flex align-items-start gap-2 mb-0" role="note">
            <Icon name="info" className="icon flex-shrink-0" />
            <div className="flex-grow-1">
              <span>New proposals are marked pending until the lecturer makes a decision.</span>
              {failure && Boolean(projects?.length) && <p className="text-danger mb-0" role="alert">{failure}</p>}
              {notice && <p className={`mb-0 ${notice.error ? 'text-danger' : 'text-success'}`} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
            </div>
            <button type="button" className="btn btn-sm btn-outline-primary" disabled={loading} onClick={onRefresh}>Refresh</button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Dashboard({ user }) {
  const [projects, setProjects] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState('');
  const lecturer = user.role === 'lecturer';
  const [signingOut, setSigningOut] = useState(false);
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState(null);
  const mutationCount = useRef(0);

  async function refresh() {
    const lastMutation = mutationCount.current;
    setLoading(true);
    setFailure('');
    try {
      const records = await api('projects');
      if (lastMutation === mutationCount.current) setProjects(records);
    } catch (error) {
      if (error.status === 401) returnToLogin();
      setFailure(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, []);

  async function logout() {
    setSigningOut(true);
    try {
      await api('auth', { method: 'DELETE' });
      returnToLogin();
    } catch (error) {
      setNotice({ error: true, text: error.message });
      setSigningOut(false);
    }
  }

  async function save(values, project) {
    try {
      const saved = await api(project ? `projects?id=${project.id}` : 'projects', {
        method: project ? 'PATCH' : 'POST',
        body: project ? { ...values, updatedAt: project.updatedAt } : values,
      });
      mutationCount.current += 1;
      setFailure('');
      setProjects((current) => project
        ? current.map((entry) => entry.id === saved.id ? saved : entry)
        : [saved, ...(current || [])]);
      if (project) {
        setNotice({ text: 'Project updated.' });
        setEditing(null);
      }
    } catch (error) {
      if (error.status === 401) returnToLogin();
      throw error;
    }
  }

  async function remove(project) {
    if (!window.confirm(`Delete “${project.title}” from the project board?`)) return;
    try {
      await api(`projects?id=${project.id}`, { method: 'DELETE', body: { updatedAt: project.updatedAt } });
      mutationCount.current += 1;
      setFailure('');
      setProjects((current) => current.filter((entry) => entry.id !== project.id));
      setEditing((current) => current?.id === project.id ? null : current);
      setNotice({ text: 'Project deleted.' });
    } catch (error) {
      if (error.status === 401) returnToLogin();
      setNotice({ error: true, text: error.message });
    }
  }

  return (
    <>
      <Navigation lecturer={lecturer} />
      <main className="container py-4" id="overview">
        <Hero lecturer={lecturer} />
        <Summary projects={projects} />
        <div className="row g-4 mb-4">
          {(!lecturer || editing) ? (
            <ProjectForm key={editing?.id || 'new'} project={editing} available={!loading} onSave={save} onCancel={() => setEditing(null)} />
          ) : (
            <section className="col-12 col-lg-4" id="submission" aria-labelledby="lecturerTitle">
              <div className="card rounded-4 shadow-sm h-100"><div className="card-body p-4">
                <p className="eyebrow text-body-secondary mb-2">Lecturer</p>
                <h2 id="lecturerTitle" className="h4 fw-bold mb-2">Review proposals</h2>
                <p className="small text-body-secondary mb-0">Choose Edit on a project to update it, approve it, or request revisions.</p>
              </div></div>
            </section>
          )}
          <ProjectBoard projects={projects} loading={loading} failure={failure} onRefresh={refresh} reviewer={lecturer}
            onEdit={(project) => { setEditing(project); document.getElementById('submission').scrollIntoView(); }}
            onDelete={remove} notice={notice} />
        </div>
      </main>
      <footer className="container py-4 small d-flex flex-wrap justify-content-between gap-2 border-top">
        <span>Student Project Tracker</span><span>Internet Programming II · Bootstrap lab</span>
        <div className="d-flex align-items-center flex-wrap gap-2 w-100">
          <span>Signed in as {user.name} ({lecturer ? 'Lecturer' : 'Student'})</span>
          <button type="button" disabled={signingOut} className="btn btn-sm btn-outline-primary" onClick={logout}>Sign out</button>
        </div>
      </footer>
    </>
  );
}

function returnToLogin() {
  window.location.replace('/login' + window.location.hash);
}

function App() {
  const [session, setSession] = useState(null);
  const [failure, setFailure] = useState('');
  const loginPage = window.location.pathname === '/login';

  useEffect(() => {
    api('auth').then((result) => {
      if (result.user && loginPage) {
        window.location.replace('/' + window.location.hash);
      } else if (!result.user && !loginPage) {
        returnToLogin();
      } else {
        setSession(result);
      }
    }).catch((error) => setFailure(error.message));
  }, [loginPage]);

  if (failure) return (
    <main className="container py-5">
      <p role="alert">{failure}</p>
      <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Try again</button>
    </main>
  );
  if (!session) return <main className="container py-5" role="status">Loading Student Project Tracker…</main>;
  if (loginPage) return <Login api={api} lecturerSetup={session.lecturerSetup} />;
  return <Dashboard user={session.user} />;
}

createRoot(document.getElementById('root')).render(<App />);
