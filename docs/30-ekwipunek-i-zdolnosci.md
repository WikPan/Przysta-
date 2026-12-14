# Ekwipunek i panel zdolności

## Gotowe

- Karta → Ekwipunek → **Na postaci**: portret, miejsca wyposażenia, źródła KP, aktywne bonusy, dostrojenie i obciążenie.
- Pierścienie są listą; nie ma sztucznego limitu dwóch. Limit trzech dostrojonych przedmiotów i blokada dostrojenia dwóch kopii tego samego magicznego przedmiotu pozostają.
- Broń może być schowana przy pasie, na plecach lub w plecaku. Wtedy nie jest gotowa do ataku i nie aktywuje bonusów. Dobądź ją przez pole ręki. Jest to wybór wyposażenia; silnik nie nalicza jeszcze kosztów dobywania w walce.
- Broń dodana dawniej tylko jako akcja jest dostępna w polach ręki. Pierwsze przypisanie tworzy powiązany wpis ekwipunku. Jego masę trzeba uzupełnić w edytorze.
- Ciężar = ilość × masa wpisów ekwipunku; udźwig = STR × 15 × mnożnik rozmiaru. Monety, magiczne pojemniki i opcjonalne wariantowe obciążenie nie są uwzględniane.
- Edytor bonusów ma szablony: ochrona (KP i wszystkie save’y), atak bronią, obrażenia broni, DC zaklęć. To strukturalne modyfikatory z nazwanym źródłem, nie interpretacja opisowych tagów.
- Boczne **Zdolności**: wszystkie poznane metamagie, manewry ataku, Repelling Blast oraz zasoby, Arcane Recovery i odpoczynek. Przy multiclassingu pokazuje klasy i wspólne zasoby karty.
- Wybór metamagii podświetla kwalifikujące się zaklęcia; koszt SP zależy od wybranego kręgu. Wybór manewru trafia do kompozytora ataku. Repelling Blast ustawia domyślnie odpychanie promieni, każdy można odznaczyć przed rzutem.
- Sam wybór modyfikatora nie wydaje zasobu. Autorytatywna walidacja i wydanie zasobu pozostają po stronie hosta. Zmiana postaci resetuje wybory.

## Nadal do rozwinięcia

Nie wszystkie przedmioty, invocations, manewry i zdolności podklas są zautomatyzowane. Panel nie oznacza, że cała zawartość książek ma implementację. Dalsze etapy: pełne wyjątki przedmiotów, magiczne pojemniki, ekonomia wolnych rąk, modyfikatory udźwigu cech rasowych, opcjonalne obciążenie i opisowe podglądy pozostałych zdolności.

Podstawa zasad: [SRD / Basic Rules 2014 — magic items](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/magic-items) i [udźwig](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/using-ability-scores).

## Weryfikacja 0.10.0

- 335 testów jednostkowych/integracyjnych: zaliczone (test złącza katalogowego Windows wymagał uruchomienia poza sandboxem).
- 2 scenariusze przeglądarkowe: ekwipunek + wybór metamagii oraz różdżka i Ring of Spell Storing; po końcowym uporządkowaniu widoku ponowiono scenariusz ekwipunku.
- 3 scenariusze desktopowe: osobista karta i transfer, błędne zaproszenie, zajęty port.
- TypeScript oraz build aplikacji i pracowni offline: zaliczone.
- Gotowy EXE: zaliczony test uruchomienia i błędnego zaproszenia.
- Przenośny EXE: dwie równoczesne instancje z osobnymi profilami i katalogami programu; po zamknięciu drugiej pierwsza nadal otwiera kompendium, obie poprawnie kończą pracę.
