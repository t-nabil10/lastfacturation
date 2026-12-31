export type Company = Record<'nom'|'adresse'|'telephone'|'email'|'ice'|'identifiantFiscal'|'registreCommerce'|'taxeProfessionnelle', string> & { exonere: boolean; logo?: string; cachet?: string };
export const loadCompany = (): Company => {
  const base = { nom: '', adresse: '', telephone: '', email: '', ice: '', identifiantFiscal: '', registreCommerce: '', taxeProfessionnelle: '', exonere: false };
  try { return { ...base, ...JSON.parse(localStorage.getItem('fp_v2_company') || '{}') }; } catch { return base; }
};
