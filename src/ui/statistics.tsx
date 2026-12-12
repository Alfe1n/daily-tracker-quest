import { useState } from 'react';
import { Activity, CalendarDays, ChevronLeft, ChevronRight, Coins, Flag, TrendingUp, Trophy, Zap } from 'lucide-react';
import { activityStats, addDays, ATTRIBUTE_NAMES, attributes, consistency, dateLabel, dayInfo, duration, formatNumber, progression, reviewSeason } from '../game/engine';
import { activityIds, type Attribute } from '../game/schema';
import { Empty, Field, Form, Meter, Modal, Notes, PageHead, Panel, str, useGame } from './common';
import { Heatmap, MainQuestPanel } from './dashboard';

const activityTitles = {
  portfolio: 'Portfolio work', exercise: 'Exercise', reading: 'Reading', drawing: 'Drawing', gaming: 'Gaming',
};

function Calendar() {
  const { state, today, openDate, date } = useGame();
  const [month, setMonth] = useState(today.slice(0, 7));
  const first = month + '-01';
  const startDay = (new Date(first).getUTCDay() + 6) % 7;
  const nextMonth = addDays(first, 32).slice(0, 7);
  const previousMonth = addDays(first, -1).slice(0, 7);
  const last = +addDays(nextMonth + '-01', -1).slice(-2);
  return <Panel title="Calendar History" detail={dateLabel(first, { month: 'long', year: 'numeric' })} icon={<CalendarDays size={18} />} actions={
    <div className="row-actions"><button className="icon-button" aria-label="Previous month" onClick={() => setMonth(previousMonth)}><ChevronLeft size={17} /></button>
      <button className="icon-button" aria-label="Next month" disabled={month >= today.slice(0, 7)} onClick={() => setMonth(nextMonth)}><ChevronRight size={17} /></button></div>}>
    <div className="calendar">
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(item => <strong key={item}>{item}</strong>)}
      {Array.from({ length: startDay }, (_, index) => <span key={'blank-' + index} />)}
      {Array.from({ length: last }, (_, index) => {
        const key = addDays(first, index);
        const info = dayInfo(state, key);
        const label = info.rest ? 'Rest' : info.recorded ? info.percent + '%' : key > today ? 'Future' : '—';
        return <button className={'calendar-day' + (date === key ? ' selected' : '') + (info.percent ? ' calendar-active' : '')} key={key} disabled={key > today}
          aria-label={dateLabel(key) + ', ' + (label === '—' ? 'unrecorded' : label)} onClick={() => openDate(key)}><strong>{index + 1}</strong><small>{label}</small></button>;
      })}
    </div>
  </Panel>;
}

function Trends() {
  const { player, today } = useGame();
  const [metric, setMetric] = useState<'total' | Attribute>('total');
  const filter = player.entries.filter(entry => entry.exp > 0 && (metric === 'total' || entry.attribute === metric));
  const start = addDays(today, -29);
  const dates = Array.from({ length: 30 }, (_, i) => addDays(start, i));
  const increments = new Map<string, number>();
  let total = 0;
  for (const entry of filter) {
    if (entry.date < start) total += entry.exp;
    else increments.set(entry.date, (increments.get(entry.date) ?? 0) + entry.exp);
  }
  const series = dates.map(date => { total += increments.get(date) ?? 0; return total; });
  const y = (value: number) => 140 - 126 * value / Math.max(series[29], 1);
  const points = series.map((value, i) => (12 + 576 * i / 29) + ',' + y(value)).join(' ');
  return <Panel title="EXP Progression" detail="Last 30 days · cumulative EXP" icon={<TrendingUp size={19} />} actions={<select aria-label="Progression attribute" value={metric} onChange={event => setMetric(event.target.value as typeof metric)}>
    <option value="total">Character EXP</option>{attributes.map(item => <option key={item} value={item}>{ATTRIBUTE_NAMES[item]}</option>)}</select>}>
    {!filter.length ? <Empty>EXP earned from your quests will appear here.</Empty> : <>
      <svg className="line-chart" viewBox="0 0 600 153" role="img" aria-label={formatNumber(series[0]) + ' EXP on ' + dateLabel(start) + ' to ' + formatNumber(series[29]) + ' EXP on ' + dateLabel(today)}>
        {[14, 56, 98, 140].map(line => <path key={line} d={'M12 ' + line + 'h576'} className="chart-gridline" />)}
        <polygon points={'12,140 ' + points + ' 588,140'} className="chart-fill" /><polyline points={points} className="chart-line" />
        {series.map((value, i) => <circle key={dates[i]} cx={12 + 576 * i / 29} cy={y(value)} r="4" className="chart-dot"><title>{dateLabel(dates[i]) + ' · ' + formatNumber(value) + ' EXP'}</title></circle>)}
      </svg><div className="chart-label"><span>{dateLabel(start, { month: 'short', day: 'numeric' })}</span><strong>{formatNumber(series[29])} EXP</strong><span>{dateLabel(today, { month: 'short', day: 'numeric' })}</span></div>
    </>}
  </Panel>;
}

