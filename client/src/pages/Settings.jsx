import { useState } from 'react';
import {
  CheckCircle2,
  LayoutList,
  Loader2,
  Moon,
  Palette,
  Save,
  Server,
  Sun,
  Timer,
  XCircle,
} from 'lucide-react';
import Header from '../components/Header.jsx';
import Breadcrumb from '../components/Breadcrumb.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { testConnection } from '../api/mirthApi.js';

// Read by Dashboard.jsx to size its page. Keep the two in sync.
const ITEMS_PER_PAGE_KEY = 'mirthops_items_per_page';
const ITEMS_PER_PAGE_OPTIONS = [5, 10, 15, 20, 25, 50];

const DEFAULT_PAGE_KEY = 'mirthops_default_page';
const DEFAULT_PAGE_OPTIONS = ['Dashboard', 'Channels', 'Server Status'];

const REFRESH_OPTIONS = [
  { label: '15 seconds', value: 15000 },
  { label: '30 seconds', value: 30000 },
  { label: '60 seconds', value: 60000 },
  { label: 'Manual only', value: 0 },
];

// This page owns its design tokens, mirroring the pattern already used by
// Dashboard.jsx — the rest of the app styles with Tailwind utilities. `.dark`
// follows `:root` at equal specificity, so it wins whenever ThemeContext puts
// the .dark class on <html>.
const SETTINGS_CSS = `
:root {
  --text-primary: #0f172a;
  --text-secondary: #64748b;
  --text-muted: #94a3b8;
  --text-accent: #2563eb;
  --text-success: #059669;
  --text-danger: #dc2626;
  --border: #e2e8f0;
  --border-strong: #cbd5e1;
  --surface-0: #ffffff;
  --surface-1: #f1f5f9;
  --surface-2: #ffffff;
  --surface-3: #f8fafc;
  --bg-accent: #eff6ff;
}
.dark {
  --text-primary: #f1f5f9;
  --text-secondary: #94a3b8;
  --text-muted: #64748b;
  --text-accent: #60a5fa;
  --text-success: #34d399;
  --text-danger: #f87171;
  --border: #1e293b;
  --border-strong: #334155;
  --surface-0: #0f172a;
  --surface-1: #1e293b;
  --surface-2: #0f172a;
  --surface-3: #172033;
  --bg-accent: #172554;
}

/* ---------- page header ---------- */
.set-page-title {
  font-size: 20px;
  font-weight: 500;
  color: var(--text-primary);
  margin-bottom: 4px;
}
.set-page-sub {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 20px;
}
.set-divider {
  height: 1px;
  background: var(--border);
  margin-bottom: 20px;
}

/* ---------- two column grid ---------- */
.set-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  align-items: start;
}
@media (max-width: 768px) {
  .set-grid { grid-template-columns: 1fr; }
}
.set-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

/* ---------- cards ---------- */
.set-card {
  background: var(--surface-2);
  border: 0.5px solid var(--border);
  border-radius: 12px;
  overflow: hidden;
  transition: border-color 0.15s ease;
}
.set-card:hover { border-color: var(--border-strong); }
.set-card-head {
  padding: 14px 16px;
  border-bottom: 0.5px solid var(--border);
  display: flex;
  align-items: center;
  gap: 8px;
}
.set-card-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
}
.set-card-body { padding: 16px; }

/* ---------- setting rows ---------- */
.set-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 0.5px solid var(--border);
}
.set-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}
.set-row:first-child { padding-top: 0; }
.set-row-main { flex: 1; min-width: 0; }
.set-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}
.set-desc {
  font-size: 11px;
  color: var(--text-secondary);
  margin-top: 2px;
}
.set-row-control {
  flex-shrink: 0;
  margin-left: 16px;
}

/* ---------- form fields (connection card) ---------- */
.set-field { display: block; margin-bottom: 14px; }
.set-field:last-child { margin-bottom: 0; }
.set-field-label {
  display: block;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--text-secondary);
  margin-bottom: 5px;
}
.set-field-pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 14px;
}
.set-input {
  font-size: 13px;
  padding: 7px 10px;
  border-radius: 6px;
  border: 0.5px solid var(--border);
  background: var(--surface-3);
  color: var(--text-primary);
  width: 100%;
  transition: border-color 0.15s ease;
  font-family: inherit;
}
.set-input:focus {
  border-color: #2563eb;
  outline: none;
}
select.set-input { cursor: pointer; }

.set-note {
  font-size: 11px;
  line-height: 1.6;
  color: var(--text-secondary);
  margin: 14px 0;
}
.set-note code {
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--surface-1);
  color: var(--text-primary);
}

/* ---------- buttons ---------- */
.set-btn-primary {
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 500;
  padding: 8px 16px;
  border-radius: 7px;
  border: none;
  cursor: pointer;
  transition: background 0.15s ease;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: inherit;
}
.set-btn-primary:hover { background: #1d4ed8; }
.set-btn-secondary {
  background: var(--surface-2);
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 400;
  padding: 8px 16px;
  border-radius: 7px;
  border: 0.5px solid var(--border);
  cursor: pointer;
  transition: background 0.15s ease;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: inherit;
}
.set-btn-secondary:hover:not(:disabled) { background: var(--surface-1); }
.set-btn-secondary:disabled { opacity: 0.5; cursor: not-allowed; }

.set-test-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.set-test-msg {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.set-test-ok { color: var(--text-success); }
.set-test-bad { color: var(--text-danger); }

/* ---------- segmented control ---------- */
.set-seg {
  display: inline-flex;
  border-radius: 8px;
  overflow: hidden;
  border: 0.5px solid var(--border);
}
.set-seg button {
  padding: 5px 10px;
  font-size: 12px;
  cursor: pointer;
  border: none;
  border-right: 0.5px solid var(--border);
  transition: all 0.15s ease;
  background: var(--surface-2);
  color: var(--text-secondary);
  font-family: inherit;
}
.set-seg button:last-child { border-right: none; }
.set-seg button:hover:not(.set-seg-on) {
  background: var(--surface-1);
  color: var(--text-primary);
}
.set-seg-on {
  background: #2563eb;
  color: #ffffff;
  font-weight: 500;
}

/* ---------- wrapped option pills (auto refresh) ---------- */
.set-opts { display: flex; flex-wrap: wrap; gap: 8px; }
.set-opt {
  font-size: 12px;
  padding: 6px 12px;
  border-radius: 7px;
  border: 0.5px solid var(--border);
  background: var(--surface-2);
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.15s ease;
  font-family: inherit;
}
.set-opt:hover:not(.set-opt-on) {
  background: var(--surface-1);
  color: var(--text-primary);
}
.set-opt-on {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
  font-weight: 500;
}

/* ---------- theme toggle ---------- */
.set-theme-toggle {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 5px 14px 5px 5px;
  border-radius: 999px;
  border: 0.5px solid var(--border);
  background: var(--surface-2);
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s ease;
  font-family: inherit;
}
.set-theme-toggle:hover { background: var(--surface-1); }
.set-theme-dot {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 26px;
  width: 26px;
  border-radius: 999px;
  background: var(--bg-accent);
  color: var(--text-accent);
}

.set-footer { margin-top: 20px; }
`;

