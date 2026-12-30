# Przedmioty — kontynuacja z laptopa

Baza: origin/main `dc886e4`, osobna gałąź `codex/item-engine`. Poprzedni katalog Game zawiera niezapisane prace nad featami; nie należy kopiować na niego tej wersji ani wykonywać resetu. Zestawienie braków: `demo/kuznia-srd.md`.

## Dodano

Dziewięć wariantów Ioun. Premia do biegłości jest blokiem ogólnym, dostępnym w kuźni i używanym przez wspólną funkcję proficiency: obejmuje testy, expertise, wyszkolone save, ataki i DC. Cechy wykorzystują istniejący blok scoreAdd z limitem. Magazyn zaklęć obsługuje pojemności 3 i 5, zachowuje parametry rzucającego i sprawdza przepełnienie przed wydaniem slotu. Kuźnia, ekwipunek i podgląd drużyny pokazują rzeczywistą pojemność.

Wyposażenie kamienia oznacza orbitowanie. Koszt akcji, przechwycenie i obrażenia samego kamienia nie są automatyzowane. Nie oznaczamy całej rodziny Ioun jako gotowej.

## Następne pasywne mechaniki

- Gotowe: ochrona przed Magic Missile (Brooch of Shielding).
- Gotowe: Periapt of Wound Closure — stabilizacja i podwojenie leczenia kośćmi wytrzymałości.
- Gotowe: Ring of Free Action — ograniczenia ruchu i magia powodująca restrained/paralyzed.
- Gotowe: Ring of Mind Shielding — tagowane oddziaływania mentalne, zgody, widoczność i przechowywanie duszy.
- Ioun Awareness i Sustenance potrzebują odpowiednio modelu zaskoczenia i potrzeb.
- Gotowe dla bonusów i cech katalogowych: aktywne kopie o tym samym magicItemId nie sumują swoich korzyści. Działa pierwsza aktywna kopia. Różne przedmioty (np. płaszcz ochrony i Ioun Protection) nadal łączą premie. Klątwy zachowują własny cykl życia; aktywne zdolności i pule użyć pozostają niezależne.

Dane zasad: https://5e.d20srd.org/srd/magicItems/magicItemsAToZ.htm#iounStone

## Weryfikacja etapu

448/448 testów logiki i serwera, w tym 57 scenariuszy item-rules. Sprawdzono rzeczywiste statystyki, expertise, przepełnienie magazynu bez wydania slotu, zapis kampanii i odtworzenie katalogu z bloków. Kontrola typów przechodzi. Nie wykonano jeszcze testu wizualnego kuźni po tej zmianie.

## Kolejny etap pasywnych ochron

Brooch of Shielding i Periapt of Wound Closure są dostępne w katalogu. Trzy flagi cech (magicMissileImmunity, stabilizeDying, doubleHitDieHealing) mają własne etykiety, tagi i bloki w kuźni; działają także w nowym własnym przedmiocie bez identyfikatora katalogu. Leczenie kośćmi wytrzymałości wykorzystuje teraz efektywną Kondycję, wraz z premiami ekwipunku. Stabilizacja zachodzi tylko na początku tury i nie wskrzesza zmarłych.

Testy: 455/455 testów logiki i serwera, w tym 64 scenariusze item-rules. Osobny scenariusz przeglądarkowy: tests/browser/passive-items.spec.ts.

Test kuźni w Chrome przeszedł: utworzenie własnego amuletu z trzema nowymi blokami, zapis do kompendium, przeładowanie strony i ponowne odczytanie wpisu. Build produkcyjny i kontrola typów przechodzą.

## Pierścienie swobody i osłony umysłu

Kuźnia oferuje dwa kolejne bloki cech: freeAction i mindShielding. Mechaniki nie sprawdzają nazwy własnego przedmiotu.

Swoboda ruchu usuwa koszt trudnego terenu w podglądzie i na serwerze. Nie usuwa kolców ani ich obrażeń. Stany mają pochodzenie: spell-effect / magical oznaczają magię; bez tych oznaczeń więzy i paraliż nadal działają. Nowe magiczne restrained/paralyzed/slowed są blokowane; istniejące są tłumione bez kasowania i wracają po zdjęciu pierścienia. Zaktualizowano ruch, rzuty obronne, ataki, krytyki i ataki okazyjne. Ray of Frost jest oznaczony jako magiczne spowolnienie.

Osłona umysłu wykorzystuje tagi mind-reading, lie-detection, alignment-detection, creature-type-detection oraz telepathy. Nie oznacza ogólnej odporności na psychikę, charm czy wszystkie czary divination; nie blokuje zwykłej rozmowy lub niemagicznego odczytywania emocji. Import Detect Thoughts ma tag odczytu myśli; Telepathic Bond ma tag telepatii. Pozostałe efekty wymagają właściwych tagów, a nie interpretacji ich opisu przez program. MG ma w ekwipunku sprawdzenie danego rodzaju oddziaływania.

