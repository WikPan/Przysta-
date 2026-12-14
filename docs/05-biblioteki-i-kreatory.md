# Biblioteki i kreatory

## Organizacja bibliotek

Kampania korzysta z bibliotek zgodnych z wybranym pakietem zasad. W interfejsie rozdzielamy treść pakietu, własną bibliotekę użytkownika i materiały konkretnej kampanii. Wyszukiwanie może obejmować wszystkie trzy źródła z widocznym pochodzeniem każdego wyniku.

Wpis ma nazwę, stabilny identyfikator, typ, system, wersję, opis, grafikę, tagi i dane mechaniczne. Przechowuje też informację o źródle treści. Dłuższe rozważania o publikacji pozostają poza bieżącym zakresem; import i eksport powinny zachowywać oznaczenie pochodzenia.

Podstawowe czynności: utwórz, skopiuj, edytuj, wyszukaj, filtruj, przypnij, dodaj do kampanii i usuń. Usuwanie wpisu używanego przez inne obiekty pokazuje powiązania i nie pozostawia uszkodzonych odnośników.

## Wzorce i egzemplarze

Wzorzec Kobolda podpalacza określa statystyki, ataki, grafikę i zasoby. Przeciągnięcie go na mapę tworzy jednostkę, np. Kobold podpalacz 1, z własnym HP i stanem. Kolejne przeciągnięcie tworzy kolejną niezależną jednostkę.

Zmiana wzorca nie przebudowuje istniejącego spotkania automatycznie. DM może wybrać aktualizację konkretnych jednostek i obejrzeć jej podsumowanie. System zachowuje lokalne różnice albo pyta, jak je rozstrzygnąć. W pierwszej wersji dopuszczalna jest pełna kopia danych wzorca do egzemplarza; złożone scalanie zmian może poczekać.

Podobnie przedmiot w bibliotece opisuje typ przedmiotu. Przedmiot postaci ma własną liczbę ładunków, status wyposażenia i indywidualne zmiany. Efekt aktywny na postaci jest jeszcze osobnym obiektem.

## Wspólny przebieg kreatora

1. Wybrać pusty wpis, gotowy szablon albo kopię istniejącego wpisu.
2. Uzupełnić dane podstawowe i grafikę.
3. Ustawić koszt i warunki użycia, jeżeli wpis ma zdolność.
4. Wybrać cele, sposób rozliczenia i skutki z gotowych bloków.
5. Dodać skalowanie, limity, czas trwania i odnawianie.
6. Obejrzeć kartę, szybki przycisk oraz opis automatyzacji.
7. Uruchomić podgląd działania na fikcyjnych danych i zapisać.

Tryb podstawowy pokazuje najczęstsze pola. Zaawansowane ustawienia rozwija się przy potrzebie. Użytkownik nie wpisuje identyfikatorów wewnętrznych ani kodu. Opis zaklęcia pozostaje tekstem; program nie zakłada, że zrozumie dowolny opis i sam utworzy mechanikę.

## Kreator przeciwnika

### Pola pakietu D&D 2014

- Nazwa, opis dla DM-a, ilustracja oraz wygląd tokena.
- Rozmiar, typ istoty i skonfigurowane odporności.
- HP lub sposób losowania HP, KP i rodzaje ruchu.
- Atrybuty, bonusy do rzutów obronnych i umiejętności.
- Ataki, zaklęcia, pozostałe akcje, bonus akcje i reakcje.
- Zasoby, zdolności pasywne i sposób odnawiania.
- Ekwipunek i efekty początkowe.

Po zapisaniu DM przeciąga wzorzec na mapę lub dodaje określoną liczbę jednostek do spotkania. Gra może nadać im numery. Kliknięcie jednostki otwiera panel z jej własnym stanem.

Warunek odbioru: stworzenie własnego przeciwnika i trzech egzemplarzy, z których tylko jeden traci HP, a drugi zużywa zdolność.

## Kreator przedmiotu

Pola: kategoria, grafika, opis, wymagania wyposażenia, modyfikatory, składniki obrażeń, zdolności aktywowane, koszt, ładunki i odnowienie. Pakiet systemu określa dodatkowe wymagania, np. attunement.

