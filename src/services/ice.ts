export const ICE_ERROR = "L'ICE doit contenir exactement 15 chiffres.";
/** Vide autorisé ; sinon exactement 15 chiffres (les zéros initiaux sont conservés : toujours du texte). */
export const isValidIce = (ice: unknown) => ice === undefined || ice === null || ice === '' || (typeof ice === 'string' && /^[0-9]{15}$/.test(ice));
