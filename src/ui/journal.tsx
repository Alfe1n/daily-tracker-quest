import { useState } from 'react';
import { BookOpen, Check, Clock3, Feather, PenLine, Pencil, Plus, Trash2 } from 'lucide-react';
import { activityStats, dateLabel, duration, ensureDay, saveQuestResult, uid } from '../game/engine';
import { emptyJournal } from '../game/defaults';
import { drawingCategories, moods, type Book, type Journal, type State } from '../game/schema';
import { Confirm, DateField, Empty, Field, Form, Meter, Modal, Notes, num, Numeric, PageHead, Panel, str, Text, useGame } from './common';
import { MoodIcons } from './dashboard';

type ReadingLog = State['reading'][number];
type DrawingLog = State['drawing'][number];
type Editor = { type: 'book'; value: Book } | { type: 'reading'; value: ReadingLog } | { type: 'drawing'; value: DrawingLog };
const fields = [
  ['accomplishments', 'Accomplishments'], ['challenges', 'Challenges'], ['reflection', 'Reflection'],
  ['priorities', 'Tomorrow’s priorities'], ['notes', 'Notes'],
] as const;

function DailyJournal() {
  const { state, date, today, change, setDate } = useGame();
  const entry = state.journal[date] ?? emptyJournal();
  const history = Object.keys(state.journal).filter(key => key <= today).sort().reverse();
  function update<K extends keyof Journal>(key: K, value: Journal[K]) {
    change(draft => { const item = draft.journal[date] ??= emptyJournal(); item[key] = value; });
  }
  const canReflect = state.days[date]?.quests.some(quest => quest.id === 'reflection') ?? state.quests.some(quest => quest.id === 'reflection' && quest.active);
  return <div className="dashboard-grid">
    <Panel title="Daily Journal" detail={dateLabel(date)} icon={<Feather size={19} />}>
      <div className="form journal-form">
        <div className="field"><span>Mood</span><div className="mood-picker" aria-label="Mood">{moods.map((mood, index) => {
          const Icon = MoodIcons[index];
          return <button key={mood} className="icon-button" title={mood} aria-label={mood} aria-pressed={entry.mood === mood} onClick={() => update('mood', mood === entry.mood ? null : mood)}><Icon size={22} /></button>;
        })}</div></div>
        {fields.map(([key, name]) => <Field key={key} label={name}><textarea value={entry[key]} rows={key === 'notes' ? 4 : 2} maxLength={20_000} onChange={event => update(key, event.target.value)} /></Field>)}
        {canReflect && fields.some(([key]) => entry[key].trim()) && <button className="button secondary" disabled={Boolean(state.days[date]?.results.reflection?.done)} onClick={() =>
          change(draft => saveQuestResult(draft, date, 'reflection', { done: true, at: date }, today))}><Check size={16} /> {state.days[date]?.results.reflection?.done ? 'Reflection complete' : 'Complete Reflection quest'}</button>}
      </div>
    </Panel>
    <Panel title="Past Entries" icon={<BookOpen size={18} />}>
      {history.length ? <div className="rows">{history.map(day => <button key={day} className="history-link" aria-pressed={date === day} onClick={() => setDate(day)}><span>{dateLabel(day)}</span><span>{state.journal[day].mood ?? ''}</span></button>)}</div> : <Empty>Saved moods and entries will appear here.</Empty>}
    </Panel>
  </div>;
}

