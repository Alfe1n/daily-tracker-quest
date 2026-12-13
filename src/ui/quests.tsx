import { useState } from 'react';
import { CalendarClock, Check, Clock3, Flag, ListChecks, Pencil, Plus, Settings2, Swords, Target, Trash2 } from 'lucide-react';
import { ATTRIBUTE_NAMES, currentSeason, dateLabel, duration, ensureDay, projectMinutes, questGold, uid } from '../game/engine';
import { activityIds, attributes, type Project, type Quest, type ScheduleItem } from '../game/schema';
import { AttributeTag, Confirm, DateField, Empty, Field, Form, Meter, Modal, Notes, num, Numeric, PageHead, Panel, Reorder, Rewards, str, Text, useGame } from './common';
import { CalendarHistory, DailyQuests } from './dashboard';

export function QuestDefinitions() {
  const { state, change } = useGame();
  const [editor, setEditor] = useState<Quest | null>(null);
  const [kind, setKind] = useState<Quest['kind']>('boolean');
  function edit(quest?: Quest) {
    const next: Quest = quest ?? { id: uid(), kind: 'boolean', target: 0, name: '', description: '', targetText: '', attribute: 'DIS', exp: 20, activity: null, active: true };
    setKind(next.kind);
    setEditor(next);
  }
  const isDuration = kind === 'minimum' || kind === 'maximum';
  return <Panel title="Daily Quest Definitions" icon={<Settings2 size={18} />} detail="Edits apply when a date is first recorded." actions={<button className="button primary" onClick={() => edit()}><Plus size={16} /> Add quest</button>}>
    <div className="rows">{state.quests.map(quest => <div className="simple-row" key={quest.id}>
      <AttributeTag attribute={quest.attribute} /><div className="grow"><strong>{quest.name}</strong><small>{quest.kind === 'checklist' ? quest.steps?.length + ' steps' : quest.kind === 'boolean' ? 'Checklist' : (quest.kind === 'minimum' ? 'Minimum ' : 'Maximum ') + quest.target + ' min'}{quest.active ? '' : ' · Inactive'}</small></div>
      <Rewards exp={quest.exp} gold={questGold(quest.exp)} />
      <button className="button secondary compact" onClick={() => change(draft => { const item = draft.quests.find(q => q.id === quest.id)!; item.active = !item.active; })}>{quest.active ? 'Deactivate' : 'Activate'}</button>
      <button className="icon-button" aria-label={'Edit ' + quest.name} onClick={() => edit(quest)}><Pencil size={16} /></button>
    </div>)}</div>
    {editor && <Modal title={editor.name ? 'Edit daily quest' : 'New daily quest'} onClose={() => setEditor(null)}>
      <Form onClose={() => setEditor(null)} onSubmit={data => {
        const item: Quest = { ...editor, name: str(data, 'name'), description: str(data, 'description'), targetText: str(data, 'targetText'),
          kind, target: isDuration ? num(data, 'target') : 0, attribute: str(data, 'attribute') as Quest['attribute'],
          exp: num(data, 'exp'), activity: kind === 'checklist' ? null : (str(data, 'activity') || null) as Quest['activity'],
          steps: kind === 'checklist' ? str(data, 'steps').split(/\r?\n/).map(step => step.trim()).filter(Boolean) : undefined };
        const saved = change(draft => { const index = draft.quests.findIndex(quest => quest.id === item.id); if (index < 0) draft.quests.push(item); else draft.quests[index] = item; });
        if (saved) setEditor(null);
      }}>
        <Field label="Quest name"><Text name="name" value={editor.name} /></Field>
        <Field label="Target text"><Text name="targetText" value={editor.targetText} max={400} required={false} /></Field>
        <Field label="Description"><Notes name="description" value={editor.description} /></Field>
        <div className="form-grid"><Field label="Quest type"><select value={kind} onChange={event => setKind(event.target.value as Quest['kind'])}>
          <option value="boolean">Checklist</option><option value="checklist">Multi-step checklist</option><option value="minimum">Minimum duration</option><option value="maximum">Maximum duration</option>
        </select></Field>
        <Field label="Attribute"><select name="attribute" defaultValue={editor.attribute}>{attributes.map(id => <option key={id} value={id}>{ATTRIBUTE_NAMES[id]}</option>)}</select></Field>
        {isDuration && <Field label="Target minutes"><Numeric name="target" value={editor.target} min={kind === 'minimum' ? 1 : 0} max={1440} /></Field>}
        <Field label="EXP reward"><Numeric name="exp" value={editor.exp} /></Field>
        {kind !== 'checklist' && <Field label="Linked activity"><select name="activity" defaultValue={editor.activity ?? ''}><option value="">None</option>{activityIds.map(id => <option value={id} key={id}>{id}</option>)}</select></Field>}</div>
        {kind === 'checklist' && <Field label="Checklist steps (one per line)"><Notes name="steps" value={editor.steps?.join('\n')} /></Field>}
      </Form>
    </Modal>}
  </Panel>;
}

