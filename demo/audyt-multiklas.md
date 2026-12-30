# Audyt klas i multiklas w Przystani

Zakres obejmuje 12 klas i 42 podklasy w katalogu aplikacji. Wlicza 40 podklas z PHB 2014 oraz Genie i Echo Knight. [Zasady multiklasowania 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/customization-options) i [reguły paladyna](https://www.dndbeyond.com/classes/4-paladin) stanowią punkt odniesienia dla zmian.

## Co sprawdzają testy

| Próba | Zakres | Kryterium |
|---|---|---|
| Rozwój jednej klasy | 840 profili, poziomy 1–20 | Próg podklasy, poziom mocy, obecność puli, brak duplikatów, premia biegłości i poprawność zapisu |
| Dwie klasy po 10 poziomów | 786 par w obu kolejnościach, 1572 profile | Połączenie mocy i zasobów, liczba ataków, niezależność slotów od kolejności, unikalne identyfikatory czarów |
| Poziomy 3 i 17 | 1572 profile z zamianą klasy o wyższym poziomie | Poziom mocy wynika z poziomu właściwej klasy |
| Kuźnia | 191 szablonów mocy na innej klasie | Nadana nazwa, dostępność od wybranego poziomu, zasięg i obecność wymaganej puli |

Profile tworzymy bez prowadzenia przez czary. Macierz sprawdza automatykę karty, pomija wymagania cech przy awansie. Testy wykonania akcji, walidacji awansu i interfejsu obejmują wybrane scenariusze. Nie symulujemy pełnej walki dla każdej pary ani wszystkich wariantów decyzji MG.

## Poprawki i przypadki regresji

- Paladyn 1 dodany do Rangera 5 i odwrotna kombinacja zachowują 4 + 2 sloty. Wspólne obliczenia zaczynają się po uzyskaniu zdolności rzucania czarów.
- Paladyn z Warlockiem wybiera w ataku wręcz slot zwykły lub slot paktu. Divine Smite pobiera slot po trafieniu. Krótki odpoczynek odnawia pakt. Improved Divine Smite dodaje osobną kość. Kuźnia pozwala przenieść obie zdolności i Sneak Attack oraz zmienić kości dodatkowych obrażeń.
- Kleryk i paladyn korzystają ze wspólnej puli Channel Divinity. Sprawdzono użycie Vow of Enmity i Preserve Life przed tym samym odpoczynkiem. Zaklęcia siedmiu domen i trzech przysiąg działają bez prowadzenia przez czary. Dwie kopie Lesser Restoration zachowują odpowiednio Mądrość i Charyzmę.
- Szał przerywa koncentrację czarodzieja i blokuje kolejne rzucenie bez utraty slotu. Kolejność mnicha i barbarzyńcy ustala obronę bez pancerza. Awans nie pozwala zamienić pierwszej klasy.
- Drugie uderzenie wojownika nie powtarza Sneak Attack. Druga tura złodzieja pozwala użyć go ponownie. Własny bloczek dodatkowego ataku działa też przed 5. poziomem wojownika.
- Wybór kolejnej klasy przyznaje właściwe kategorie broni, pancerzy i narzędzi. Bard, łotrzyk i ranger mają wybór dodatkowej umiejętności, bard również instrumentu. Awans do łotrzyka zachowuje pierwotne rzuty obronne. Biegłość wojownika w broni bojowej wpływa na rzut importowaną bronią.
- Poziom mnicha nie zmniejsza większej puli Ki z Kuźni. Inspiracja przeniesiona na inną klasę uwzględnia poziom źródła przy odnowieniu i opisie kości.

## Katalog i granice automatyzacji

Poniżej widnieją szablony przypisane bezpośrednio do podklasy w rejestrze mocy. Mechaniki obsługiwane przez inne moduły, np. sloty, aury i reakcje, mogą działać bez odrębnego wpisu. Lista nie mierzy kompletności podręcznika. Cztery szablony klasowe to Bardic Inspiration, Divine Smite, Improved Divine Smite i Sneak Attack.

| Klasa | Podklasa | Szablony mocy w Kuźni |
|---|---|---|
| Barbarian | Berserker | Frenzy, Mindless Rage, Intimidating Presence, Retaliation |
| Barbarian | Totem Warrior | Spirit Seeker, Totem Spirit, Aspect of the Beast, Spirit Walker, Totemic Attunement |
| Bard | Lore | Bonus Proficiencies, Cutting Words, Additional Magical Secrets, Peerless Skill |
| Bard | Valor | Bonus Proficiencies, Combat Inspiration, Extra Attack, Battle Magic |
| Cleric | Knowledge | Knowledge of the Ages, Read Thoughts, Visions of the Past |
| Cleric | Life | Preserve Life |
| Cleric | Light | Warding Flare, Radiance of the Dawn, Corona of Light |
| Cleric | Nature | Charm Animals and Plants, Dampen Elements, Master of Nature |
| Cleric | Tempest | Wrath of the Storm, Destructive Wrath, Thunderbolt Strike, Stormborn |
| Cleric | Trickery | Blessing of the Trickster, Invoke Duplicity, Cloak of Shadows |
| Cleric | War | War Priest, Guided Strike, War God’s Blessing |
| Druid | Land | Bonus Cantrip, Natural Recovery, Circle Spells, Land’s Stride, Nature’s Ward, Nature’s Sanctuary |
| Druid | Moon | Combat Wild Shape, Circle Forms, Primal Strike, Elemental Wild Shape, Thousand Forms |
| Fighter | Champion | Improved Critical, Remarkable Athlete, Additional Fighting Style, Superior Critical, Survivor |
| Fighter | Battle Master | Combat Superiority, Student of War, Know Your Enemy, Relentless |
| Fighter | Eldritch Knight | Weapon Bond, War Magic, Eldritch Strike, Arcane Charge, Improved War Magic |
| Fighter | Echo Knight | Manifest Echo, Unleash Incarnation, Echo Avatar, Shadow Martyr, Reclaim Potential, Legion of One |
| Monk | Open Hand | Open Hand Technique, Wholeness of Body, Tranquility, Quivering Palm |
| Monk | Shadow | Shadow Arts, Shadow Step, Cloak of Shadows, Opportunist |
| Monk | Four Elements | Disciple of the Elements |
| Paladin | Devotion | Sacred Weapon, Turn the Unholy, Aura of Devotion, Purity of Spirit, Holy Nimbus |
| Paladin | Ancients | Nature’s Wrath, Turn the Faithless, Aura of Warding, Undying Sentinel, Elder Champion |
| Paladin | Vengeance | Abjure Enemy, Vow of Enmity, Relentless Avenger, Soul of Vengeance, Avenging Angel |
| Ranger | Hunter | Colossus Slayer, Giant Killer, Horde Breaker, Escape the Horde, Multiattack Defense, Steel Will, Volley, Whirlwind Attack, Evasion, Stand Against the Tide, Uncanny Dodge |
| Ranger | Beast Master | Ranger’s Companion, Exceptional Training, Bestial Fury, Share Spells |
| Rogue | Thief | Fast Hands, Second-Story Work, Supreme Sneak, Use Magic Device, Thief’s Reflexes |
| Rogue | Assassin | Bonus Proficiencies, Assassinate, Infiltration Expertise, Impostor, Death Strike |
| Rogue | Arcane Trickster | Mage Hand Legerdemain, Magical Ambush, Versatile Trickster, Spell Thief |
| Sorcerer | Draconic Bloodline | Dragon Ancestor, Draconic Resilience, Elemental Affinity, Dragon Wings, Draconic Presence |
| Sorcerer | Wild Magic | Wild Magic Surge, Tides of Chaos, Bend Luck, Controlled Chaos, Spell Bombardment |
| Warlock | Archfey | Fey Presence, Misty Escape, Beguiling Defenses, Dark Delirium |
| Warlock | Fiend | Dark One’s Blessing, Dark One’s Own Luck, Fiendish Resilience, Hurl Through Hell |
| Warlock | Great Old One | Awakened Mind, Entropic Ward, Thought Shield, Create Thrall |
| Warlock | Genie | Genie’s Vessel, Elemental Gift, Sanctuary Vessel, Limited Wish |
| Wizard | Abjuration | Spell Resistance, Abjuration Savant, Arcane Ward, Projected Ward, Improved Abjuration |
| Wizard | Conjuration | Conjuration Savant, Minor Conjuration, Benign Transposition, Focused Conjuration, Durable Summons |
| Wizard | Divination | Portent, Greater Portent, Divination Savant, Expert Divination, The Third Eye |
| Wizard | Enchantment | Enchantment Savant, Alter Memories, Instinctive Charm, Hypnotic Gaze, Split Enchantment |
| Wizard | Evocation | Potent Cantrip, Evocation Savant, Sculpt Spells, Empowered Evocation, Overchannel |
| Wizard | Illusion | Illusion Savant, Illusory Reality, Improved Minor Illusion, Malleable Illusions, Illusory Self |
| Wizard | Necromancy | Grim Harvest, Inured to Undeath, Necromancy Savant, Undead Thralls, Command Undead |
| Wizard | Transmutation | Transmutation Savant, Shapechanger, Minor Alchemy, Transmuter’s Stone, Master Transmuter |

[Obsługa echa, przemian, rozbłysków i reakcji](echo-i-przemiany.md)

### Co wciąż wymaga MG

- [Klasy walki](klasy-walki.md) obejmują m.in. częściowe rozliczanie wyczerpania, zaskoczenie złodzieja oraz ruch sojusznika po manewrze.
- [Domeny](domeny-kleryka.md) i [szkoły magii](szkoly-wizarda.md) wymagają oceny skutków sugestii, iluzji, przemian i odczytywania myśli. Rzuty zdolności nie zawsze mają wszystkie okna reakcji zwykłych czarów.
- [Bard i druid](bard-druid.md) wymagają wyboru momentu użycia kości i oceny specjalnych cech form bestii. [Paladyn i ranger](paladyn-ranger.md) mają ograniczenia w przenoszeniu efektów między celami.
- [Warlock i sorcerer](warlock-sorcerer.md) mają m.in. ręcznie rozliczane wyniki Wild Magic Surge. Ręczna zmiana PŻ nie uruchamia całego ciągu reakcji na atak.

### Powtarzanie audytu

Uruchom `npm test -- tests/class-audit.test.ts` dla macierzy, `npm test` dla pełnego zestawu Vitest i `npm run test:e2e -- multiclass.spec.ts` po zbudowaniu klienta dla interfejsu paladyna z paktem.

## Wynik pierwotnego audytu przed dodaniem echa

Przeszło 1148 testów Vitest w 37 plikach, w tym 31 testów w class-audit.test.ts. Kontrola typów i budowanie aplikacji zakończyły się powodzeniem. W Chrome przeszło 13 scenariuszy w pierwszym przebiegu, a następnie scenariusz paladyna z paktem po poprawieniu wyboru tokenu w teście. Wiersz jednostki centruje widok. Kliknięcie w token na mapie wybiera cel, który można odznaczyć na liście.
