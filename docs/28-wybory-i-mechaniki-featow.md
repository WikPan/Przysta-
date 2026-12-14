# Wybory i mechaniki featów · 0.8.0

## Zakres

Rozbudowano cztery featy z katalogu PHB 2014. Są to mechaniki i własne opisy interfejsu; wydanie nie importuje pełnych tekstów kolejnych podręczników.

| Feat | Automatyczne skutki | Wybór |
|---|---|---|
| Resilient | +1 do atrybutu do 20 i biegłość w odpowiednim rzucie obronnym | Jeden atrybut |
| Durable | CON +1 do 20; minimum leczenia osobno dla każdej wydanej kości życia | Brak dodatkowego wyboru |
| Skilled | Trzy nowe biegłości umiejętności/narzędzi | Dowolna kombinacja trzech |
| Linguist | INT +1 do 20 i trzy języki | Trzy nowe języki; szyfry rozstrzyga DM |

Katalog automatyzacji pokazuje teraz 4 featy automatyczne, 9 częściowych i 29 ręcznych. Linguist pozostaje częściowy z powodu rozstrzygania szyfrów. Pozostałe klasy, podklasy i ręczne featy zachowują dotychczasowy zakres.

## Kreator i awans

Włącz prowadzenie przez wybory. Wariant człowieka wybiera feat w swojej sekcji, a pozostałe postacie otrzymują go zamiast ASI na właściwym poziomie klasy. W **Wybory i cechy → Wybory rozwoju** pojawiają się pola wybranego featu. Podgląd atrybutów uwzględnia premię przed utworzeniem karty.

Resilient wybiera atrybut oraz odpowiadający mu save. Stosujemy zasady 2014; wybór atrybutu, w którego save postać ma już biegłość, nie podwaja biegłości. Skilled wymaga różnych nowych pozycji i współpracuje z wyborem expertise. Linguist wymaga trzech różnych języków innych niż wybrane języki pochodzenia i rozwoju. Nieprawidłowe, brakujące i powtórzone wybory są zgłaszane przez kreator i serwer.

Premie do atrybutów naliczane są raz, a kolejne awanse zachowują zapisane wybory. Zwiększenie CON wpływa na maksimum HP wyliczane z historii poziomów. Zmiana zapisanych wyborów wymaga rozliczenia z DM-em w edytorze karty. Prowadzenie przez wybory jest wymagane do automatycznego naliczania tych nowych bonusów rozwoju; tryb własnych zasad pozostaje ręczny.

## Durable podczas odpoczynku

Podczas krótkiego odpoczynku każda wydana kość życia daje co najmniej `max(2, 2 × modyfikator CON)` HP po uwzględnieniu CON. Wyższy zwykły wynik pozostaje wyższy. Przykład: CON 18, wynik kości 1 — 8 HP zamiast 5. CON 7 i wynik 1 — 2 HP. Maksimum HP ogranicza końcowy stan zdrowia; kość zostaje wydana także wtedy, gdy część leczenia przekracza maksimum.

Dziennik zachowuje rzeczywisty wynik kości i pokazuje minimum Durable w szczegółach i formule. Nie zamieniamy wyrzuconej jedynki na fikcyjny wyższy wynik.

## Starsze karty

Jeśli feat już istniał przed konfiguracją nowych mechanik, zapisane atrybuty zostają zachowane — program nie wie, czy jego +1 wpisano wcześniej ręcznie. Kreator pokazuje tę informację i pozwala uzupełnić brakujące wybory. Jeśli premii nie było, popraw ją ręcznie w edytorze karty. Po skonfigurowaniu kolejne przeliczenia nie dodają jej drugi raz. Istniejące biegłości oraz expertise nie są obniżane; języki i narzędzia są łączone bez mnożenia wpisów.

## Weryfikacja

Testy obejmują tworzenie i awans z każdym z czterech featów, jednorazowe premie, limit atrybutu, zachowanie nietypowych istniejących statystyk, zapisy starszych kart, blokadę zmiany wcześniejszych wyborów, duplikaty biegłości/języków oraz minimalne leczenie i zużycie kości życia podczas odpoczynku.

Weryfikacja wydania: kompilacja TypeScript oraz interfejsy stołu i pracowni offline przeszły. Pozytywny wynik: 296 testów logiki/serwera, 7 scenariuszy przeglądarkowych i 3 scenariusze gotowej aplikacji Windows. Scenariusz nowego kreatora pokazuje wybory wszystkich trzech konfigurowalnych featów, a następnie tworzy postać z rzeczywistą biegłością Resilient. Podgląd zapisano jako `artifacts/08-wybory-featow.png`.

Gotowy przenośny EXE sprawdzono w dwóch niezależnych uruchomieniach. Zamknięcie drugiego nie naruszyło plików pierwszego; kompendium nadal działało, a oba launchery zakończyły się poprawnie.
