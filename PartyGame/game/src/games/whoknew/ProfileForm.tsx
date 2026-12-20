// Who Knew? background profile (birthday, height, cities). The fun questions are asked during the game. Every answer is optional; places are picked from a city list only.
import { useEffect, useRef, useState } from 'react';
import { PROFILE_FIELDS, type ProfileField } from '../../../shared/profile';
import { getNet, serverUrl } from '../../net';
import { ErrorText } from '../../ui/common';

type Value = any;
const GROUPS: { key: ProfileField['group']; title: string }[] = [
  { key: 'basics', title: 'The basics' },
  { key: 'places', title: 'Places' },
];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function ProfileForm({ onClose }: { onClose: () => void }) {
  const [vals, setVals] = useState<Record<string, Value>>({});
  const [loaded, setLoaded] = useState(false);
  const [page, setPage] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getNet()
      .request<{ profile: Record<string, Value> }>('profile:get')
      .then((r) => setVals(r.profile ?? {}))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const group = GROUPS[page];
  const fields = PROFILE_FIELDS.filter((f) => f.group === group.key);
  const set = (k: string, v: Value) => setVals((o) => ({ ...o, [k]: v }));

  const save = async (next: number | 'close') => {
    setSaving(true);
    setErr(null);
    const payload: Record<string, unknown> = {};
    for (const f of fields) {
      const v = vals[f.key];
      payload[f.key] = v == null || v === '' ? null : f.kind === 'place' ? v.id : v;
    }
    try {
      await getNet().act('profile', payload);
      if (next === 'close') onClose();
      else setPage(next);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return <p className="hint">Loading…</p>;
  return (
    <div className="profile-form">
      <h2>{group.title}</h2>
      <p className="hint">
        Page {page + 1} of {GROUPS.length}. Skip anything you like. Answers are deleted when the room closes.
      </p>
      {fields.map((f) => (
        <div key={f.key} className="pf-field">
          <label className="pf-ask">{f.ask}</label>
          <FieldInput f={f} value={vals[f.key]} onChange={(v) => set(f.key, v)} />
        </div>
      ))}
      <ErrorText error={err} />
      <div className="row gap">
        {page > 0 && (
          <button className="btn ghost" disabled={saving} onClick={() => save(page - 1)}>
            Back
          </button>
        )}
        {page < GROUPS.length - 1 ? (
          <button className="btn big" disabled={saving} onClick={() => save(page + 1)}>
            Next
          </button>
        ) : (
          <button className="btn big" disabled={saving} onClick={() => save('close')}>
            Done
          </button>
        )}
      </div>
      <button className="btn small ghost" disabled={saving} onClick={() => save('close')}>
        Save and finish later
      </button>
    </div>
  );
}

function FieldInput({ f, value, onChange }: { f: ProfileField; value: Value; onChange: (v: Value) => void }) {
  switch (f.kind) {
    case 'number':
      return <input type="number" inputMode="decimal" min={f.min} max={f.max} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />;
    case 'text':
      return <input type="text" maxLength={40} placeholder={f.placeholder} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'choice':
      return (
        <div className="pf-choices">
          {f.options!.map((o) => (
            <button key={o} type="button" className={`choice ${value === o ? 'on' : ''}`} onClick={() => onChange(value === o ? null : o)}>
              {o}
            </button>
          ))}
        </div>
      );
    case 'date':
      return (
        <div className="row gap">
          <select value={value?.m ?? ''} onChange={(e) => onChange(e.target.value ? { ...value, m: Number(e.target.value), d: value?.d ?? 1 } : null)}>
            <option value="">Month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select value={value?.d ?? ''} disabled={!value?.m} onChange={(e) => onChange({ ...value, d: Number(e.target.value) })}>
            {Array.from({ length: 31 }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
          <select value={value?.y ?? ''} disabled={!value?.m} onChange={(e) => onChange({ m: value.m, d: value.d ?? 1, ...(e.target.value ? { y: Number(e.target.value) } : {}) })}>
            <option value="">Year (optional)</option>
            {Array.from({ length: 2022 - 1920 + 1 }, (_, i) => 2022 - i).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      );
    case 'height':
      return <HeightInput value={value} onChange={onChange} />;
    case 'place':
      return <PlaceInput value={value} onChange={onChange} />;
  }
}

function HeightInput({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  const [metric, setMetric] = useState(false);
  const totalIn = value ? value / 2.54 : null;
  const ft = totalIn ? Math.floor(Math.round(totalIn) / 12) : '';
  const inch = totalIn ? Math.round(totalIn) % 12 : '';
  return (
    <div className="row gap">
      {metric ? (
        <>
          <input type="number" inputMode="numeric" min={90} max={250} value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)} />
          <span className="unit">cm</span>
        </>
      ) : (
        <>
          <input type="number" inputMode="numeric" min={3} max={8} value={ft} onChange={(e) => onChange(e.target.value ? Math.round((Number(e.target.value) * 12 + Number(inch || 0)) * 2.54) : null)} aria-label="Feet" />
          <span className="unit">ft</span>
          <input type="number" inputMode="numeric" min={0} max={11} value={inch} onChange={(e) => onChange(Math.round((Number(ft || 5) * 12 + Number(e.target.value || 0)) * 2.54))} aria-label="Inches" />
          <span className="unit">in</span>
        </>
      )}
      <button type="button" className="btn small ghost" onClick={() => setMetric(!metric)}>
        {metric ? 'ft/in' : 'cm'}
      </button>
    </div>
  );
}

function PlaceInput({ value, onChange }: { value: { id: string; label: string } | null; onChange: (v: { id: string; label: string } | null) => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<{ id: string; label: string }[]>([]);
  const seq = useRef(0);
  useEffect(() => {
    if (q.trim().length < 2) return setHits([]);
    const my = ++seq.current;
    const t = setTimeout(() => {
      fetch(`${serverUrl()}/api/places?q=${encodeURIComponent(q.trim())}`)
        .then((r) => r.json())
        .then((r) => my === seq.current && setHits(Array.isArray(r) ? r : []))
        .catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [q]);
  if (value)
    return (
      <div className="row gap pf-place">
        <b>📍 {value.label}</b>
        <button type="button" className="btn small ghost" onClick={() => onChange(null)}>
          Change
        </button>
      </div>
    );
  return (
    <div className="pf-place-search">
      <input type="text" placeholder="Start typing a city…" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      {hits.length > 0 && (
        <div className="pf-hits">
          {hits.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => {
                onChange(h);
                setQ('');
                setHits([]);
              }}
            >
              {h.label}
            </button>
          ))}
        </div>
      )}
      <p className="small">Cities only, never your address.</p>
    </div>
  );
}