function SeasonSummary() {
  const { state, today, change } = useGame();
  const [selected, setSelected] = useState(state.seasonId);
  const [review, setReview] = useState(false);
  const item = state.seasons.find(season => season.id === selected) ?? state.seasons.find(season => season.id === state.seasonId)!;
  const stats = item.review ?? consistency(state, item.start, item.end, today);
  return <Panel title="Season Summary" icon={<Flag size={18} />} actions={<select aria-label="Season to review" value={item.id} onChange={event => setSelected(event.target.value)}>
    {state.seasons.map(season => <option key={season.id} value={season.id}>{season.name}</option>)}</select>}>
    <p>{dateLabel(item.start)} – {dateLabel(item.end)}</p>
    <div className="summary-grid"><div><strong>{stats.active}</strong><span>Active days</span></div><div><strong>{stats.rate}%</strong><span>Consistency</span></div><div><strong>{stats.days}</strong><span>Eligible days</span></div></div>
    <Meter value={stats.rate} label="Season consistency" />
    {item.goals && <p className="pre-line">{item.goals}</p>}
    {item.review ? <div className="season-review"><strong>Reviewed {dateLabel(item.review.at)}</strong><p>{formatNumber(item.review.exp)} EXP · {duration(item.review.portfolio)} portfolio work</p><p className="pre-line">{item.review.notes}</p></div>
      : <div className="panel-actions"><button className="button primary" disabled={today < item.evaluation} onClick={() => setReview(true)}>Final review</button><small>Evaluation {dateLabel(item.evaluation)}</small></div>}
    {review && <Modal title="Final season review" onClose={() => setReview(false)}><Form submit="Finish review" onClose={() => setReview(false)} onSubmit={data => {
      if (change(draft => reviewSeason(draft, str(data, 'notes'), today, item.id))) setReview(false);
    }}><Field label="Review notes"><Notes name="notes" rows={6} /></Field></Form></Modal>}
  </Panel>;
}

export function Statistics() {
  const { state, today, player } = useGame();
  const activity = activityStats(state, today);
  const week = consistency(state, addDays(today, -6), today, today);
  const month = consistency(state, today.slice(0, 7) + '-01', today, today);
  const byDay = new Map<string, number>();
  for (const item of player.entries) if (item.exp) byDay.set(item.date, (byDay.get(item.date) ?? 0) + item.exp);
  let exp = 0, level = 1;
  const levels: { date: string; level: number; exp: number }[] = [];
  for (const [date, gain] of byDay) {
    exp += gain;
    const next = progression(exp).level;
    if (next > level) levels.unshift({ date, level: next, exp });
    level = next;
  }
  return <><PageHead eyebrow="JOURNEY RECORD" title="Statistics" description="Explore the activity and progress you’ve recorded." />
    <div className="dashboard-grid">
      <div className="stack"><Trends /><Heatmap history /><Calendar />
        <Panel title="Level History" icon={<Zap size={18} />}>
          {levels.length ? <div className="rows">{levels.map(item => <div key={item.date} className="simple-row"><div className="grow"><strong>Level {item.level}</strong><small>{dateLabel(item.date)}</small></div><strong>{formatNumber(item.exp)} EXP</strong></div>)}</div>
            : <Empty>Your level history begins when you reach Level 2.</Empty>}
        </Panel></div>
      <div className="stack">
        <Panel title="Consistency" icon={<Activity size={18} />}>
          <div className="summary-grid"><div><strong>{week.rate}%</strong><span>Last 7 active</span></div><div><strong>{month.rate}%</strong><span>This month</span></div><div><strong>{activity.completed}</strong><span>Quests done</span></div></div>
          <div className="rows">
            <div className="simple-row"><span>Average daily completion · 7 days</span><strong>{week.completion}%</strong></div>
            <div className="simple-row"><span>Current streak</span><strong>{activity.current} days</strong></div>
            <div className="simple-row"><span>Longest streak</span><strong>{activity.longest} days</strong></div>
          </div>
        </Panel>
        <Panel title="Activity Time" icon={<CalendarDays size={18} />}><div className="rows">{activityIds.map(id => <div key={id} className="simple-row"><span>{activityTitles[id]}</span><strong>{duration(activity.totals[id])}</strong></div>)}</div></Panel>
        <Panel title="Gold Ledger" icon={<Coins size={18} />}><div className="summary-grid">
          <div><strong>{formatNumber(player.earned)}</strong><span>Earned</span></div><div><strong>{formatNumber(player.spent)}</strong><span>Spent</span></div><div><strong>{formatNumber(player.gold)}</strong><span>Available</span></div></div>
          {player.adjustment > 0 && <p>Historical adjustment · {formatNumber(player.adjustment)} G</p>}</Panel>
        <Panel title="Achievement Record" icon={<Trophy size={18} />}><p>{Object.keys(state.achievements).length} / 13 achievements earned.</p><a className="link" href="#achievements">Browse achievements</a></Panel>
        <MainQuestPanel /><SeasonSummary />
      </div>
    </div>
  </>;
}