function Field({ label, children }) {
  return (
    <label className="set-field">
      <span className="set-field-label">{label}</span>
      {children}
    </label>
  );
}

function Card({ icon: Icon, title, children }) {
  return (
    <section className="set-card">
      <div className="set-card-head">
        <Icon size={16} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
        <span className="set-card-title">{title}</span>
      </div>
      <div className="set-card-body">{children}</div>
    </section>
  );
}

export default function Settings() {
  const { settings, updateSettings } = useSettings();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const [form, setForm] = useState(settings);
  const [testResult, setTestResult] = useState(null); // { ok, message }
  const [testing, setTesting] = useState(false);
  const [itemsPerPage, setItemsPerPage] = useState(() => {
    const saved = localStorage.getItem(ITEMS_PER_PAGE_KEY);
    return saved ? parseInt(saved, 10) : 10;
  });
  const [defaultPage, setDefaultPage] = useState(() => {
    const saved = localStorage.getItem(DEFAULT_PAGE_KEY);
    return saved || 'Dashboard';
  });

  // Applies immediately — no Save button for this one.
  function selectItemsPerPage(value) {
    setItemsPerPage(value);
    localStorage.setItem(ITEMS_PER_PAGE_KEY, value.toString());
    showToast(`Dashboard will now show ${value} channels per page`, 'success');
  }

  function selectDefaultPage(value) {
    setDefaultPage(value);
    localStorage.setItem(DEFAULT_PAGE_KEY, value);
    showToast(`Default page updated to ${value}`, 'success');
  }

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function save() {
    updateSettings(form);
    showToast('Settings saved', 'success');
  }

  async function runTest() {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await testConnection({
        host: form.mirthHost,
        port: form.mirthPort,
        username: form.mirthUsername,
        password: form.mirthPassword,
      });
      setTestResult(result);
    } catch (err) {
      setTestResult({ ok: false, message: err.message });
    } finally {
      setTesting(false);
    }
  }

  return (
    <>
      <style>{SETTINGS_CSS}</style>
      <Header title="Settings" dataUpdatedAt={null} isFetching={false} onRefresh={() => {}} />
      <Breadcrumb items={['Home', 'Settings']} />

      <div className="p-6">
        <h2 className="set-page-title">Settings</h2>
        <p className="set-page-sub">
          Configure the proxy connection, appearance, and how data is presented across the application.
        </p>
        <div className="set-divider" />

        <div className="set-grid">
          {/* ---------------- LEFT: connection & credentials ---------------- */}
          <div className="set-col">
            <Card icon={Server} title="Proxy Connection">
              <Field label="Proxy URL (Node/Express server)">
                <input
                  className="set-input"
                  value={form.proxyUrl}
                  onChange={(e) => set('proxyUrl', e.target.value)}
                  placeholder="http://localhost:3001"
                />
              </Field>

              <div className="set-field-pair">
                <Field label="Mirth Host">
                  <input
                    className="set-input"
                    value={form.mirthHost}
                    onChange={(e) => set('mirthHost', e.target.value)}
                  />
                </Field>
                <Field label="Mirth Port">
                  <input
                    className="set-input"
                    value={form.mirthPort}
                    onChange={(e) => set('mirthPort', e.target.value)}
                  />
                </Field>
              </div>

              <div className="set-field-pair">
                <Field label="Username">
                  <input
                    className="set-input"
                    value={form.mirthUsername}
                    onChange={(e) => set('mirthUsername', e.target.value)}
                  />
                </Field>
                <Field label="Password">
                  <input
                    type="password"
                    className="set-input"
                    value={form.mirthPassword}
                    onChange={(e) => set('mirthPassword', e.target.value)}
                    placeholder="only used for Test Connection"
                  />
                </Field>
              </div>

              <p className="set-note">
                These credentials are only sent to the proxy's <code>/api/_meta/test-connection</code> endpoint when
                you click Test Connection. The proxy's actual data requests always use the credentials configured in{' '}
                <code>server/.env</code>.
              </p>

              <div className="set-test-row">
                <button onClick={runTest} disabled={testing} className="set-btn-secondary">
                  {testing && <Loader2 size={14} className="animate-spin" />}
                  Test Connection
                </button>
                {testResult && (
                  <span className={`set-test-msg ${testResult.ok ? 'set-test-ok' : 'set-test-bad'}`}>
                    {testResult.ok ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                    {testResult.ok ? 'Connection successful' : testResult.message || 'Connection failed'}
                  </span>
                )}
              </div>
            </Card>
          </div>

          {/* ---------------- RIGHT: preferences ---------------- */}
          <div className="set-col">
            <Card icon={LayoutList} title="Display preferences">
              <div className="set-row">
                <div className="set-row-main">
                  <p className="set-label">Channels per page</p>
                  <p className="set-desc">Number of channels shown per page on the Dashboard table</p>
                </div>
                <div className="set-row-control">
                  <div className="set-seg">
                    {ITEMS_PER_PAGE_OPTIONS.map((value) => (
                      <button
                        key={value}
                        onClick={() => selectItemsPerPage(value)}
                        aria-pressed={itemsPerPage === value}
                        className={itemsPerPage === value ? 'set-seg-on' : ''}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="set-row">
                <div className="set-row-main">
                  <p className="set-label">Default page</p>
                  <p className="set-desc">Which page loads first when you open the application</p>
                </div>
                <div className="set-row-control">
                  <select
                    className="set-input"
                    value={defaultPage}
                    onChange={(e) => selectDefaultPage(e.target.value)}
                  >
                    {DEFAULT_PAGE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </Card>

            <Card icon={Palette} title="Appearance">
              <div className="set-row">
                <div className="set-row-main">
                  <p className="set-label">Theme</p>
                  <p className="set-desc">Switch between light and dark mode</p>
                </div>
                <div className="set-row-control">
                  <button onClick={toggleTheme} className="set-theme-toggle">
                    <span className="set-theme-dot">
                      {theme === 'dark' ? <Moon size={14} /> : <Sun size={14} />}
                    </span>
                    {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
                  </button>
                </div>
              </div>
            </Card>

            <Card icon={Timer} title="Auto Refresh">
              <div className="set-opts">
                {REFRESH_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => set('refreshInterval', opt.value)}
                    className={`set-opt ${form.refreshInterval === opt.value ? 'set-opt-on' : ''}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </Card>
          </div>
        </div>

        {/* Sits below the grid rather than inside a column: save() writes the
            whole `form`, which spans the connection fields on the left and the
            refresh interval on the right. */}
        <div className="set-footer">
          <button onClick={save} className="set-btn-primary">
            <Save size={15} /> Save Settings
          </button>
        </div>
      </div>
    </>
  );
}
