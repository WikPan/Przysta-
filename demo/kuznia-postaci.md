# Kuźnia postaci · PHB 2014

W Kompendium otwórz **Rasy → Kuźnia ras** lub **Klasy i rozwój → Kuźnia klas i podklas**. Zacznij od czystej rasy albo wzorca. Własna klasa dziedziczy reguły awansu, magii i wybory bazowej klasy. Podklasa może startować bez cech gotowej specjalizacji. Zapisany wzorzec wybierzesz w kreatorze postaci. Karta przechowuje kopię projektu.

## Próba przy stole

1. Stwórz małą rasę Fey. Dodaj odporność na ogień oraz widzenie w ciemności na 90 stóp.
2. Zbuduj wariant wojownika z k12 i podklasę z trzema użyciami zdolności od 3. poziomu. Wybierz odnowę po krótkim odpoczynku.
3. W kreatorze połącz wzorce na poziomie 3. Sprawdź obrażenia od ognia, zużyj punkt i ponownie otwórz kartę. Powinny pozostać dwa użycia. Po krótkim odpoczynku powinny wrócić trzy.
4. W demonstracji otwórz panel walki i przełączaj Lin, Ivara i Dariana. Sprawdź płomienie Ki, kości manewrów i sloty paktu.

## Stan automatyzacji

Tabela to indeks progów odblokowania. Sama obecność nazwy na karcie nie oznacza obsługi wszystkich decyzji, reakcji lub celów. Własna pula rozlicza koszt i odnowę. Opis fabularny nie uruchamia skryptu.

- Testy rozwoju sprawdzają 40 ścieżek na poziomach 1–20 oraz 711 par z różnych klas na poziomach 10 + 10. Pary sprawdzają tagi, sumę poziomów i identyfikatory zasobów.
- Testy walki w `tests/lineages.test.ts` obejmują początek tury Czempiona, odnowę kości przy inicjatywie, dodatkowe leczenie domeny Życia i redukcję obrażeń od czaru dla szkoły Odpychania.
- Do uzupełnienia pozostaje pełne rozliczanie zdolności sytuacyjnych. Zacznij od interakcji reakcji i wyborów celu, np. Cutting Words, następnie od wyboru wariantów Totem Warrior i efektów Wild Magic. Sprawdź też warunki zabicia wroga przez Fiend i Necromancy, efekty obszarowe, koncentrację, anulowanie reakcji i odtwarzanie stanu po ponownym połączeniu.
- Przed oznaczeniem każdej specjalizacji jako gotowej przetestuj udane i nieudane użycie, wyczerpanie zasobu, odpoczynek oraz połączenie z drugą klasą w walce. [Wstrzymane prace nad przedmiotami](stan-prac.md).

## Zdolności przy trafieniu

W Kuźni klas i podklas wybierz bazę kliknięciem lub przeciągnij ją na planszę. Dodaj **Kości przy trafieniu**. Ustaw poziom odblokowania, rodzaj ataku (broń, czar albo oba), typ obrażeń, liczbę kości od 1 do 6, k4–k12 i częstotliwość. Ten bloczek działa przy rozliczaniu obrażeń pojedynczego trafienia z wybranym celem, również dla osobnych promieni. Efekty wymagające wyłącznie rzutu obronnego nie wyzwalają go. Wariant raz we własnej turze wymaga aktywnej walki.

Bloczek **Inwokacja** daje jedną z czterech modyfikacji Eldritch Blast. Możesz dołożyć kolejne bloczki. Trzeba osobno znać czar. Eldritch Spear wydłuża zasięg, pozostałe trzy mają przełączniki w panelu walki.

Ustawienie Auto zapisuje się przy postaci. Grasp of Hadar i Repelling Blast zastępują się w trybie automatycznym. Konfigurację pojedynczego rzucenia można zmienić w oknie promieni. Grasp czeka na pierwsze trafienie bez przypisanego odpychania. Po użyciu zdolności z limitem kafelek szarzeje do początku własnej tury.

| Domena | Premia od 8. poziomu kleryka |
| --- | --- |
| Life | Divine Strike · promieniste |
| Tempest | Divine Strike · grzmot |
| Nature | Divine Strike · do wyboru zimno, ogień albo błyskawice |
| Trickery | Divine Strike · trucizna |
| War | Divine Strike · typ broni |
| Light i Knowledge | Potent Spellcasting · modyfikator WIS do obrażeń sztuczek kleryka |

