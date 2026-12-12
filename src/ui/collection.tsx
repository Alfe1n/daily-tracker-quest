import { useState } from 'react';
import { BookOpen, Check, Coins, Film, Gamepad2, Gift, LockKeyhole, Palette, Pencil, Plus, ShoppingBag, Sparkles, Star, Utensils } from 'lucide-react';
import { BADGES, badgeProgress, dateLabel, duration, equipTheme, formatNumber, redeem, THEMES, uid } from '../game/engine';
import { avatars, rewardIcons, type Reward, type ThemeId } from '../game/schema';
import { Avatar, Crest } from './art';
import { BadgeSeal, Confirm, Empty, Field, Form, Meter, Modal, Notes, num, Numeric, PageHead, Panel, Rewards, str, Text, useGame } from './common';
import { AttributesPanel, Hero } from './dashboard';

export function CharacterPage() {
  return <><PageHead eyebrow="CHARACTER SHEET" title="Character" description="See how your recorded activities develop your character." /><Hero />
    <div className="dashboard-grid margin-top"><AttributesPanel detailed /><Panel title="Visual Evolution" icon={<Palette size={19} />}>
      <p>New frames, emblems, and themes unlock at character levels 10, 20, 30, 40, and 50.</p>
      <div className="crest-strip">{THEMES.map(theme => <span className="theme-ink" data-theme={theme.id} key={theme.id} title={theme.rank}><Crest theme={theme.id} size={40} /></span>)}</div>
      <a href="#customization" className="button secondary">Open customization</a>
      <a href="#statistics" className="button text">View progression history</a>
    </Panel></div></>;
}