Przykład własnego miecza: zwykły atak bronią oraz dodatkowe 1d6 ognia przy trafieniu. Oba składniki mają osobny typ i ustawienie udziału w krytyku. Wyposażenie uruchamia właściwe efekty; zdjęcie przedmiotu je usuwa. Efekt uruchamiany tylko na życzenie dostaje przełącznik lub osobną szybką akcję.

Ładunki określają bieżącą i maksymalną wartość. Odnowienie ma moment oraz formułę, np. odzyskaj 1d4 + 1 do maksimum po ukończonym długim odpoczynku. Momentem może być także świt lub zdarzenie ręczne. Nie sprowadzamy wszystkich przedmiotów do long rest.

## Kreator zaklęcia i zdolności

Pola opisu D&D: poziom, szkoła, komponenty z kosztami i zużyciem, czas rzucania, zasięg, obszar, czas działania, koncentracja i opis skalowania.

Pola wykonania: koszt zasobów, legalne cele, sposób rozliczenia, lista skutków, wyzwalacze reakcji, limity i zakres automatyzacji. Wybór poziomu slotu może zmieniać kilka parametrów według zapisanych reguł. Cantrip może skalować się według poziomu postaci.

Przykładowe gotowe sposoby rozliczenia:

- Atak przeciw obronie.
- Rzut obronny celu przeciw DC.
- Bezpośrednie leczenie lub nadanie zasobu.
- Nałożenie efektu na wybrany dozwolony cel.
- Obszar wymagający rzutu każdej objętej jednostki.
- Pula rozdzielana między cele, jak w Sleep 2014.
- Wiele oddzielnych promieni lub pocisków.
- Opis z ręcznym rozstrzygnięciem DM-a.

Szczegóły Sleep i Eldritch Blasta opisuje [osobny dokument](08-przyklady-zaklec.md).

## Tagi i gotowe efekty

Tag, np. sen, kontrola, ogień albo leczenie, służy do wyszukiwania i grupowania. Dodanie tagu nie powinno samo nadawać skutków mechanicznych.

Obok tagów kreator ma pole Efekty, gdzie wybiera się gotową definicję, np. Magiczny sen, oraz ustawia jej parametry. Efekt może automatycznie proponować tagi do wyszukiwania. Użytkownik nadal dostaje wygodny wybór z listy, a program ma jednoznaczne instrukcje.

Można oznaczyć własne zaklęcie jako sen, ale wybrać inny sposób trafiania niż w Sleep. Wtedy ponownie wykorzystuje się efekt, bez kopiowania algorytmu doboru celów tego konkretnego zaklęcia.

## Kreator mapy i spotkania

Pierwszy zakres mapy: wgranie obrazu, ustawienie skali i przesunięcia siatki, granic, obszarów terenu, stref działania, opisów oraz pozycji startowych. DM może tworzyć prostą pustą planszę. Rozbudowane układanie ścian, pomieszczeń i kafelków jest późniejszą częścią kreatora.

Spotkanie łączy scenę, listę wzorców przeciwników, ich liczbę, pozycje, początkowe efekty i notatki. Uruchomienie tworzy egzemplarze. Ponowne wykorzystanie przygotowanego spotkania nie powinno odziedziczyć ran z jego wcześniejszego rozegrania, chyba że DM świadomie wczytuje zapis trwającej walki.

## Walidacja i podgląd

- Wymagane pola i zgodność z wersją pakietu.
- Poprawne formuły kości oraz odwołania do dostępnych parametrów.
- Istniejące efekty, zasoby i grafiki.
- Ograniczenia, które zapobiegają nieskończonym łańcuchom wyzwalaczy.
- Wyraźna informacja Automatyczne, Częściowo automatyczne lub Ręczne.
- Podgląd kosztów, skutków i odmowy użycia, gdy brakuje zasobu.

Nieobsługiwany element zostaje opisany jako wymagający decyzji DM-a. Nie może po cichu znikać z rozliczenia.
