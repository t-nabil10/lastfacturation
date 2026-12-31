import { getSupabaseClient } from '../../services/supabase/supabaseClient';
import { ICE_ERROR, isValidIce } from '../../services/ice';
import { useState } from 'react';
import { Button, Card } from '../ui/primitives';
import { useToast } from '../../app/providers/ToastProvider';
import { loadCompany } from './company';

// Le générateur PDF n'accepte que le JPEG : conversion sur fond blanc.
const toJpeg = async (file: File) => {
  const img = await createImageBitmap(file), k = Math.min(1, 600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
  const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.92).split(',')[1];
};
const FIELDS = [['nom','Nom / raison sociale'],['adresse','Adresse'],['telephone','Téléphone'],['email','Email'],['ice','ICE'],['identifiantFiscal','IF'],['registreCommerce','RC'],['taxeProfessionnelle','TP']] as const;

export function CompanyCard() {
  const [c, setC] = useState(loadCompany);
  const { notify } = useToast();
  const save = () => { if (!isValidIce(c.ice)) return notify(ICE_ERROR, 'warning'); try { localStorage.setItem('fp_v2_company', JSON.stringify(c)); const db = getSupabaseClient(); if (db) void db.auth.getSession().then(async ({ data }) => { if (data.session) { const { error } = await db.from('company_settings').upsert({ id: 1, data: c }); if (error) notify(error.message, 'warning'); } }); notify('Informations enregistrées.'); } catch { notify('Espace insuffisant : choisissez des images plus petites.', 'warning'); } };
  return <Card><h2>Documents : société, logo et cachet</h2>
    <div className="fp-form-grid">
      {FIELDS.map(([k, label]) => <label className="fp-field" key={k}><span className="fp-label">{label}</span><input className="fp-input" value={c[k]} onChange={(e) => setC({ ...c, [k]: e.target.value })}/></label>)}
      {(['logo','cachet'] as const).map((k) => <div className="fp-field" key={k}><span className="fp-label">{k === 'logo' ? 'Logo' : 'Cachet'}</span>
        <input type="file" accept="image/*" aria-label={k} onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const data = await toJpeg(f); setC((p) => ({ ...p, [k]: data })); } }}/>
        {c[k] && <><img src={`data:image/jpeg;base64,${c[k]}`} alt={k} style={{ maxWidth: 120, maxHeight: 80, objectFit: 'contain' }}/><Button variant="secondary" onClick={() => setC({ ...c, [k]: undefined })}>Retirer</Button></>}
      </div>)}
      <label className="fp-field is-full"><span><input type="checkbox" checked={c.exonere} onChange={(e) => setC({ ...c, exonere: e.target.checked })}/> Exonéré de TVA (auto-entrepreneur)</span></label>
    </div>
    <Button onClick={save}>Enregistrer</Button>
  </Card>;
}
