# Karta postaci i szybkie akcje

Wersja 0.2 z 25 listopada 2026 dodaje działający przekrój: karta → wybór działania → rzut z bonusami → wspólny czat → zapis zasobów. Pozostaje podstawą do dalszej automatyzacji walki.

Aktualizacja 26 listopada: wdrożono [tryb walki](16-tryb-walki.md). Poniższa instrukcja opisuje również korzystanie z kart poza walką; aktualne zasady tur, celowania i skutków opisuje nowy dokument.

Kolejna aktualizacja tego dnia: [kompaktowy stół i rozszerzona karta](17-kompaktowy-stol-i-karta.md). Ten dokument opisuje bieżące filtry spellbooka, 17 przykładów zaklęć, składniki, rytuały, nazwane bonusy i drugie okno. Wybór celów działa teraz również poza walką.

## Korzystanie

1. Otwórz Karta postaci nad mapą lub ikonę postaci z lewego paska. DM przełącza wszystkie karty, gracz otrzymuje wyłącznie własne.
2. W zestawie są przykładowe Lira (Rogue 3) i Borin (Wizard 3). Wybierz Borina do sprawdzenia spellbooka. Te karty są edytowalnymi przykładami.
3. Klikaj atrybuty, umiejętności, save lub inicjatywę, aby rzucać. Przełącznik Normalnie / Advantage / Disadvantage dotyczy rzutów z karty. Bonusy i wyniki trafiają do wspólnego czatu.
4. Edytuj kartę pozwala ustawić poziom, klasę, podklasę, pochodzenie, atrybuty, biegłości i ekspertyzy, pancerz, HP, sloty i notatki. Poziom zmienia premię biegłości oraz skalowane cantripy. HP, sloty i zdolności klasowe ustawiasz ręcznie.
5. KP pokazuje podstawę, wkład DEX z ewentualnym limitem, tarczę i pozostałe modyfikatory. Broń korzysta z wybranego atrybutu; finesse bierze lepszy STR / DEX.
6. Obrażenia zadane z panelu HP najpierw zużywają tymczasowe HP. Leczenie nie przekracza maksimum. Tymczasowe HP ustawiasz jako nową wartość, nie sumę.
7. W Ekwipunku dodawaj i edytuj bronie, wyposażaj je i ustawiaj kości, bonus ataku, bonus obrażeń oraz opcjonalne dodatkowe obrażenia, np. 1d6 ognia. Gwiazdka przypina broń do szybkich akcji.
8. Spellbook zawiera wyszukiwanie, oznaczanie dostępności / przygotowania, edycję i tworzenie własnych zaklęć oraz małą bibliotekę dwunastu wpisów SRD 2014. Wybierz poziom rzucenia przed użyciem. Cantrip nie zużywa slotu. Puste sloty blokują rzucenie; plus i minus obok kropek służą do ręcznej korekty zasobu.
9. Atak bronią lub zaklęciem publikuje rzut do trafienia. Po uzgodnieniu trafienia z DM-em użyj Rzuć obrażenia w czacie lub odpowiedniego przycisku na karcie. Każdy atak ma jedno rozliczenie obrażeń. Naturalne 20 podwaja kości, zachowując stałe bonusy pojedynczo.
10. Zaklęcia z save publikują DC i umożliwiają późniejszy rzut obrażeń. Leczenie i pule kości są rzucane od razu. Sleep pokazuje pulę HP, którą rozlicza DM.
11. Ikona błyskawicy nad mapą otwiera małe okno przypiętych akcji. Wybierz postać, tryb rzutu i poziom slotu. Zarządzaj przypiętymi akcjami otwiera pełną zakładkę. Zasoby są wspólne z kartą i aktualizują się u właściciela oraz DM-a.
12. Nowa postać tworzy pustą kartę i token. DM może przypisać ją istniejącemu graczowi. Gracz tworzy postać dla siebie. Liczbę zaproszeń nadal wyznaczają dwaj uczestnicy zestawu startowego; kreator uczestników pozostaje osobnym zadaniem.

## Obecny zakres mechaniki

Gospodarz weryfikuje właściciela karty, parametry działania, przygotowanie zaklęcia i zasób. Klient przesyła identyfikator działania oraz tryb, a wynik i bonusy wylicza gospodarz. Powtórzenie tego samego identyfikatora żądania nie zużywa ponownie slotu. Rzut obrażeń zachowuje wzór z momentu ataku, nawet po zmianie wyposażenia.

Edytowanie pełnej karty i ręczne zmiany zasobów wymagają aktualnej wersji. Konflikt z drugim oknem odrzuca zapis zamiast nadpisywać nowszy stan. Przy konflikcie zamknij edycję i otwórz ją ponownie. Działania przy utracie połączenia są blokowane. Nie ma automatycznego ponawiania rzutów po powrocie połączenia.

W trybie walki formularz ma osobne mechaniczne pola kosztu, zasięgu, celów i obszaru. Atak z karty otwiera wybór celów na mapie. Gospodarz sprawdza limity, a DM zatwierdza obrażenia, leczenie i skonfigurowane stany. Koncentracja tworzy wymagane testy po obrażeniach. Mage Armor i bonus KP z Shield wymagają nadal ręcznej korekty. Biblioteka zawiera skróty działania, nie pełny zbiór zasad.

Tryb walki śledzi akcję, bonus akcję, reakcję, ruch, tury i ataki. Sneak Attack, invocations, metamagia, odpoczynki, ładunki przedmiotów i rozwój według klasy pozostają kolejnymi zadaniami. Edycja kart jest zaufanym narzędziem dla grupy: gracz może ustawiać własne statystyki i zasoby. To nie system zapobiegający oszukiwaniu.

## Następny etap

1. Powiązać cel działania z tokenem i kartą przeciwnika.
2. Dodać inicjatywę, aktywną turę i osobne zasoby akcji, bonus akcji, reakcji oraz ruchu.
3. Wprowadzić deklarację, korektę / akceptację DM-a, rozstrzygnięcie trafienia lub save i zastosowanie skutków.
4. Zachować możliwość ręcznej korekty z historią, zanim dodamy efekty i reakcje.
5. Rozszerzać zasoby klasowe, odpoczynki i koncentrację na działającym przebiegu walki.

## Weryfikacja

Testy logiki i Socket.IO obejmują m.in. biegłość, ekspertyzę, krytyki, dodatkowy typ obrażeń, wyższe sloty, progi cantripów, pule Sleep, leczenie, koncentrację, uprawnienia, konflikty edycji, ponowione żądania, błędy zapisu oraz migrację starszej kampanii. Test przeglądarkowy sprawdza wspólne karty i zasoby DM-a oraz gracza, własną broń, okno przy mapie, trwałość po odświeżeniu i układ mobilny. Próba na drugim fizycznym urządzeniu pozostaje do wykonania.