export function Achievements() {
  const { state, today, activity, player } = useGame();
  const values = badgeProgress(state, today, activity, player.level);
  const [category, setCategory] = useState('All');
  const count = Object.keys(state.achievements).length;
  return <><PageHead eyebrow="TROPHY HALL" title="Achievements" description={count + ' of ' + BADGES.length + ' badges earned'} />
    <div className="tabs">{['All', 'Journey', 'Mastery', 'Rank'].map(item => <button key={item} className={category === item ? 'active' : ''} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}</div>
    <div className="collection-grid achievements">{BADGES.filter(badge => category === 'All' || category === badge.category).map(badge => {
      const at = state.achievements[badge.id];
      const progress = at ? badge.goal : Math.min(badge.goal, values[badge.id]);
      const asDuration = badge.id === 'deep' || badge.id === 'artist';
      return <article className={'panel collection-card ' + (at ? 'unlocked' : 'locked')} key={badge.id}>
        <div className="collection-card-head"><BadgeSeal id={badge.id} size={54} /><span className="status">{at ? <Check size={14} /> : <LockKeyhole size={14} />}{at ? 'Earned' : 'Locked'}</span></div>
        <h2>{badge.name}</h2><p>{badge.description}</p><Meter label={badge.name + ' progress'} value={100 * progress / badge.goal} />
        <div className="collection-card-head"><small>{at ? dateLabel(at) : (asDuration ? duration(progress) + ' / ' + duration(badge.goal) : progress + ' / ' + badge.goal)}</small><Rewards exp={badge.exp} /></div>
      </article>;
    })}</div></>;
}

const ShopIcon = { film: Film, meal: Utensils, book: BookOpen, game: Gamepad2, gift: Gift, star: Star };
export function Shop() {
  const { state, player, today, change, notify } = useGame();
  const [editor, setEditor] = useState<Reward | null>(null);
  const [buy, setBuy] = useState<Reward | null>(null);
  const [archived, setArchived] = useState(false);
  const items = state.rewards.filter(reward => reward.archived === archived);
  const close = () => setEditor(null);
  return <><PageHead eyebrow="THE MERCHANT" title="Reward Shop" description="Trade virtual Gold for personal rewards. Real purchases stay within your budget."
    actions={<div className="date-pill"><Coins size={18} /><strong>{formatNumber(player.gold)} G</strong></div>} />
    {player.adjustment > 0 && <div className="inline-notice" role="status">Historical edits left a {formatNumber(player.adjustment)} G adjustment. Future Gold earnings clear it before redemption resumes.</div>}
    <div className="toolbar"><div className="tabs compact-tabs"><button className={!archived ? 'active' : ''} aria-pressed={!archived} onClick={() => setArchived(false)}>Available</button>
      <button className={archived ? 'active' : ''} aria-pressed={archived} onClick={() => setArchived(true)}>Archived</button></div>
      <button className="button primary" onClick={() => setEditor({ id: uid(), name: '', description: '', icon: 'gift', cost: 100, archived: false })}><Plus size={16} /> Add reward</button></div>
    <div className="collection-grid margin-bottom">{items.map(reward => {
      const Icon = ShopIcon[reward.icon];
      const affordable = !player.adjustment && player.gold >= reward.cost;
      return <article className="panel collection-card" key={reward.id}>
        <div className="collection-card-head"><span className="panel-icon"><Icon size={23} /></span><button className="icon-button" aria-label={'Edit ' + reward.name} onClick={() => setEditor(reward)}><Pencil size={16} /></button></div>
        <h2>{reward.name}</h2><p>{reward.description}</p><Rewards gold={reward.cost} />
        <div className="panel-actions"><button className="button text" onClick={() => change(draft => { const item = draft.rewards.find(item => item.id === reward.id)!; item.archived = !item.archived; })}>{archived ? 'Restore' : 'Archive'}</button>
          {!archived && <button className="button secondary" disabled={!affordable} onClick={() => setBuy(reward)}>{affordable ? 'Redeem' : player.adjustment ? 'Balance adjustment' : 'Need ' + formatNumber(reward.cost - player.gold) + ' G'}</button>}</div>
      </article>;
    })}</div>
    {!items.length && <Empty>{archived ? 'Archived rewards will appear here.' : 'Add a reward to stock the shop.'}</Empty>}
    <Panel title="Redemption History" icon={<ShoppingBag size={18} />}>
      {state.redemptions.length ? <div className="rows">{[...state.redemptions].reverse().map(item => <div className="simple-row" key={item.id}><div className="grow"><strong>{item.name}</strong><small>{dateLabel(item.at)}</small></div><Rewards gold={item.cost} /></div>)}</div>
        : <Empty>Your redeemed rewards will appear here.</Empty>}
    </Panel>
    {editor && <Modal title={editor.name ? 'Edit reward' : 'New reward'} onClose={close}>
      <Form onClose={close} onSubmit={data => {
        if (change(draft => {
          const item: Reward = { ...editor, name: str(data, 'name'), description: str(data, 'description'), cost: num(data, 'cost'), icon: str(data, 'icon') as Reward['icon'] };
          const index = draft.rewards.findIndex(reward => reward.id === item.id);
          if (index >= 0) draft.rewards[index] = item; else draft.rewards.push(item);
        })) close();
      }}>
        <Field label="Reward name"><Text name="name" value={editor.name} /></Field><Field label="Description"><Notes name="description" value={editor.description} /></Field>
        <div className="form-grid"><Field label="Gold cost"><Numeric name="cost" min={1} value={editor.cost} /></Field>
          <Field label="Icon"><select name="icon" defaultValue={editor.icon}>{rewardIcons.map(item => <option key={item}>{item}</option>)}</select></Field></div>
      </Form>
    </Modal>}
    {buy && <Confirm title={'Redeem ' + buy.name + '?'} action={'Spend ' + formatNumber(buy.cost) + ' G'} onClose={() => setBuy(null)} onConfirm={() => {
      const success = change(draft => {
        const reward = draft.rewards.find(item => item.id === buy.id);
        return reward?.cost === buy.cost && redeem(draft, buy.id, today);
      }, 'redeem');
      notify(success ? 'Reward redeemed: ' + buy.name : 'The price or balance changed. Review the reward before trying again.');
      setBuy(null);
    }}>This redemption will be saved to your reward history.</Confirm>}
  </>;
}

export const AvatarNames = { sentinel: 'Sentinel', scout: 'Scout', sage: 'Sage' };
export function AvatarPicker() {
  const { state, change } = useGame();
  return <div className="avatar-picker">{avatars.map(avatar => <button className="avatar-choice" key={avatar} onClick={() => change(draft => { draft.player.avatar = avatar; })} aria-pressed={state.player.avatar === avatar}>
    <Avatar avatar={avatar} theme={state.settings.theme} /><span>{AvatarNames[avatar]}</span>
  </button>)}</div>;
}

export function Customization({ preview, setPreview }: { preview: ThemeId | null; setPreview: (value: ThemeId | null) => void }) {
  const { state, change, notify } = useGame();
  return <><PageHead eyebrow="WARDROBE" title="Customization" description="Choose your avatar and equip unlocked themes."
    actions={preview && <button className="button secondary" onClick={() => setPreview(null)}>Exit {THEMES.find(item => item.id === preview)?.rank} preview</button>} />
    {preview && <div className="inline-notice"><Sparkles size={17} /> Theme preview is active. <a className="link" href="#dashboard">View the dashboard in this theme</a></div>}
    <Panel title="Character Avatar" icon={<Palette size={18} />} className="margin-bottom"><AvatarPicker /></Panel>
    <div className="collection-grid">
      {THEMES.map(theme => {
        const unlocked = state.unlockedThemes.includes(theme.id), equipped = state.settings.theme === theme.id;
        return <article className="panel collection-card theme-card" data-theme={theme.id} key={theme.id}>
          <div className="collection-card-head theme-card-art"><Crest size={64} theme={theme.id} /><span className="status">{equipped ? <Check size={15} /> : unlocked ? <Sparkles size={15} /> : <LockKeyhole size={15} />}{equipped ? 'Equipped' : unlocked ? 'Unlocked' : 'Level ' + theme.level}</span></div>
          <h2>{theme.rank}</h2><p>{theme.detail}</p><small>{theme.material}</small>
          <div className="panel-actions">
            <button className="button secondary" aria-pressed={preview === theme.id} onClick={() => setPreview(preview === theme.id ? null : theme.id)}>Preview</button>
            <button className="button primary" disabled={!unlocked || equipped} onClick={() => {
              if (change(draft => equipTheme(draft, theme.id))) { setPreview(null); notify(theme.rank + ' equipped.'); }
            }}>{equipped ? 'Equipped' : 'Equip'}</button>
          </div>
        </article>;
      })}
    </div>
  </>;
}
