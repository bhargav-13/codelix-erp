import React, { useState } from 'react';
import { Database, Eraser, ImagePlus, RotateCcw } from 'lucide-react';
import { clearDemoData, resetDemoData, useStoreStatus } from '../data/demoStore';
import { NAV } from '../nav';
import { ACCENTS, useSettings, type CompanySettings } from '../settings';
import { Badge, Button, Card, Field, Modal, PageHeader, Select, cx, toast } from '../ui';

/** The two data actions. On the server they change the shared data for every user, so each asks first. */
const DATA_ACTIONS = {
  restore: {
    title: 'Restore sample data?',
    message: (who: string) => `The sample records come back in the marked modules, and everything entered in those modules since then is removed, ${who}. This cannot be undone.`,
    confirm: 'Yes, restore',
    done: 'Sample data restored',
    run: () => resetDemoData(),
  },
  blank: {
    title: 'Start with blank data?',
    message: (who: string) => `The marked modules are emptied ${who}, so you can enter your own records. What is in them now cannot be brought back, but the sample records can be restored later.`,
    confirm: 'Yes, clear them',
    done: 'The marked modules are now blank',
    run: () => clearDemoData(),
  },
} as const;
type DataAction = keyof typeof DATA_ACTIONS;

const Settings: React.FC = () => {
  const { settings, update } = useSettings();
  const store = useStoreStatus();
  const [asking, setAsking] = useState<DataAction | null>(null);
  const [busy, setBusy] = useState(false);
  // The dialog keeps its text while it fades out.
  const [lastAsked, setLastAsked] = useState<DataAction>('restore');
  const ask = (a: DataAction) => { setLastAsked(a); setAsking(a); };
  const dialog = DATA_ACTIONS[asking ?? lastAsked];

  const runAction = async () => {
    if (!asking) return;
    const action = DATA_ACTIONS[asking];
    setBusy(true);
    try {
      await action.run();
      toast.ok(action.done);
      setAsking(null);
    } catch (e) {
      const status = (e as { response?: { status?: number } } | null)?.response?.status;
      toast.err(status === 403 ? 'Only an admin or owner can do this' : 'Could not finish. Check the connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const onLogo = (file?: File) => {
    if (!file) return;
    if (file.size > 300_000) { toast.err('Logo must be under 300 KB'); return; }
    const reader = new FileReader();
    reader.onload = () => update({ logoDataUrl: String(reader.result) });
    reader.readAsDataURL(file);
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Company profile, appearance and data." />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Company" className="pb-5">
          <div className="space-y-4 px-5 pt-2">
            <Field label="Company name">
              <input className="field" value={settings.companyName} onChange={e => update({ companyName: e.target.value })} />
            </Field>
            <Field label="Tagline">
              <input className="field" value={settings.tagline} onChange={e => update({ tagline: e.target.value })} />
            </Field>
            <Field label="Industry">
              <Select
                className="field"
                value={settings.industry}
                onChange={e => update({ industry: e.target.value as CompanySettings['industry'] })}
              >
                <option value="manufacturing">General manufacturing</option>
                <option value="forging">Forging & casting</option>
                <option value="plating">Plating & finishing</option>
              </Select>
            </Field>
            <Field label="Logo">
              <div className="flex items-center gap-3">
                {settings.logoDataUrl
                  ? <img src={settings.logoDataUrl} alt="" className="h-12 w-12 rounded-lg border border-line object-contain" />
                  : <span className="grid h-12 w-12 place-items-center rounded-lg border border-dashed border-line text-ink-3"><ImagePlus size={18} /></span>}
                <label className="cursor-pointer">
                  <input type="file" accept="image/*" className="hidden" onChange={e => onLogo(e.target.files?.[0])} />
                  <span className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-[13px] font-medium hover:bg-muted">Upload</span>
                </label>
                {settings.logoDataUrl && <Button size="sm" variant="ghost" onClick={() => update({ logoDataUrl: undefined })}>Remove</Button>}
              </div>
            </Field>
            <p className="text-[12px] text-ink-3">The name, logo and colour are remembered on this device. Set them again on another computer or phone.</p>
          </div>
        </Card>

        <Card title="Appearance" className="pb-5">
          <div className="space-y-5 px-5 pt-2">
            <Field label="Brand colour">
              <div className="flex flex-wrap items-center gap-2">
                {ACCENTS.map(c => (
                  <button
                    key={c}
                    onClick={() => update({ accent: c })}
                    title={c}
                    aria-label={`Use brand colour ${c}`}
                    aria-pressed={settings.accent === c}
                    style={{ background: c }}
                    className={cx('h-8 w-8 rounded-full ring-offset-2 ring-offset-surface', settings.accent === c && 'ring-2 ring-ink')}
                  />
                ))}
                <input type="color" value={settings.accent} onChange={e => update({ accent: e.target.value })} className="h-8 w-10 cursor-pointer rounded" />
              </div>
            </Field>
            <Field label="Theme">
              <div className="flex gap-2">
                <Button variant={settings.dark ? 'outline' : 'primary'} size="sm" onClick={() => update({ dark: false })}>Light</Button>
                <Button variant={settings.dark ? 'primary' : 'outline'} size="sm" onClick={() => update({ dark: true })}>Dark</Button>
              </div>
            </Field>
          </div>
        </Card>

        <Card title={<span className="flex items-center gap-2"><Database size={16} /> Data</span>} className="xl:col-span-2">
          <div className="flex flex-col gap-2 px-5 text-ink-2">
            <p>
              {store.serverBacked
                ? 'Every module saves to the company server, so the whole team sees the same data on any computer or phone.'
                : 'This device is not connected to the company server right now. The marked modules are working from the copy on this device; what you enter in them here is not shared with the team.'}
            </p>
            <p>
              Modules marked <i className="mx-0.5 inline-block h-1.5 w-1.5 rounded-full bg-accent align-middle" /> come with sample records to explore.{' '}
              <b className="font-medium text-ink">Restore sample data</b> brings those records back;{' '}
              <b className="font-medium text-ink">Start with blank data</b> empties those modules so you can enter your own.
              Neither touches the other modules.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 px-5 pt-4">
            <Button size="sm" variant="outline" icon={<RotateCcw size={14} />} onClick={() => ask('restore')}>Restore sample data</Button>
            <Button size="sm" variant="outline" icon={<Eraser size={14} />} onClick={() => ask('blank')}>Start with blank data</Button>
          </div>
          <div className="grid gap-x-8 gap-y-1 p-5 sm:grid-cols-2 2xl:grid-cols-3">
            {NAV.flatMap(g => g.items).filter(i => i.path !== '/settings').map(i => {
              const local = i.source === 'demo' && !store.serverBacked;
              return (
                <div key={i.path} className="flex items-center justify-between gap-2 border-b border-line py-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <i.icon size={15} className="shrink-0 text-ink-3" />
                    <span className="truncate">{i.label}</span>
                    {i.source === 'demo' && <i title="Comes with sample records" className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />}
                  </span>
                  <span className="shrink-0"><Badge tone={local ? 'amber' : 'green'}>{local ? 'On this device' : 'Saved on server'}</Badge></span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Modal open={asking !== null} onClose={() => { if (!busy) setAsking(null); }}>
        <h2 className="text-[16px] font-semibold">{dialog.title}</h2>
        <p className="mt-2 text-ink-2">{dialog.message(store.serverBacked ? 'for every user' : 'on this device')}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setAsking(null)} disabled={busy}>Cancel</Button>
          <Button variant="danger" onClick={runAction} loading={busy}>{dialog.confirm}</Button>
        </div>
      </Modal>
    </>
  );
};

export default Settings;
