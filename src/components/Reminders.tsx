import { Card } from './ui/primitives';
import { Input } from './ui/fields';
import { useCollection, type Row } from '../services/collection';
import { dh, c, remaining, today, useDocuments } from '../services/finance';

export function Reminders() {
  const settings = useCollection('notification_settings');
  const expenses = useCollection('expenses').items as unknown as { number: string; status: string; due?: string; ttc: number }[];
  const docs = useDocuments();
  const s: Row = settings.items[0] ?? { id: crypto.randomUUID(), enabled: '', days: '7', before: '1', overdue: '1', unpaid: '', expense: '1' };
  const set = (k: string, v: string) => void settings.save({ ...s, [k]: v });
  const limit = new Date(Date.now() + Number(s.days || 0) * 86400000).toLocaleDateString('en-CA');
  const alerts = !s.enabled ? [] : [
    ...docs.filter((d) => d.kind === 'commerciale' && remaining(d, docs) > 0).flatMap((d) => {
      const text = `${d.number} · ${d.client?.nom ?? ''} · reste ${dh(remaining(d, docs))} DH`;
      if (d.echeance && d.echeance < today()) return s.overdue ? [`En retard : ${text}`] : [];
      if (d.echeance && d.echeance <= limit && s.before) return [`Échéance le ${d.echeance} : ${text}`];
      return s.unpaid ? [`Impayée : ${text}`] : [];
    }),
    ...(s.expense ? expenses.filter((e) => e.status === 'À payer' && e.due && e.due <= limit).map((e) => `Dépense à payer (${e.due}) : ${e.number} · ${dh(c(e.ttc))} DH`) : []),
  ];
  const box = (k: string, label: string) => <label key={k} style={{ display: 'block' }}><input type="checkbox" checked={!!s[k]} onChange={(e) => set(k, e.target.checked ? '1' : '')}/> {label}</label>;
  return <Card><h2>Rappels{alerts.length ? ` (${alerts.length})` : ''}</h2>
    {alerts.map((a) => <p key={a}>{a}</p>)}{s.enabled && !alerts.length && <p>Aucun rappel.</p>}
    <details><summary>Configurer (affichage dans l’application uniquement)</summary>
      {box('enabled', 'Activer les rappels')}{box('before', 'Factures proches de l’échéance')}{box('overdue', 'Factures en retard')}{box('unpaid', 'Autres factures impayées')}{box('expense', 'Dépenses à payer')}
      <Input label="Jours avant l’échéance" type="number" value={s.days} set={(v) => set('days', v)}/>
    </details></Card>;
}
