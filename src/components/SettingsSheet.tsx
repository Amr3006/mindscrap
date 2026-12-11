// Settings sheet: appearance, AI models, topic tidy, log.
import { useEffect, useState } from 'react';
import { Sheet } from './Sheet';
import { Seg } from './ui';
import type { Prefs } from '../hooks/usePrefs';
import { api } from '../lib/api';

export function SettingsSheet({ prefs, onTidied }: { prefs: Prefs; onTidied: () => void }) {
  const { theme, setTheme, dens, setDens, fsz, setFsz, fnt, setFnt, sum, setSum } = prefs;
  const [busy, setBusy] = useState('');
  const [cfg, setCfg] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const refreshLogs = async () => {
    try {
      setLogs(await api('/logs'));
    } catch {}
  };
  useEffect(() => {
    (async () => {
      try {
        setCfg(await api('/settings'));
      } catch {}
    })();
    refreshLogs();
  }, []);
  const saveCfg = async (k: string, v: string) => {
    await api('/settings', { method: 'PUT', body: JSON.stringify({ [k]: v }) });
    setCfg((c: any) => ({ ...c, [k]: v }));
  };
  const test = async () => {
    setBusy('Testing…');
    try {
      const r = await api('/ai-test', { method: 'POST' });
      setBusy(r.ok ? `✓ ${r.model}: ${r.reply}` : '✗ ' + r.error);
    } catch {
      setBusy('✗ request failed');
    }
    refreshLogs();
  };
  const tidy = async () => {
    setBusy('Tidying topics…');
    try {
      const r = await api('/topics/tidy', { method: 'POST' });
      setBusy(`Done: ${r.merged} merged, ${r.groups} grouped, ${r.removed} empty removed`);
      onTidied();
    } catch {
      setBusy('Failed — see log');
    }
    refreshLogs();
  };
  return (
    <Sheet>
      <h2>Settings</h2>
      <label>Appearance</label>
      <Seg
        v={theme}
        s={setTheme}
        o={[
          ['system', 'Auto'],
          ['light', 'Light'],
          ['dark', 'Dark'],
        ]}
      />
      <label>Card size</label>
      <Seg
        v={dens}
        s={setDens}
        o={[
          ['comfortable', 'Roomy'],
          ['compact', 'Compact'],
        ]}
      />
      <small className="hint">
        Roomy: 2 larger cards per row on phone. Compact: 3 smaller cards per row, more on screen.
      </small>
      <label>Text size</label>
      <Seg
        v={fsz}
        s={setFsz}
        o={[
          ['0.9', 'Small'],
          ['1', 'Default'],
          ['1.12', 'Large'],
          ['1.25', 'XL'],
        ]}
      />
      <label>Font</label>
      <Seg
        v={fnt}
        s={setFnt}
        o={[
          ['editorial', 'Editorial'],
          ['sans', 'Sans'],
          ['serif', 'Serif'],
          ['system', 'System'],
        ]}
      />
      <label>Summaries on cards</label>
      <Seg
        v={sum}
        s={setSum}
        o={[
          ['full', 'Full'],
          ['clamp', '2 lines'],
          ['off', 'Hide'],
        ]}
      />
      <label>AI model {cfg && !cfg.key_set && <b className="warn">· API key missing</b>}</label>
      <input
        key={'m' + cfg?.ai_model}
        defaultValue={cfg?.ai_model || ''}
        placeholder={cfg?.model_default || 'model name'}
        onBlur={(e) => saveCfg('ai_model', e.target.value)}
      />
      <label>Vision model (for images; blank = same model)</label>
      <input
        key={'v' + cfg?.ai_vision_model}
        defaultValue={cfg?.ai_vision_model || ''}
        placeholder={cfg?.vision_default || 'same as AI model'}
        onBlur={(e) => saveCfg('ai_vision_model', e.target.value)}
      />
      <div className="row">
        <button onClick={test}>Test AI</button>
        <button onClick={tidy}>Tidy topics</button>
      </div>
      <small>
        {busy ||
          'Topics are tidied automatically as your library grows: AI merges duplicates and groups related subjects.'}
      </small>
      <button onClick={() => location.reload()}>Reload app</button>
      <label>
        Log{' '}
        <a
          onClick={async () => {
            await api('/logs', { method: 'DELETE' });
            refreshLogs();
          }}
        >
          clear
        </a>{' '}
        · <a onClick={refreshLogs}>refresh</a>
      </label>
      <div className="log">
        {logs.length ? (
          logs.map((l) => (
            <p key={l.id} className={l.level}>
              <b>{new Date(l.ts).toLocaleString()}</b> {l.msg}
            </p>
          ))
        ) : (
          <p>No errors logged.</p>
        )}
      </div>
      <a href="/cdn-cgi/access/logout">Sign out</a>
    </Sheet>
  );
}
