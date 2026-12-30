import type { Spell } from './characters.js';
export const powerGroups = {
  'Zmysły i języki': {
    'detect-evil-and-good': 'Wykrywanie istot',
    'detect-poison-and-disease': 'Wykrywanie trucizn i chorób',
    'see-invisibility': 'Widzenie niewidzialnych',
    'locate-animals-or-plants': 'Lokalizacja zwierząt i roślin',
    'comprehend-languages': 'Rozumienie języków',
    'speak-with-animals': 'Mowa zwierząt',
    'speak-with-plants': 'Mowa roślin i zmiana terenu',
  },
  'Przedmioty i bariery': {
    'arcane-lock': 'Magiczna blokada',
    knock: 'Otwarcie zamka',
    'mage-hand': 'Manipulacja obiektem',
    'wall-of-force': 'Bariera ruchu i ataków',
    'globe-of-invulnerability': 'Bariera zaklęć',
    passwall: 'Przejście przez obiekty',
    'flaming-sphere': 'Ruchoma kula ognia',
  },
  'Postać i podróż': {
    'disguise-self': 'Przebranie',
    'branding-smite': 'Ujawnienie przy trafieniu',
    'protection-from-evil-and-good': 'Ochrona przed istotami',
    'plane-shift': 'Przeniesienie między planami',
    'wind-walk': 'Postać chmury',
    awaken: 'Przebudzenie',
  },
  Przywołanie: {
    'giant-insect': 'Owady',
    'conjure-elemental': 'Żywiołak',
    'planar-ally': 'Sojusznik MG',
  },
};
export const powerNames: Record<string, string> = Object.assign({}, ...Object.values(powerGroups));
export const powerIds = Object.keys(powerNames);
export function mechanicalPower(sp: Spell) {
  return powerIds.find((key) => sp.effectTags.includes('power-' + key));
}
export function castingKey(sp: Spell) {
  return sp.canonicalId ?? mechanicalPower(sp) ?? sp.id;
}
