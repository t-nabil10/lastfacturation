/** Reporte le titre de chaque colonne sur ses cellules (affichage en cartes sur téléphone). */
const label = () => document.querySelectorAll<HTMLTableElement>('.fp-data-table').forEach((table) => {
  const heads = [...table.querySelectorAll('thead th')].map((th) => th.textContent ?? '');
  table.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => {
    if (heads[i] && !td.hasAttribute('colspan')) td.setAttribute('data-label', heads[i]);
  }));
});
new MutationObserver(label).observe(document.body, { childList: true, subtree: true });
