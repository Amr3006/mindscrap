// Settings sheet: General (appearance, AI, topics, log) and View (everything about how the library looks).
import { useEffect, useState } from 'react';
import { Sheet } from './Sheet';
import { Chip, Seg } from './ui';
import { ViewSettings } from './ViewSettings';
import type { Prefs } from '../hooks/usePrefs';
import { api } from '../lib/api';

// Languages offered for AI output (most widely used ones, including Arabic): [English name sent to the model, native name]
const LANGS: [string, string, string][] = [
  ['English', 'English', 'en'],
  ['Arabic', 'العربية', 'ar'],
  ['Spanish', 'Español', 'es'],
  ['French', 'Français', 'fr'],
  ['German', 'Deutsch', 'de'],
  ['Portuguese', 'Português', 'pt'],
  ['Italian', 'Italiano', 'it'],
  ['Russian', 'Русский', 'ru'],
  ['Turkish', 'Türkçe', 'tr'],
  ['Hindi', 'हिन्दी', 'hi'],
  ['Chinese', '中文', 'zh'],
  ['Japanese', '日本語', 'ja'],
  ['Korean', '한국어', 'ko'],
  ['Bengali', 'বাংলা', 'bn'],
  ['Indonesian', 'Bahasa Indonesia', 'id'],
];
// language names written in the chosen language (Intl.DisplayNames), e.g. English shows as the Arabic word for English when Arabic is chosen
const nameIn = (loc: string, code: string, fallback: string) => {
  try {
    return new (Intl as any).DisplayNames([loc], { type: 'language' }).of(code) || fallback;
  } catch {
    return fallback;
  }
};

export function SettingsSheet({ prefs, onTidied }: { prefs: Prefs; onTidied: () => void }) {
  const { theme, setTheme } = prefs;
  const [tab, setTab] = useState('general');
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
      <div className="tabs">
        <Chip on={tab === 'general'} onClick={() => setTab('general')}>
          General
        </Chip>
        <Chip on={tab === 'view'} onClick={() => setTab('view')}>
          View
        </Chip>
      </div>
      {tab === 'view' ? (
        <ViewSettings prefs={prefs} />
      ) : (
        <>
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
          <small className="hint">Font, text size, layout, cards, images and background are in the View tab.</small>
          <label>AI language (new items)</label>
          <div className="langs">
            {LANGS.map(([name, native, code]) => {
              const sel = LANGS.find((l) => l[0] === (cfg?.ai_lang || 'English'))?.[2] || 'en';
              const sub = nameIn(sel, code, name);
              return (
                <button
                  key={name}
                  className={'lang' + ((cfg?.ai_lang || 'English') === name ? ' on' : '')}
                  onClick={() => saveCfg('ai_lang', name)}
                >
                  <b lang={code}>{native}</b>
                  <i lang={sel} className={/^[\p{Script=Latin}\p{Script=Cyrillic}\s]+$/u.test(sub) ? '' : 'nl'}>
                    {sub}
                  </i>
                </button>
              );
            })}
          </div>
          <small className="hint">
            New saves are titled, summarised and tagged in this language. Items you already saved stay as they are
            (Re-analyze on an item converts that one).
          </small>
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
        </>
      )}
    </Sheet>
  );
}
