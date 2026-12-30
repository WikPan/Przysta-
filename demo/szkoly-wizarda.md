# Wizard · szkoły 2014

W **Kompendium → Klasy i rozwój → Kuźnia klas i podklas** dodaj **Moc specjalną**, wybierz mechanikę, próg poziomu i, jeśli moc ma zasięg, liczbę stóp. Zapisany wzorzec możesz przypisać postaci przy tworzeniu. Przy stole rozwiń **Moce klasowe** na karcie lub w panelu walki. Pasywne działają od razu. Przy opcjach oznaczonych „Wył.” wybierz kafelek i **Włącz Auto**. Ustawienie pozostaje aktywne do wyłączenia, także gdy kolejne użycie Overchannel zada obrażenia magowi.

## Jak sprawdzić interakcje

| Szkoła | Próba | Oczekiwany efekt |
|---|---|---|
| Abjuration | Rzuć Mage Armor, włącz Projected Ward i wskaż sojusznika. | Osłona przejmuje obrażenia przed odpornością i tymczasowymi PŻ. Pełne pochłonięcie oszczędza test koncentracji. |
| Conjuration | Teleportuj się, potem rzuć Fog Cloud. | Wraca użycie teleportu. Od 10. poziomu obrażenia przy zachowaniu przytomności nie wymuszają testu na ten czar. |
| Divination | Zużyj sloty I i II, rzuć Detect Magic ze slotu III. | Wraca jeden slot II. Rytuał bez kosztu niczego nie odnawia. Portent przypisujesz z karty przed rzutem. |
| Enchantment | Włącz Split Enchantment i rzuć Charm Person z I kręgu w dwie osoby. | Każdy cel broni się osobno. Na zauroczonym można raz spróbować Alter Memories. |
| Evocation | Na 14. poziomie włącz Sculpt Spells i Overchannel. Zaznacz ochronę przy Fireball. | Chroniony cel nie traci PŻ. Kolejne przeciążenie przed długim odpoczynkiem rani maga. Premia INT dotyczy jednego rzutu na czar. |
| Illusion | Zmień opis obrazu i włącz Illusory Self. | Czas obrazu pozostaje bez zmian. Jeśli możesz rzucić Shield, zamknij okno reakcji bez wydawania reakcji, aby zadziałała iluzja. |
| Necromancy | Na 6. poziomie ożyw dwa ciała ze slotu III. | Każdy szkielet ma 19 PŻ i premię z biegłości do miecza oraz łuku. |
| Transmutation | Poza walką przygotuj kamień, użyj Shapechanger, zmień właściwość, zakończ koncentrację. | Wraca pierwotna postać. Kamień zachowuje nową właściwość do zmiany albo zużycia przez Master Transmuter. |

## Zakres i decyzje MG

- Savant korzysta z listy SRD. Odejmowane jest złoto, a czas trafia do dziennika. MG potwierdza dostęp do źródła i przesuwa czas. Księga nie odlicza samodzielnie czasu pracy.
- Przygotowanie kamienia oraz alchemia zakładają, że MG potwierdził wymagany czas. Kamień działa na twórcę. Przekazywanie kamienia drugiej postaci pozostaje ręczne. Panacea usuwa zatrucie i oznaczone efekty klątwy, choroby lub trucizny. Klątwy zaklętych przedmiotów rozstrzyga MG.
- Restore Life uruchamia MG poza walką po sprawdzeniu diamentu, stanu ciała i zgody. Gra przywraca 1 PŻ, nalicza karę −4 i zmniejsza ją po każdym długim odpoczynku. Restore Youth i Major Transformation zapisują wynik w dzienniku. Zmianę wyglądu lub przedmiotu wprowadza MG.
- Benign Transposition obsługuje wolne pole. Zamiana miejsc z chętną istotą wymaga MG. Durable Summons obejmuje chowańca i ogólny kreator summonów, w którym gracz potwierdza pochodzenie przywołania. Nie przyznaje premii Animate Dead.
- Minor Conjuration, Minor Alchemy oraz iluzje przechowują opisy i czas. Przedmioty, obrazy, dźwięk i ich wpływ na świat rozstrzyga MG. Malleable Illusions edytuje obraz utworzony kafelkiem. Illusory Reality wymaga aktywnej koncentracji na iluzji od I kręgu. Odczytywanie języków i plan eteryczny wymagają opisu MG.
- Hipnozę podtrzymuj co turę. MG weryfikuje zmysły i przerwanie kontaktu w trakcie ruchu. Przy równych odległościach Instinctive Charm wybiera pierwszy dostępny cel. MG rozstrzyga fabularne konsekwencje zmiany pamięci.
- Kolejne użycie Command Undead zwalnia poprzednią istotę. Godzinne ponowienia obrony inteligentnych nieumarłych rozlicza komenda upływu czasu poza walką. Przejęcie postaci innego gracza wymaga MG.

Testy serwera są w [wizard.test.ts](../tests/wizard.test.ts), a scenariusz interfejsu w [wizard.spec.ts](../tests/browser/wizard.spec.ts).