type Milestone = Project['milestones'][number];
type Editor = { kind: 'project'; project: Project } | { kind: 'milestone'; project: Project; milestone: Milestone } | { kind: 'work'; project: Project };
function Projects() {
  const { state, today, date, change, activity } = useGame();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [remove, setRemove] = useState<{ project: Project; milestone: Milestone } | null>(null);
  const close = () => setEditor(null);
  function create(type: Project['type']) {
    setEditor({ kind: 'project', project: { id: uid(), name: '', description: '', notes: '', deadline: null, completed: null, earnedExp: null, exp: 0, type, milestones: [], work: [] } });
  }
  function update(id: string, callback: (value: Project) => void) {
    return change(draft => { const project = draft.projects.find(project => project.id === id); if (project) callback(project); });
  }
  const projects = [...state.projects].sort((a, b) => Number(b.id === state.mainId) - Number(a.id === state.mainId));
  return <div className="stack">
    <div className="toolbar"><div><Flag size={18} /> <span>Project progress and one-time rewards</span></div>
      <button className="button secondary" onClick={() => create('main')}><Plus size={16} /> Main quest</button>
      <button className="button primary" onClick={() => create('side')}><Plus size={16} /> Side quest</button></div>
    {projects.map(project => {
      const done = project.milestones.filter(item => item.completed).length;
      const work = projectMinutes(state, project, today, activity.totals.portfolio);
      return <Panel key={project.id} title={project.name} icon={<Target size={18} />} detail={project.type === 'side' ? 'Side quest' : project.id === state.mainId ? 'Active main quest' : 'Main quest history'}
        actions={<button className="icon-button" aria-label={'Edit ' + project.name} onClick={() => setEditor({ kind: 'project', project })}><Pencil size={17} /></button>}>
        {project.description && <p>{project.description}</p>}
        <div className="project-meta"><span><CalendarClock size={16} /> {project.deadline ? 'Due ' + dateLabel(project.deadline) : 'No deadline'}</span>
          <span><Clock3 size={16} /> {duration(work)} work logged</span>
          {project.completed && <span><Check size={16} /> Completed {dateLabel(project.completed)}</span>}</div>
        <Meter value={project.milestones.length ? done / project.milestones.length * 100 : project.completed ? 100 : 0} label={project.name + ' progress'} />
        <div className="rows">
          {project.milestones.map(item => <div className="simple-row" key={item.id}>
            <button className={'quest-check' + (item.completed ? ' checked' : '')} aria-label={(item.completed ? 'Undo ' : 'Complete ') + item.name} aria-pressed={Boolean(item.completed)} onClick={() => update(project.id, next => {
              const milestone = next.milestones.find(step => step.id === item.id)!;
              if (milestone.completed) { milestone.completed = null; milestone.earnedExp = null; next.completed = null; next.earnedExp = null; }
              else { milestone.completed = date; milestone.earnedExp = milestone.exp; }
            })}>{item.completed ? <Check size={16} /> : <Plus size={15} />}</button>
            <div className="grow"><strong>{item.name}</strong>{item.completed && <small>{dateLabel(item.completed)}</small>}</div>
            <Rewards exp={item.earnedExp ?? item.exp} />
            <button className="icon-button" aria-label={'Edit ' + item.name} onClick={() => setEditor({ kind: 'milestone', project, milestone: item })}><Pencil size={16} /></button>
            {!item.completed && <button className="icon-button" aria-label={'Delete ' + item.name} onClick={() => setRemove({ project, milestone: item })}><Trash2 size={16} /></button>}
          </div>)}
        </div>
        {project.notes && <p className="pre-line muted">{project.notes}</p>}
        {project.work.length > 0 && <details className="disclosure"><summary>Work history</summary>{[...project.work].reverse().map(item => <div key={item.id} className="simple-row"><span>{dateLabel(item.date)}</span><strong>{duration(item.minutes)}</strong></div>)}</details>}
        <div className="panel-actions">
          <button className="button secondary" onClick={() => setEditor({ kind: 'milestone', project, milestone: { id: uid(), name: '', exp: 0, completed: null, earnedExp: null } })}><Plus size={15} /> {project.type === 'main' ? 'Milestone' : 'Subtask'}</button>
          <button className="button secondary" onClick={() => setEditor({ kind: 'work', project })}><Clock3 size={15} /> Log work</button>
          {project.type === 'main' && project.id !== state.mainId && <button className="button secondary" onClick={() => change(draft => { draft.mainId = project.id; })}>Set active</button>}
          <button className="button primary" disabled={!project.completed && done !== project.milestones.length} onClick={() => update(project.id, item => {
            item.completed = item.completed ? null : date; item.earnedExp = item.completed ? item.exp : null;
          })}>{project.completed ? 'Reopen quest' : 'Complete quest'}</button>
          {project.exp > 0 && <Rewards exp={project.earnedExp ?? project.exp} />}
        </div>
      </Panel>;
    })}
    {remove && <Confirm title="Delete milestone?" action="Delete" onClose={() => setRemove(null)} onConfirm={() => {
      update(remove.project.id, item => { item.milestones = item.milestones.filter(step => step.id !== remove.milestone.id || step.completed); }); setRemove(null);
    }}>{remove.milestone.name} will be removed from this quest.</Confirm>}
    {editor && <Modal title={editor.kind === 'project' ? (editor.project.name ? 'Edit project' : 'New ' + editor.project.type + ' quest') : editor.kind === 'work' ? 'Log project work' : 'Edit milestone'} onClose={close}>
      <Form onClose={close} onSubmit={data => {
        let saved: boolean;
        if (editor.kind === 'work') saved = change(draft => {
          const project = draft.projects.find(item => item.id === editor.project.id);
          if (!project) return false;
          if (project.id === 'legacy') ensureDay(draft, date);
          project.work.push({ id: uid(), date, minutes: num(data, 'minutes') });
        });
        else if (editor.kind === 'milestone') saved = update(editor.project.id, project => {
          const existing = project.milestones.find(item => item.id === editor.milestone.id);
          const value = { ...editor.milestone, name: str(data, 'name'), exp: num(data, 'exp') };
          if (existing) Object.assign(existing, { name: value.name, exp: value.exp });
          else { project.milestones.push(value); project.completed = null; project.earnedExp = null; }
        });
        else saved = change(draft => {
          const values = { name: str(data, 'name'), deadline: str(data, 'deadline') || null, description: str(data, 'description'), notes: str(data, 'notes'), exp: num(data, 'exp') };
          const existing = draft.projects.find(item => item.id === editor.project.id);
          if (existing) Object.assign(existing, values);
          else draft.projects.push({ ...editor.project, ...values });
          if (editor.project.id === 'legacy' && values.deadline) currentSeason(draft).deadline = values.deadline;
        });
        if (saved) close();
      }}>
        {editor.kind === 'work' ? <><p>Log work for {dateLabel(date)}.</p><Field label="Minutes worked"><Numeric name="minutes" min={1} max={1440} /></Field></>
          : editor.kind === 'milestone' ? <><Field label="Name"><Text name="name" value={editor.milestone.name} /></Field><Field label="EXP reward"><Numeric name="exp" value={editor.milestone.exp} /></Field></>
            : <><Field label="Name"><Text name="name" value={editor.project.name} /></Field>
              <Field label="Description"><Notes name="description" value={editor.project.description} /></Field>
              <Field label="Notes"><Notes name="notes" value={editor.project.notes} /></Field>
              <div className="form-grid"><Field label="Deadline"><input type="date" name="deadline" defaultValue={editor.project.deadline ?? ''} /></Field>
                <Field label="Completion EXP"><Numeric name="exp" value={editor.project.exp} /></Field></div></>}
      </Form>
    </Modal>}
  </div>;
}

