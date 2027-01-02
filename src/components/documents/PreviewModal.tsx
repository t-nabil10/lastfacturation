import { Button } from '../ui/primitives';
import { FormModal } from '../ui/FormModal';
export function PreviewModal({ files, onBack, onConfirm }: { files: { name: string; url: string }[]; onBack: () => void; onConfirm: () => void }) {
  return <FormModal title="Prévisualisation : vérifiez avant de valider" onClose={onBack}>
    {files.map((f) => <div key={f.url}><p><a href={f.url} target="_blank" rel="noreferrer">Ouvrir {f.name}</a></p><iframe src={f.url} title={f.name} style={{ width: '100%', height: '55vh', border: 0 }} /></div>)}
    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}><Button variant="secondary" onClick={onBack}>Corriger</Button><Button onClick={onConfirm}>Valider</Button></div>
  </FormModal>;
}
