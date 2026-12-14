// Original navigation summaries for the 2014 catalogue, not replacement rulebook text.
export const featDetails: Record<string, [string, string[]]> = {
  Actor: [
    'Naśladowanie głosu i odgrywanie cudzej tożsamości.',
    ['social', 'deception', 'ability-score'],
  ],
  Alert: [
    'Czujność, inicjatywa i zagrożenia z zaskoczenia.',
    ['initiative', 'defense', 'awareness'],
  ],
  Athlete: [
    'Wspinanie, skakanie i sprawne podnoszenie się.',
    ['movement', 'athletics', 'ability-score'],
  ],
  Charger: [
    'Połączenie rozpędu z uderzeniem albo odepchnięciem.',
    ['dash', 'bonus-action', 'melee'],
  ],
  'Crossbow Expert': [
    'Obsługa kusz i strzelanie z bliskiej odległości.',
    ['ranged', 'crossbow', 'bonus-action'],
  ],
  'Defensive Duelist': [
    'Obronne użycie lekkiej, precyzyjnej broni.',
    ['reaction', 'armor-class', 'finesse'],
  ],
  'Dual Wielder': [
    'Walka dwiema broniami i obrona podczas jej używania.',
    ['two-weapon', 'armor-class', 'equipment'],
  ],
  'Dungeon Delver': [
    'Wykrywanie ukrytych przejść oraz zagrożeń pułapek.',
    ['exploration', 'traps', 'defense'],
  ],
  Durable: [
    'Wytrzymałość i leczenie za pomocą kości wytrzymałości.',
    ['hit-dice', 'healing', 'ability-score'],
  ],
  'Elemental Adept': [
    'Specjalizacja zaklęć w wybranym typie obrażeń.',
    ['spell-damage', 'element', 'resistance-bypass'],
  ],
  Grappler: ['Chwyty i ograniczanie ruchów przeciwnika.', ['grapple', 'control', 'melee']],
  'Great Weapon Master': [
    'Mocne ataki ciężką bronią i dodatkowe okazje do uderzenia.',
    ['heavy-weapon', 'damage', 'bonus-action'],
  ],
  Healer: ['Skuteczniejsze wykorzystanie zestawu uzdrowiciela.', ['healing', 'equipment', 'rest']],
  'Heavily Armored': [
    'Szkolenie w ciężkim pancerzu.',
    ['armor-proficiency', 'heavy-armor', 'ability-score'],
  ],
  'Heavy Armor Master': [
    'Ograniczanie części obrażeń podczas noszenia ciężkiego pancerza.',
    ['damage-reduction', 'heavy-armor', 'ability-score'],
  ],
  'Inspiring Leader': [
    'Przemowa zapewniająca grupie tymczasowe HP.',
    ['temporary-hp', 'social', 'rest'],
  ],
  'Keen Mind': [
    'Pamięć, orientacja i śledzenie czasu.',
    ['exploration', 'knowledge', 'ability-score'],
  ],
  'Lightly Armored': [
    'Szkolenie w lekkim pancerzu.',
    ['armor-proficiency', 'light-armor', 'ability-score'],
  ],
  Linguist: ['Dodatkowe języki i tworzenie szyfrów.', ['languages', 'knowledge', 'ability-score']],
  Lucky: [
    'Punkty szczęścia pozwalające wpływać na wybór d20.',
    ['d20', 'roll-control', 'long-rest'],
  ],
  'Mage Slayer': [
    'Walka z czarującymi przeciwnikami w zwarciu.',
    ['reaction', 'anti-magic', 'concentration'],
  ],
  'Magic Initiate': [
    'Podstawowa nauka zaklęć wybranej klasy.',
    ['spellcasting', 'cantrip', 'long-rest'],
  ],
  'Martial Adept': [
    'Niewielka pula manewrów i kość przewagi bojowej.',
    ['maneuvers', 'resource', 'short-rest'],
  ],
  'Medium Armor Master': [
    'Sprawniejsze używanie średniego pancerza.',
    ['medium-armor', 'armor-class', 'stealth'],
  ],
  Mobile: [
    'Większa szybkość i swobodniejsze poruszanie się w walce.',
    ['movement', 'melee', 'opportunity-attack'],
  ],
  'Moderately Armored': [
    'Szkolenie w średnim pancerzu i tarczach.',
    ['armor-proficiency', 'shield', 'ability-score'],
  ],
  'Mounted Combatant': [
    'Atak i ochrona podczas walki z wierzchowca.',
    ['mounted', 'defense', 'attack'],
  ],
  Observant: [
    'Uważna obserwacja i odczytywanie mowy z ust.',
    ['passive-check', 'awareness', 'ability-score'],
  ],
  'Polearm Master': [
    'Dodatkowe zastosowania długiej broni w ataku i reakcji.',
    ['polearm', 'bonus-action', 'reaction'],
  ],
  Resilient: [
    'Zwiększenie atrybutu i biegłość w odpowiadającym mu save.',
    ['saving-throw', 'proficiency', 'ability-score'],
  ],
  'Ritual Caster': [
    'Księga rytuałów i nauka kolejnych wpisów.',
    ['ritual', 'spellbook', 'spellcasting'],
  ],
  'Savage Attacker': [
    'Ponowne rozpatrzenie kości obrażeń ataku wręcz.',
    ['melee', 'damage-roll', 'turn-limit'],
  ],
  Sentinel: ['Zatrzymywanie wrogów i reakcje bronią.', ['reaction', 'movement-control', 'melee']],
  Sharpshooter: [
    'Strzelanie na odległość, osłony i ryzykowne mocne trafienia.',
    ['ranged', 'cover', 'damage'],
  ],
  'Shield Master': [
    'Wykorzystanie tarczy do obrony i odpychania.',
    ['shield', 'saving-throw', 'bonus-action'],
  ],
  Skilled: [
    'Dodatkowe biegłości umiejętności lub narzędzi.',
    ['skill-proficiency', 'tool-proficiency'],
  ],
  Skulker: ['Ukrywanie się i ataki dystansowe z ukrycia.', ['stealth', 'ranged', 'awareness']],
  'Spell Sniper': [
    'Dystansowe ataki zaklęciami i nauka cantripa.',
    ['spell-attack', 'range', 'cantrip'],
  ],
  'Tavern Brawler': [
    'Improwizowana broń, uderzenia bez broni i chwyty.',
    ['unarmed', 'improvised-weapon', 'grapple'],
  ],
  Tough: ['Więcej maksymalnych HP wraz z rozwojem postaci.', ['hit-points', 'level-scaling']],
  'War Caster': [
    'Koncentracja oraz rzucanie zaklęć w warunkach walki.',
    ['concentration', 'reaction', 'spellcasting'],
  ],
  'Weapon Master': [
    'Szkolenie w dodatkowych rodzajach broni.',
    ['weapon-proficiency', 'ability-score'],
  ],
};
export const featAutomation: Record<string, string> = {
  Resilient: 'Auto: wybór atrybutu, +1 (maks. 20) i biegłość w odpowiadającym rzucie obronnym.',
  Durable: 'Auto: CON +1 (maks. 20), minimum leczenia z każdej kości życia podczas short rest.',
  Skilled: 'Auto: trzy wybrane biegłości umiejętności lub narzędzi, bez dublowania istniejących.',
  Linguist:
    'Auto: INT +1 (maks. 20) i trzy języki. Tworzenie i odczytywanie szyfrów rozstrzyga DM.',
  'Savage Attacker':
    'Auto: raz na turę przerzut podstawowych kości broni wręcz i wybór wyższej sumy. Bez kości Sneak Attack / Smite.',
  'Great Weapon Master':
    'Opcjonalne −5/+10 ciężką bronią wręcz w panelu ataku. Dodatkowy atak bonusowy rozlicza DM.',
  Sharpshooter:
    'Opcjonalne −5/+10 bronią dystansową; ignorowanie osłony i disadvantage z dalekiego zasięgu.',
  'Tavern Brawler': 'Biegłość w improwizowanym rzucie przedmiotem. Pozostałe efekty potwierdza DM.',
  Lucky: 'Auto: własne testy d20 i inicjatywa. Wpływ na cudzy atak rozstrzyga DM.',
  Alert: 'Auto: +5 do inicjatywy. Pozostałe warunki rozstrzyga DM.',
  Mobile: 'Auto: +10 stóp szybkości. Pozostałe warunki rozstrzyga DM.',
  Tough: 'Auto: +2 maksymalne HP na poziom postaci.',
  'War Caster': 'Auto: advantage na koncentrację. Pozostałe zastosowania rozstrzyga DM.',
};

featAutomation['Polearm Master'] =
  'Auto: dodatkowy atak d4 za bonus akcję po właściwej akcji Attack i reakcja na wejście w zasięg właściwej broni. Wymaga wyposażonej broni; pike daje wyłącznie reakcję.';
for (const name of [
  'Actor',
  'Athlete',
  'Heavily Armored',
  'Heavy Armor Master',
  'Keen Mind',
  'Lightly Armored',
  'Moderately Armored',
  'Observant',
  'Tavern Brawler',
  'Weapon Master',
]) {
  featAutomation[name] =
    `Auto: premia +1 do wskazanej cechy, maks. 20.${['Heavily Armored', 'Lightly Armored', 'Moderately Armored'].includes(name) ? ' Biegłości pancerza dodają się do karty.' : ''} Pozostałe warunki i skutki: według opisu, z DM-em.`;
}

featAutomation['Spell Sniper'] =
  'Auto: wybór dodatkowej sztuczki, właściwy atrybut, podwojenie liczbowego zasięgu czarów z atakiem i pominięcie half / three-quarters cover dla dystansowych ataków zaklęciami.';