Divine Strike rośnie z 1k8 do 2k8 od 14. poziomu kleryka. Przy wieloklasowości Potent Spellcasting wymaga przypisania sztuczki do klasy kleryka. Testy są w `tests/crusher-dao.test.ts` i `tests/browser/lineage.spec.ts`. [Moce siedmiu domen](domeny-kleryka.md) opisują pozostałe poziomy, automatyzację oraz zakres decyzji MG.

## Indeks progów

| Klasa | Podklasa | Poziom klasy i cecha |
| --- | --- | --- |
| Barbarian | Berserker | 3 · Frenzy / 6 · Mindless Rage / 10 · Intimidating Presence / 14 · Retaliation |
| Barbarian | Totem Warrior | 3 · Spirit Seeker / 3 · Totem Spirit / 6 · Aspect of the Beast / 10 · Spirit Walker / 14 · Totemic Attunement |
| Bard | Lore | 3 · Bonus Proficiencies / 3 · Cutting Words / 6 · Additional Magical Secrets / 14 · Peerless Skill |
| Bard | Valor | 3 · Bonus Proficiencies / 3 · Combat Inspiration / 6 · Extra Attack / 14 · Battle Magic |
| Cleric | Knowledge | 1 · Blessings of Knowledge / 2 · Knowledge of the Ages / 6 · Read Thoughts / 8 · Potent Spellcasting / 17 · Visions of the Past |
| Cleric | Life | 1 · Bonus Proficiency / 1 · Disciple of Life / 2 · Preserve Life / 6 · Blessed Healer / 8 · Divine Strike / 17 · Supreme Healing |
| Cleric | Light | 1 · Bonus Cantrip / 1 · Warding Flare / 2 · Radiance of the Dawn / 6 · Improved Flare / 8 · Potent Spellcasting / 17 · Corona of Light |
| Cleric | Nature | 1 · Acolyte of Nature / 1 · Bonus Proficiency / 2 · Charm Animals and Plants / 6 · Dampen Elements / 8 · Divine Strike / 17 · Master of Nature |
| Cleric | Tempest | 1 · Bonus Proficiencies / 1 · Wrath of the Storm / 2 · Destructive Wrath / 6 · Thunderbolt Strike / 8 · Divine Strike / 17 · Stormborn |
| Cleric | Trickery | 1 · Blessing of the Trickster / 2 · Invoke Duplicity / 6 · Cloak of Shadows / 8 · Divine Strike / 17 · Improved Duplicity |
| Cleric | War | 1 · Bonus Proficiencies / 1 · War Priest / 2 · Guided Strike / 6 · War God’s Blessing / 8 · Divine Strike / 17 · Avatar of Battle |
| Druid | Land | 2 · Bonus Cantrip / 2 · Natural Recovery / 6 · Land’s Stride / 10 · Nature’s Ward / 14 · Nature’s Sanctuary / 3 · Circle Spells |
| Druid | Moon | 2 · Combat Wild Shape / 2 · Circle Forms / 6 · Primal Strike / 10 · Elemental Wild Shape / 14 · Thousand Forms |
| Fighter | Champion | 3 · Improved Critical / 7 · Remarkable Athlete / 10 · Additional Fighting Style / 15 · Superior Critical / 18 · Survivor |
| Fighter | Battle Master | 3 · Combat Superiority / 3 · Student of War / 7 · Know Your Enemy / 10 · Improved Combat Superiority / 15 · Relentless / 18 · Improved Combat Superiority |
| Fighter | Eldritch Knight | 3 · Spellcasting / 3 · Weapon Bond / 7 · War Magic / 10 · Eldritch Strike / 15 · Arcane Charge / 18 · Improved War Magic |
| Monk | Open Hand | 3 · Open Hand Technique / 6 · Wholeness of Body / 11 · Tranquility / 17 · Quivering Palm |
| Monk | Shadow | 3 · Shadow Arts / 6 · Shadow Step / 11 · Cloak of Shadows / 17 · Opportunist |
| Monk | Four Elements | 3 · Disciple of the Elements / 6 · Elemental Discipline / 11 · Elemental Discipline / 17 · Elemental Discipline |
| Paladin | Devotion | 3 · Sacred Weapon / 3 · Turn the Unholy / 7 · Aura of Devotion / 15 · Purity of Spirit / 20 · Holy Nimbus |
| Paladin | Ancients | 3 · Nature’s Wrath / 3 · Turn the Faithless / 7 · Aura of Warding / 15 · Undying Sentinel / 20 · Elder Champion |
| Paladin | Vengeance | 3 · Abjure Enemy / 3 · Vow of Enmity / 7 · Relentless Avenger / 15 · Soul of Vengeance / 20 · Avenging Angel |
| Ranger | Hunter | 3 · Hunter’s Prey / 7 · Defensive Tactics / 11 · Multiattack / 15 · Superior Hunter’s Defense |
| Ranger | Beast Master | 3 · Ranger’s Companion / 7 · Exceptional Training / 11 · Bestial Fury / 15 · Share Spells |
| Rogue | Thief | 3 · Fast Hands / 3 · Second-Story Work / 9 · Supreme Sneak / 13 · Use Magic Device / 17 · Thief’s Reflexes |
| Rogue | Assassin | 3 · Bonus Proficiencies / 3 · Assassinate / 9 · Infiltration Expertise / 13 · Impostor / 17 · Death Strike |
| Rogue | Arcane Trickster | 3 · Spellcasting / 3 · Mage Hand Legerdemain / 9 · Magical Ambush / 13 · Versatile Trickster / 17 · Spell Thief |
| Sorcerer | Draconic Bloodline | 1 · Dragon Ancestor / 1 · Draconic Resilience / 6 · Elemental Affinity / 14 · Dragon Wings / 18 · Draconic Presence |
| Sorcerer | Wild Magic | 1 · Wild Magic Surge / 1 · Tides of Chaos / 6 · Bend Luck / 14 · Controlled Chaos / 18 · Spell Bombardment |
| Warlock | Archfey | 1 · Fey Presence / 6 · Misty Escape / 10 · Beguiling Defenses / 14 · Dark Delirium |
| Warlock | Fiend | 1 · Dark One’s Blessing / 6 · Dark One’s Own Luck / 10 · Fiendish Resilience / 14 · Hurl Through Hell |
| Warlock | Great Old One | 1 · Awakened Mind / 6 · Entropic Ward / 10 · Thought Shield / 14 · Create Thrall |
| Wizard | Abjuration | 2 · Abjuration Savant / 2 · Arcane Ward / 6 · Projected Ward / 10 · Improved Abjuration / 14 · Spell Resistance |
| Wizard | Conjuration | 2 · Conjuration Savant / 2 · Minor Conjuration / 6 · Benign Transposition / 10 · Focused Conjuration / 14 · Durable Summons |
| Wizard | Divination | 2 · Divination Savant / 2 · Portent / 6 · Expert Divination / 10 · The Third Eye / 14 · Greater Portent |
| Wizard | Enchantment | 2 · Enchantment Savant / 2 · Hypnotic Gaze / 6 · Instinctive Charm / 10 · Split Enchantment / 14 · Alter Memories |
| Wizard | Evocation | 2 · Evocation Savant / 2 · Sculpt Spells / 6 · Potent Cantrip / 10 · Empowered Evocation / 14 · Overchannel |
| Wizard | Illusion | 2 · Illusion Savant / 2 · Improved Minor Illusion / 6 · Malleable Illusions / 10 · Illusory Self / 14 · Illusory Reality |
| Wizard | Necromancy | 2 · Necromancy Savant / 2 · Grim Harvest / 6 · Undead Thralls / 10 · Inured to Undeath / 14 · Command Undead |
| Wizard | Transmutation | 2 · Transmutation Savant / 2 · Minor Alchemy / 6 · Transmuter’s Stone / 10 · Shapechanger / 14 · Master Transmuter |

[Osiem szkół Wizarda · interakcje, próby i decyzje MG](szkoly-wizarda.md)

[Warlock i Sorcerer · warianty mocy, interakcje oraz zakres automatyzacji](warlock-sorcerer.md)

[Bard i Druid · kolegia, kręgi, przemiany i testy](bard-druid.md)

[Paladyn i Ranger · przysięgi, wybory łowcy i towarzysz](paladyn-ranger.md)

[Barbarian, Fighter, Monk i Rogue · warianty, manewry, testy i ograniczenia](klasy-walki.md)

[Audyt 12 klas, 42 podklas i interakcji multiklasowych](audyt-multiklas.md)
