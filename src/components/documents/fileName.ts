/** Nom du fichier PDF : Client_jj-mm-aaaa_numéro.pdf (le numéro évite les doublons). */
export const pdfName = (doc: { client?: unknown; date: string; number: string }) => {
  const client = String((doc.client as { nom?: string })?.nom ?? 'Client').replace(/[\\/:*?"<>|]+/g, ' ').trim().replace(/\s+/g, '-').slice(0, 60);
  return `${client || 'Client'}_${doc.date.split('-').reverse().join('-')}_${doc.number}.pdf`;
};
