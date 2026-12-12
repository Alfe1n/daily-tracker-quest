import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, Download, HardDrive, Palette, Shield, SlidersHorizontal, Upload, Volume2 } from 'lucide-react';
import { addDays, currentSeason, dateLabel, equipTheme, newSeason, THEMES } from '../game/engine';
import { initialState } from '../game/defaults';
import { parseBackup } from '../game/storage';
import type { State, ThemeId } from '../game/schema';
import { Confirm, Field, Form, Modal, Notes, PageHead, Panel, str, Text, useGame } from './common';
import { AvatarPicker } from './collection';

export function Settings() {
  const { state, today, change, notify, replace, setVolume } = useGame();
  const [modal, setModal] = useState<'profile' | 'season' | 'new' | 'reset' | null>(null);
  const [backup, setBackup] = useState<State | null>(null);
  const [importError, setImportError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const [volumeDraft, setVolumeDraft] = useState<number | null>(null);
  const pendingVolume = useRef<number | null>(null);
  const volumeTimer = useRef<number | undefined>(undefined);
  const volume = volumeDraft ?? state.settings.volume;
  const season = currentSeason(state);
  const close = () => setModal(null);
  const commitVolume = useCallback(() => {
    window.clearTimeout(volumeTimer.current);
    const next = pendingVolume.current;
    pendingVolume.current = null;
    if (next !== null) setVolume(next);
  }, [setVolume]);
  const flushVolume = useCallback(() => { commitVolume(); setVolumeDraft(null); }, [commitVolume]);
  useEffect(() => {
    const onVisibility = () => { if (document.hidden) flushVolume(); };
    window.addEventListener('pagehide', flushVolume);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushVolume);
      document.removeEventListener('visibilitychange', onVisibility);
      commitVolume();
    };
  }, [commitVolume, flushVolume]);
  function queueVolume(next: number) {
    pendingVolume.current = next;
    setVolumeDraft(next);
    window.clearTimeout(volumeTimer.current);
    volumeTimer.current = window.setTimeout(flushVolume, 250);
  }
  function exportBackup() {
    const link = document.createElement('a');
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ...state, settings: { ...state.settings, volume } }, null, 2)], { type: 'application/json' }));
    link.href = url;
    link.download = 'daily-tracker-quest-' + today + '.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importBackup(input: File) {
    try { setBackup(parseBackup(await input.text())); setImportError(''); }
    catch (error) { setImportError(error instanceof Error ? error.message : 'Backup could not be read.'); }
  }
  return <>
    <PageHead eyebrow="PREFERENCES" title="Settings" description="Manage your character, season, and local data." />
    <div className="dashboard-grid">
      <div className="stack">
        <Panel title="Player Profile" detail={state.player.name} icon={<Shield size={18} />} actions={<button className="button secondary" onClick={() => setModal('profile')}>Edit name</button>}>
          <AvatarPicker />
          <Field label="Equipped theme"><select value={state.settings.theme} onChange={event => change(draft => equipTheme(draft, event.target.value as ThemeId))}>
            {THEMES.filter(theme => state.unlockedThemes.includes(theme.id)).map(theme => <option key={theme.id} value={theme.id}>{theme.rank}</option>)}
          </select></Field>
        </Panel>
        <Panel title="Season Configuration" detail={season.name} icon={<CalendarDays size={18} />} actions={<button className="button secondary" onClick={() => setModal('season')}>Edit season</button>}>
          <div className="rows">{([
            ['Start', season.start], ['Final challenge day', season.end], ['Final evaluation', season.evaluation], ['Portfolio deadline', season.deadline],
          ] as const).map(([label, value]) => <div className="simple-row" key={label}><span>{label}</span><strong>{dateLabel(value)}</strong></div>)}</div>
          {season.goals && <p className="pre-line">{season.goals}</p>}
          <div className="panel-actions"><button className="button primary" onClick={() => setModal('new')}>Start another season</button><a className="link" href="#statistics">Season history <ArrowRight size={15} /></a></div>
        </Panel>
        <Panel title="Game Configuration" icon={<SlidersHorizontal size={18} />}>
          <div className="rows">{[['#quests/definitions', 'Quest definitions and targets'], ['#schedule', 'Daily schedule'], ['#shop', 'Reward shop'], ['#customization', 'Theme previews']].map(([href, label]) =>
            <a className="simple-row config-link" href={href} key={href}>{label}<ArrowRight size={16} /></a>)}</div>
        </Panel>
      </div>
      <div className="stack">
        <Panel title="Sound" icon={<Volume2 size={18} />}><div className="form">
          <label className="setting-toggle"><span>Play reward sounds</span><input type="checkbox" checked={state.settings.sound} onChange={event => change(draft => { draft.settings.sound = event.target.checked; })} /></label>
          <Field label={'Volume · ' + Math.round(100 * volume) + '%'}><input type="range" min={0} max={1} step={0.05} value={volume} onChange={event => queueVolume(event.currentTarget.valueAsNumber)} onBlur={flushVolume} /></Field>
        </div></Panel>
        <Panel title="Performance & Motion" icon={<Palette size={18} />}><div className="form">
          <Field label="Performance mode"><select value={state.settings.performance} onChange={event => change(draft => { draft.settings.performance = event.target.value as State['settings']['performance']; })}>
            <option value="eco">Eco</option><option value="balanced">Balanced</option><option value="immersive">Immersive</option></select></Field>
          {state.settings.performance === 'immersive' && <label className="setting-toggle"><span>Atmospheric particles</span><input type="checkbox" checked={state.settings.atmosphere} onChange={event => change(draft => { draft.settings.atmosphere = event.target.checked; })} /></label>}
          <Field label="Animation intensity"><select value={state.settings.animation} onChange={event => change(draft => { draft.settings.animation = event.target.value as State['settings']['animation']; })}>
            <option value="full">Full</option><option value="subtle">Subtle</option><option value="off">Off</option></select></Field>
          <label className="setting-toggle"><span>Reduce motion</span><input type="checkbox" checked={state.settings.reducedMotion} onChange={event => change(draft => { draft.settings.reducedMotion = event.target.checked; })} /></label>
        </div></Panel>
        <Panel title="Save Data" detail="Records and journal entries are stored in this browser." icon={<HardDrive size={18} />}>
          <input type="file" accept=".json,application/json" ref={file} hidden onChange={event => {
            const input = event.target.files?.[0];
            event.target.value = '';
            if (input) void importBackup(input);
          }} />
          {importError && <p className="inline-notice" role="alert">{importError}</p>}
          <div className="panel-actions"><button className="button secondary" onClick={exportBackup}><Download size={16} /> Export JSON</button>
            <button className="button secondary" onClick={() => file.current?.click()}><Upload size={16} /> Import JSON</button></div>
          <button className="button danger text" onClick={() => setModal('reset')}>Reset all local data</button>
        </Panel>
      </div>
    </div>
    {modal === 'profile' && <Modal title="Edit player name" onClose={close}><Form onClose={close} onSubmit={data => {
      if (change(draft => { draft.player.name = str(data, 'name'); })) close();
    }}><Field label="Player name"><Text name="name" value={state.player.name} /></Field></Form></Modal>}
    {modal === 'season' && <Modal title="Edit season" onClose={close}><Form onClose={close} onSubmit={data => {
      const start = str(data, 'start') || season.start, end = str(data, 'end') || season.end, evaluation = str(data, 'evaluation') || season.evaluation;
      if (start > end || end > evaluation) { notify('Choose a start, end, and evaluation in chronological order.'); return; }
      if (change(draft => {
        const item = currentSeason(draft);
        const legacy = draft.projects.find(project => project.id === 'legacy');
        const deadline = str(data, 'deadline');
        if (legacy?.deadline === item.deadline) legacy.deadline = deadline;
        Object.assign(item, { name: str(data, 'name'), start, end, evaluation, deadline, goals: str(data, 'goals') });
      })) close();
    }}>
      <Field label="Season name"><Text name="name" value={season.name} /></Field>
      <div className="form-grid">
        <Field label="Start date"><input name="start" type="date" required defaultValue={season.start} disabled={Boolean(season.review)} /></Field>
        <Field label="End date"><input name="end" type="date" required defaultValue={season.end} disabled={Boolean(season.review)} /></Field>
        <Field label="Final evaluation"><input name="evaluation" type="date" required defaultValue={season.evaluation} disabled={Boolean(season.review)} /></Field>
        <Field label="Portfolio deadline"><input name="deadline" type="date" required defaultValue={season.deadline} /></Field>
      </div><Field label="Season goals"><Notes name="goals" value={season.goals} /></Field>
    </Form></Modal>}
    {modal === 'new' && <Modal title="Start another season" onClose={close}><Form submit="Start season" onClose={close} onSubmit={data => {
      if (change(draft => newSeason(draft, str(data, 'date')))) { close(); notify('A new season has begun.'); }
    }}><p>Your current season moves to season history. Your character progress, Gold, records, and unlocks carry forward.</p>
      <Field label="New season start"><input name="date" type="date" defaultValue={season.end >= today ? addDays(season.end, 1) : today} required max="9998-01-01" /></Field>
    </Form></Modal>}
    {modal === 'reset' && <Confirm title="Reset all local data?" action="Reset everything" onClose={close} onConfirm={() => { flushVolume(); replace(initialState()); close(); }}>
      This removes the player, journal, and all activity from this browser. Export a backup if you want to keep a copy.
    </Confirm>}
    {backup && <Confirm title="Replace local data?" action="Restore backup" onClose={() => setBackup(null)} onConfirm={() => { flushVolume(); if (replace(backup)) notify('Backup restored.'); setBackup(null); }}>
      Restore the validated save for {backup.player.name}? This replaces the current records in this browser.
    </Confirm>}
  </>;
}