export function QuestLog({ section, linkedQuest }: { section: string; linkedQuest?: string }) {
  const { today, date, setDate } = useGame();
  const tab = section === 'definitions' ? 'Quest definitions' : section === 'projects' ? 'Main & side quests' : 'Daily quests';
  return <>
    <PageHead eyebrow="ADVENTURER’S LOG" title="Quest Log" description="Manage daily objectives, milestones, and side quests." actions={<DateField date={date} today={today} onChange={setDate} />} />
    <div className="tabs" aria-label="Quest log sections">{[['Daily quests', '#quests'], ['Main & side quests', '#quests/projects'], ['Quest definitions', '#quests/definitions']].map(([item, href]) =>
      <a className={tab === item ? 'active' : ''} aria-current={tab === item ? 'page' : undefined} href={href} key={item}>{item}</a>)}</div>
    {tab === 'Daily quests' ? <div className="dashboard-grid"><DailyQuests linkedQuest={linkedQuest} /><CalendarHistory /></div> : tab === 'Main & side quests' ? <Projects /> : <QuestDefinitions />}
  </>;
}

export function Schedule({ embedded = false }: { embedded?: boolean }) {
  const { state, today, change, notify, openDate } = useGame();
  const [tab, setTab] = useState<'weekday' | 'weekend'>([0, 6].includes(new Date(today).getUTCDay()) ? 'weekend' : 'weekday');
  const [editor, setEditor] = useState<ScheduleItem | null>(null);
  const [remove, setRemove] = useState<ScheduleItem | null>(null);
  const items = state.schedule[tab];
  const close = () => setEditor(null);
  return <>
    {!embedded && <PageHead eyebrow="ROUTINE" title="Daily Schedule" description="Shape your routine around the quests that matter." />}
    <Panel title="Routine Schedule" icon={<ListChecks size={19} />} actions={<button className="button primary" onClick={() => setEditor({ id: uid(), start: '06:00', end: null, name: '', questId: null })}><Plus size={16} /> Add activity</button>}>
      <div className="tabs compact-tabs">{(['weekday', 'weekend'] as const).map(item => <button key={item} className={tab === item ? 'active' : ''} aria-pressed={tab === item} onClick={() => setTab(item)}>{item === 'weekday' ? 'Weekdays' : 'Weekends'}</button>)}</div>
      {!items.length && <Empty>Add your first routine activity.</Empty>}
      <div className="rows schedule-list">{items.map((item, index) => {
        const quest = state.quests.find(quest => quest.id === item.questId);
        return <div className="simple-row" key={item.id}><time className="schedule-time">{item.start}{item.end ? ' – ' + item.end : ''}</time>
          <div className="grow"><strong>{item.name}</strong>{quest && <button className="button text small-link" onClick={() => openDate(today, quest.id)}><Swords size={13} /> {quest.name}</button>}</div>
          <Reorder index={index} length={items.length} onMove={delta => change(draft => {
            const list = draft.schedule[tab]; const from = list.findIndex(activity => activity.id === item.id); const target = from + delta;
            if (from >= 0 && target >= 0 && target < list.length) [list[from], list[target]] = [list[target], list[from]];
          })} />
          <button className="icon-button" aria-label={'Edit ' + item.name} onClick={() => setEditor(item)}><Pencil size={16} /></button>
          <button className="icon-button" aria-label={'Delete ' + item.name} onClick={() => setRemove(item)}><Trash2 size={16} /></button></div>;
      })}</div>
    </Panel>
    {editor && <Modal title={editor.name ? 'Edit activity' : 'New activity'} onClose={close}>
      <Form onClose={close} onSubmit={data => {
        const start = str(data, 'start'), end = str(data, 'end') || null;
        if (end && end <= start) { notify('End time must be after the start time.'); return; }
        if (change(draft => {
          const item = { ...editor, name: str(data, 'name'), start, end, questId: str(data, 'questId') || null };
          const list = draft.schedule[tab], index = list.findIndex(activity => activity.id === editor.id);
          if (index >= 0) list[index] = item; else list.push(item);
        })) close();
      }}>
        <Field label="Activity name"><Text name="name" value={editor.name} /></Field>
        <div className="form-grid"><Field label="Start"><input type="time" name="start" defaultValue={editor.start} required /></Field><Field label="End"><input type="time" name="end" defaultValue={editor.end ?? ''} /></Field></div>
        <Field label="Linked quest"><select name="questId" defaultValue={editor.questId ?? ''}><option value="">None</option>{state.quests.map(quest => <option value={quest.id} key={quest.id}>{quest.name}</option>)}</select></Field>
      </Form></Modal>}
    {remove && <Confirm title="Delete schedule activity?" action="Delete activity" onClose={() => setRemove(null)} onConfirm={() => { change(draft => { draft.schedule[tab] = draft.schedule[tab].filter(item => item.id !== remove.id); }); setRemove(null); }}>{remove.name} will be removed from the {tab} schedule.</Confirm>}
  </>;
}