export function JournalPage() {
  const { state, date, today, setDate, change, notify } = useGame();
  const [tab, setTab] = useState<'Journal' | 'Reading' | 'Drawing'>('Journal');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [remove, setRemove] = useState<{ type: 'reading' | 'drawing'; id: string } | null>(null);
  const totals = activityStats(state, today).totals;
  const close = () => setEditor(null);
  const pastReading = [...state.reading].sort((a, b) => b.date.localeCompare(a.date));
  const pastDrawing = [...state.drawing].sort((a, b) => b.date.localeCompare(a.date));
  return <>
    <PageHead eyebrow="THE CAMPFIRE" title="Journal" description="Record your day, reading, and drawing practice." actions={<DateField date={date} today={today} onChange={setDate} />} />
    <div className="tabs">{(['Journal', 'Reading', 'Drawing'] as const).map(item => <button className={tab === item ? 'active' : ''} key={item} aria-pressed={tab === item} onClick={() => setTab(item)}>{item}</button>)}</div>
    {tab === 'Journal' && <DailyJournal />}
    {tab === 'Reading' && <div className="stack">
      <Panel title="Reading Shelf" detail={duration(totals.reading) + ' reading · ' + state.books.filter(book => book.completed).length + ' completed'} icon={<BookOpen size={19} />}
        actions={<button className="button primary" onClick={() => setEditor({ type: 'book', value: { id: uid(), title: '', author: '', pages: 1, page: 0, completed: null } })}><Plus size={16} /> Add book</button>}>
        {!state.books.length && <Empty>Add a novel to start your reading collection.</Empty>}
        <div className="collection-grid">{[...state.books].sort((a, b) => Number(Boolean(a.completed)) - Number(Boolean(b.completed))).map(book => <div className="collection-card" key={book.id}>
          <div className="collection-card-head"><div><h3>{book.title}</h3><p>{book.author}</p></div><button className="icon-button" aria-label={'Edit ' + book.title} onClick={() => setEditor({ type: 'book', value: book })}><Pencil size={16} /></button></div>
          <Meter label={book.title + ' progress'} value={book.page / book.pages * 100} /><p>{book.page} / {book.pages} pages {book.completed ? ' · Completed ' + dateLabel(book.completed) : ''}</p>
          <button className="button secondary" onClick={() => setEditor({ type: 'reading', value: { id: uid(), bookId: book.id, date, minutes: 30, notes: '', chapter: '' } })}><Plus size={15} /> Log reading</button>
        </div>)}</div>
      </Panel>
      <Panel title="Reading History" icon={<Clock3 size={18} />}>
        {!pastReading.length && <Empty>Reading sessions count toward Knowledge Seeker on the logged date.</Empty>}
        <div className="rows">{pastReading.map(item => <div className="simple-row session-row" key={item.id}>
          <div className="grow"><strong>{state.books.find(book => book.id === item.bookId)?.title}</strong><small>{dateLabel(item.date)} · {duration(item.minutes)}</small>
            {item.chapter && <p className="pre-line">{item.chapter}</p>}{item.notes && <p className="pre-line muted">{item.notes}</p>}</div>
          <button className="icon-button" aria-label="Edit reading session" onClick={() => setEditor({ type: 'reading', value: item })}><Pencil size={16} /></button>
          <button className="icon-button" aria-label="Delete reading session" onClick={() => setRemove({ type: 'reading', id: item.id })}><Trash2 size={16} /></button>
        </div>)}</div>
      </Panel>
    </div>}
    {tab === 'Drawing' && <Panel title="Drawing Practice" detail={duration(totals.drawing) + ' total practice'} icon={<PenLine size={19} />}
      actions={<button className="button primary" onClick={() => setEditor({ type: 'drawing', value: { id: uid(), date, minutes: 30, subject: '', category: 'Sketching', notes: '' } })}><Plus size={16} /> Log practice</button>}>
      {!pastDrawing.length && <Empty>Drawing sessions count toward Creative Mastery on the logged date.</Empty>}
      <div className="rows">{pastDrawing.map(item => <div className="simple-row session-row" key={item.id}><div className="grow"><strong>{item.subject}</strong>
        <small>{dateLabel(item.date)} · {item.category} · {duration(item.minutes)}</small>{item.notes && <p className="pre-line muted">{item.notes}</p>}</div>
        <button className="icon-button" aria-label="Edit drawing session" onClick={() => setEditor({ type: 'drawing', value: item })}><Pencil size={16} /></button>
        <button className="icon-button" aria-label="Delete drawing session" onClick={() => setRemove({ type: 'drawing', id: item.id })}><Trash2 size={16} /></button>
      </div>)}</div>
    </Panel>}
    {editor && <Modal title={editor.type === 'book' ? 'Book details' : editor.type === 'reading' ? 'Reading session' : 'Drawing session'} onClose={close}>
      <Form onClose={close} onSubmit={data => {
        if (editor.type === 'book') {
          const page = num(data, 'page'), pages = num(data, 'pages');
          if (page > pages) { notify('Current page must be within the book’s page count.'); return; }
          if (change(draft => {
            const item = { ...editor.value, title: str(data, 'title'), author: str(data, 'author'), page, pages, completed: page === pages ? editor.value.completed ?? date : null };
            const index = draft.books.findIndex(book => book.id === item.id);
            if (index < 0) draft.books.push(item); else draft.books[index] = item;
          })) close();
          return;
        }
        const sessionDate = str(data, 'date');
        const minutes = num(data, 'minutes'), notes = str(data, 'notes');
        if (change(draft => {
          ensureDay(draft, sessionDate);
          if (editor.type === 'reading') {
            const item = { ...editor.value, date: sessionDate, minutes, notes, chapter: str(data, 'chapter') };
            const index = draft.reading.findIndex(item => item.id === editor.value.id);
            if (index < 0) draft.reading.push(item); else draft.reading[index] = item;
          } else {
            const item = { ...editor.value, date: sessionDate, minutes, notes, subject: str(data, 'subject'), category: str(data, 'category') as DrawingLog['category'] };
            const index = draft.drawing.findIndex(item => item.id === editor.value.id);
            if (index < 0) draft.drawing.push(item); else draft.drawing[index] = item;
          }
        })) close();
      }}>
        {editor.type === 'book' ? <>
          <Field label="Title"><Text name="title" value={editor.value.title} /></Field>
          <Field label="Author"><Text name="author" value={editor.value.author} required={false} /></Field>
          <div className="form-grid"><Field label="Total pages"><Numeric name="pages" min={1} value={editor.value.pages} /></Field><Field label="Current page"><Numeric name="page" value={editor.value.page} /></Field></div>
        </> : <>
          <div className="form-grid"><Field label="Session date"><input name="date" type="date" defaultValue={editor.value.date} max={today} required /></Field>
            <Field label="Duration (minutes)"><Numeric name="minutes" min={1} max={1440} value={editor.value.minutes} /></Field></div>
          {editor.type === 'reading' ? <Field label="Chapter summary"><Notes name="chapter" value={editor.value.chapter} /></Field> : <>
            <Field label="Subject"><Text name="subject" value={editor.value.subject} /></Field>
            <Field label="Category"><select name="category" defaultValue={editor.value.category}>{drawingCategories.map(item => <option key={item}>{item}</option>)}</select></Field></>}
          <Field label="Notes"><Notes name="notes" value={editor.value.notes} /></Field>
        </>}
      </Form>
    </Modal>}
    {remove && <Confirm title="Delete this session?" action="Delete session" onClose={() => setRemove(null)} onConfirm={() => {
      change(draft => { if (remove.type === 'reading') draft.reading = draft.reading.filter(item => item.id !== remove.id); else draft.drawing = draft.drawing.filter(item => item.id !== remove.id); });
      setRemove(null);
    }}>The linked daily duration and quest reward will be recalculated.</Confirm>}
  </>;
}
