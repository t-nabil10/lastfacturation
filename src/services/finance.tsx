import { useEffect, useState } from 'react';
import { Button, Card } from '../components/ui/primitives';
import { useAuth } from '../app/providers/AuthProvider';
import { useToast } from '../app/providers/ToastProvider';
import { getSupabaseClient } from './supabase/supabaseClient';
import { loadCompany } from '../components/documents/company';

export type Inv = { id: string; kind: string; number: string; date: string; echeance?: string; status?: string; sourceId?: string; remise?: number; totalHT: number; totalTTC: number;
  client?: { nom?: string }; tva: { amount: number }[]; lines: { designation: string; quantite: number; totalHT: number }[]; payments?: { date: string; amount: number; method: string; reference: string }[] };
export const c = (n: number) => Math.round(Number(n || 0) * 100);
export const dh = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');
export const add = (list: number[]) => list.reduce((a, b) => a + b, 0);
export const today = () => new Date().toLocaleDateString('en-CA');
export function remaining(d: Inv, all: Inv[]) {
  const credit = add(all.filter((a) => a.kind === 'avoir' && a.sourceId === d.id && a.status !== 'Annulé').map((a) => c(a.totalTTC)));
  return c(d.totalTTC) - credit - add((d.payments ?? []).map((p) => c(p.amount)));
}
export function useDocuments() {
  const real = useAuth().session?.mode === 'authorized';
  const { notify } = useToast();
  const [docs, setDocs] = useState<Inv[]>([]);
  useEffect(() => {
    if (!real) { try { setDocs(JSON.parse(localStorage.getItem('fp_v2_demo_documents') || '[]')); } catch { setDocs([]); } return; }
    void getSupabaseClient()!.from('documents').select('data').then(({ data, error }) => { if (error) notify(error.message, 'warning'); else setDocs(data.map((r) => r.data as Inv)); });
  }, [real]);
  return docs;
}
export function Table({ title, period, head, rows }: { title: string; period: string; head: string[]; rows: string[][] }) {
  const exportCsv = () => {
    const cell = (v: string) => `"${(/^[=+@]|^-(?!\d)/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
    const all = [[loadCompany().nom, 'ICE ' + loadCompany().ice], [title], ['Période', period], ['Généré le', today()], [], head, ...rows];
    const url = URL.createObjectURL(new Blob(['\ufeff' + all.map((r) => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `${title}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / 20)), current = Math.min(page, pages - 1);
  const header = () => [`${loadCompany().nom} · ICE ${loadCompany().ice}`, `Période : ${period}`, `Généré le ${today()}`];
  const exportXlsx = async () => {
    const X = await import('xlsx'), book = X.utils.book_new();
    X.utils.book_append_sheet(book, X.utils.aoa_to_sheet([...header().map((h) => [h]), [title], [], head, ...rows]), 'Rapport');
    X.writeFile(book, `${title}.xlsx`);
  };
  const exportPdf = async () => {
    const { jsPDF } = await import('jspdf');
    const mod = (await import('jspdf-autotable')) as unknown as { default: unknown };
    const autoTable = (typeof mod.default === 'function' ? mod.default : (mod.default as { default: unknown }).default) as (doc: unknown, options: unknown) => void;
    const clean = (v: string) => v.replace(/’/g, "'").replace(/→/g, '->').replace(/[\u202f]/g, ' ');
    const pdf = new jsPDF({ orientation: head.length > 5 ? 'landscape' : 'portrait' });
    [title, ...header()].forEach((t, i) => pdf.text(clean(t), 14, 14 + i * 7));
    autoTable(pdf, { startY: 44, head: [head.map(clean)], body: rows.map((r) => r.map(clean)) });
    const n = pdf.getNumberOfPages();
    for (let i = 1; i <= n; i++) { pdf.setPage(i); pdf.setFontSize(9); pdf.text(`Page ${i}/${n}`, 14, pdf.internal.pageSize.getHeight() - 8); }
    pdf.save(`${title}.pdf`);
  };
  return <Card><h2>{title}</h2><div style={{ overflowX: 'auto' }}><table style={{ width: '100%', borderCollapse: 'collapse' }}>
    <thead><tr>{head.map((h) => <th key={h} style={{ textAlign: 'left', padding: 6 }}>{h}</th>)}</tr></thead>
    <tbody>{rows.slice(current * 20, current * 20 + 20).map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} style={{ padding: 6, borderTop: '1px solid #8884' }}>{v}</td>)}</tr>)}</tbody></table></div>
    {!rows.length && <p>Aucune donnée.</p>}<Button variant="secondary" disabled={!rows.length} onClick={exportCsv}>Exporter CSV</Button> <Button variant="secondary" disabled={!rows.length} onClick={() => void exportXlsx()}>Excel</Button> <Button variant="secondary" disabled={!rows.length} onClick={() => void exportPdf()}>PDF</Button>
    {pages > 1 && <p><Button variant="secondary" disabled={!current} onClick={() => setPage(current - 1)}>Précédent</Button> {current + 1}/{pages} <Button variant="secondary" disabled={current === pages - 1} onClick={() => setPage(current + 1)}>Suivant</Button></p>}</Card>;
}