Panel pierścienia zapisuje zgodę każdego nadawcy, widoczność samego przedmiotu i jedną duszę. Ukrycie/pokazanie kosztuje akcję, nie czyni postaci niewidzialną i kończy się po zdjęciu lub śmierci. Dusza jest przechwytywana tylko przy przejściu od żywego noszącego do śmierci; założenie pierścienia zwłokom jej nie tworzy. Zajętego pierścienia nie można nadpisać. Dusza może komunikować się z kolejnym noszącym mimo braku zgody i odejść; API pozwala na decyzję właścicielowi duszy oraz MG. Przy przekazaniu przedmiotu innej osobie decyzję można przeprowadzić przez MG. Treść rozmów i reguły wskrzeszenia pozostają fabularną decyzją stołu.

Weryfikacja: 475/475 testów, w tym 20 nowych scenariuszy pierścieni; build produkcyjny i offline. Testy obejmują rzeczywiste Hold Person, koszt slotu, obrażenia kolców, zgody nadawców, prawa właściciela duszy, zapis i odtworzenie danych.

Testy Chrome: kuźnia zapisuje oba nowe bloki, kontrolki ekwipunku przełączają widoczność i zgody oraz odtwarzają je po przeładowaniu. Poprawiono zawijanie karty przedmiotu przy rozwiniętej osłonie umysłu; test sprawdza szerokość nazwy i brak przepełnienia.

## Regeneracja HP

W Kuźni otwórz Uniwersalne → Regeneracja HP. Wybierz liczbę i jednostkę (HP lub kość) oraz odstęp w minutach. Możesz wykluczyć pochodzenie. Ioun Stone of Regeneration przywraca 15 HP co godzinę. Ring of Regeneration przywraca 1d6 HP co 10 minut. Odrastanie ma osobny licznik dla każdego urazu.

Karta pokazuje czas do kolejnego leczenia. Licznik uwzględnia rundy walki, przesunięcie czasu przez MG oraz odpoczynek danej postaci (60 lub 480 minut). Nie przesuwaj czasu ręcznie po raz drugi za ten sam odpoczynek. Zapis kampanii zachowuje częściowo odliczony czas. Zdjęcie przedmiotu lub przemiana zeruje postęp. Postać musi mieć przynajmniej 1 HP. Pominięte leczenie nie kumuluje się. Wpis w dzienniku podsumowuje odzyskane HP osobno dla każdego efektu.

## Odrastanie i odcięcie

W Kuźni w sekcji Uniwersalne dodaj **Odrastanie**. Wybierz stałą wartość lub jedną kość z dodatkiem i jednostkę czasu (minuty, godziny, dni). Przy kilku źródłach uraz pozostaje przypisany do aktywnego źródła, a przy jego braku gra wybiera pierwsze dostępne. Wzorzec Ring of Regeneration używa 1d6 + 1 dni. Własne przedmioty zapisane wcześniej wymagają dodania bloczka.

MG otwiera kartę postaci i sekcję **Urazy i odrastanie**. Może wpisać utraconą część ciała, zmienić jej nazwę lub usunąć wpis. Zmiana nazwy zachowuje termin. Czas odliczają rundy, odpoczynki i upływ czasu ustawiany przez MG. Utrata ostatniego HP, zdjęcie lub utrata dostrojenia zeruje postęp. Po powrocie do tego samego źródła gra używa poprzedniego wyniku. Na końcu znika wpis urazu i pojawia się komunikat w dzienniku.

W **Efektach po trafieniu** można ustawić warunek **Naturalne 20** oraz osobny dodatkowy rzut k20 z progiem odcięcia. Sword of Sharpness dodaje 4d6 obrażeń ciętych na naturalnym 20 i przy drugim 20 tworzy wpis do nazwania. MG decyduje o konsekwencjach dla walki i fabuły. Warunek **Tylko przeciw istotom** pomija obiekty.

## Światło i cele nieożywione

W Kuźni dodaj **Uniwersalne → Światło**. Podaj promień jasnego światła i dodatkową szerokość półmroku w stopach. Ustaw tryb stały, komendę, akcję albo akcję dodatkową. Po wyposażeniu i wymaganym dostrojeniu przełącznik pojawi się na karcie i w panelu walki. Mapa pokazuje zasięg na ziemi z uwzględnieniem wysokości. Światło nie odkrywa mgły i nie wylicza cieni ścian. W **Efektach po trafieniu** warunek **Gdy przedmiot świeci** uzależnia działanie od tego samego źródła.

Drzwi lub skrzynię dodaj jako jednostkę z KP i HP. Na karcie wybierz typ **Przedmiot / obiekt**. Bloczek **Maksimum przeciw przedmiotom** stosuje najwyższe wyniki podstawowych i dodatkowych kości tej broni. Oddzielne efekty po trafieniu i kości z czarów nadal korzystają z rzutu. Stare kopie broni wymagają dodania bloczków lub ponownego pobrania wzorca.
