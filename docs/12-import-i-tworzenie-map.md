# Import i tworzenie map

## Zakres pierwszej wersji

Najpierw obsługujemy mapy przygotowane w zewnętrznych narzędziach: import obrazu, dopasowanie siatki, ustawienie skali i rozmieszczanie tokenów. Własny prosty kreator wykorzysta później ten sam renderer i model sceny.

Import działa lokalnie. Przygotowana mapa jest zapisywana u gospodarza i przesyłana uprawnionym graczom. Zewnętrzny edytor nie musi działać podczas sesji.

## Narzędzia do przygotowywania map

| Narzędzie | Zastosowanie | Początkowa współpraca z aplikacją |
| --- | --- | --- |
| Dungeon Scrawl | Szybkie rysowanie lochów i prostych map do sesji | Eksport obrazu, potem import i kalibracja |
| Tiled | Budowanie map z kafelków i warstw | Eksport obrazu; import strukturalny rozważymy osobno |
| Dowolny edytor grafiki | Własne mapy i poprawki istniejących obrazów | Import PNG, JPEG lub WebP |

Dungeon Scrawl udostępnia darmowe podstawowe tworzenie i eksport map. Oficjalny poradnik opisuje eksport PNG do VTT. Funkcje zaawansowane mają oddzielny zakres. [Dungeon Scrawl](https://www.dungeonscrawl.com/), [poradnik eksportu](https://blog.dungeonscrawl.com/design-a-dungeon-map-in-under-10-minutes).

Tiled jest darmowym edytorem o otwartym kodzie, obsługującym warstwy kafelków i obiektów. Może eksportować mapę jako obraz. [Tiled](https://www.mapeditor.org/), [eksport obrazu](https://docs.mapeditor.org/en/latest/manual/export-image/).

Na początek korzystamy z eksportowanych plików. Wbudowanie całego zewnętrznego edytora lub synchronizacja jego projektu na żywo to odrębna integracja. Format projektu .ds i pliki projektu Tiled nie są zwykłym obrazem; ich natywna obsługa nie jest wymagana do pierwszej wersji.

## Import obrazu krok po kroku

1. DM wybiera lokalny PNG, JPEG lub WebP.
2. Aplikacja pokazuje wymiary, rozmiar pliku oraz podgląd.
3. DM wybiera mapę z narysowaną siatką albo bez niej.
4. Ustawia rozmiar komórki w pikselach obrazu i położenie początku siatki.
5. Ustala, ile jednostek świata odpowiada komórce, np. 5 stóp dla wybranej sceny D&D.
6. Sprawdza dopasowanie tokena i pomiar odległości.
7. Zapisuje scenę. Następne otwarcie pamięta kalibrację.

Siatka może pojawić się od razu z ustawieniami domyślnymi. Poprawna skala konkretnej mapy wymaga jej danych albo kalibracji DM-a. Zwykły obraz nie musi zawierać informacji, ile stóp oznacza kratka.

## Wygodna kalibracja

Proponowany tryb: wskazać dwa punkty na obrazie i podać liczbę odstępów siatki między nimi. Program oblicza wielkość komórki. Dodatkowo można przeciągnąć początek siatki, wpisać liczbę kolumn albo podać znany rozmiar mapy.

Przykład: pięć pełnych odstępów zajmuje 250 pikseli obrazu. Komórka ma 50 pikseli. Jeśli odpowiada 5 stopom, mapa ma przelicznik 10 pikseli źródłowych na stopę. Przybliżenie widoku tego przelicznika nie zmienia.

Zaznaczenie sześciu linii oznacza pięć odstępów, a nie sześć kratek. Interfejs pokazuje podział w podglądzie, aby łatwo wychwycić taki błąd.

Jeśli siatka jest już częścią obrazka, można ukryć naszą warstwę linii i nadal korzystać z jej współrzędnych do ruchu i pomiarów. Wyłączanie nakładki nie usuwa skali ani przyciągania.

Mapa zeskanowana pod kątem może wymagać obrotu lub poprawy w edytorze obrazu. Pierwszy importer obsługuje regularną siatkę; automatyczne prostowanie perspektywy pozostaje poza początkowym zakresem.

## Trzy różne rodzaje skalowania

- Zoom kamery zmienia tylko widok konkretnego uczestnika.
- Kalibracja siatki określa relację obrazu do jednostek świata.
- Zmiana rozdzielczości pliku tworzy lżejszy obraz i wymaga zachowania proporcji oraz przeliczenia kalibracji.

Zmiana zoomu nie wpływa na zasięg zaklęcia. Zmniejszenie pliku nie powinno bez ostrzeżenia zmieniać wielkości świata. Aplikacja może przygotować kopię zoptymalizowaną, zachowując zapis kalibracji.

## Obrazy i wydajność

Sprawdzamy rozmiar pliku oraz wymiary po rozkodowaniu. Obraz 4096 × 4096 w prostym buforze RGBA z czterema bajtami na piksel zajmuje 64 MiB; to obliczenie samego bufora, bez pozostałych kosztów renderera i przeglądarki. Mały JPEG może więc nadal wymagać dużej ilości pamięci.

Importer sprawdza limity urządzenia i proponuje mniejszą kopię, jeżeli obraz jest zbyt duży. Nie polegamy na jednym stałym limicie tekstury dla wszystkich komputerów. Większe mapy można w przyszłości dzielić na fragmenty i doczytywać potrzebne części.

Na początku używamy statycznych obrazów. Materiały są buforowane u klienta; ruch tokena nie wysyła ich ponownie. Importuje DM, a gracz dostaje tylko zasoby upublicznione w jego scenie.

## Własny kreator szybkich plansz

Pierwszy własny kreator powinien pozwalać przygotować miejsce walki podczas sesji:

- Pusta plansza z siatką i kolorem tła.
- Prostokątne lub wielokątne obszary pomieszczeń i terenu.
- Linie i proste obiekty jako wizualne ściany, drzwi lub przeszkody.
- Stemple przedmiotów, np. skrzynie, drzewa i kamienie.
- Przesuwanie, obrót, skalowanie, kolejność warstw i usuwanie.
- Cofnij i ponów dla operacji edycji.
- Warstwa DM-a oraz jawne oznaczenia dla graczy.

Wizualna ściana początkowo nie wyznacza automatycznie widoczności ani osłony. DM nadal podejmuje tę decyzję. Zaznaczony obszar trudnego terenu ma już osobne dane mechaniczne.

Kolejne rozszerzenie to paleta kafelków i malowanie nimi planszy. Model sceny powinien umożliwiać dodanie takich warstw, ale pierwszy prototyp nadal potrzebuje tylko jednego obrazu i tokenów.

## Grafiki do prototypu i kreatora

Do sprawdzenia interakcji wystarczą neutralne kształty i własny obraz. Jako przykładowy zestaw kafelków można później wykorzystać Tiny Dungeon od Kenney, oznaczony na stronie jako CC0. Styl graficzny pakietu jest propozycją testową, a nie ustaloną estetyką całej aplikacji. [Tiny Dungeon](https://kenney.nl/assets/tiny-dungeon).

Przy dołączaniu zestawu zachowujemy jego nazwę i informację o źródle. Zewnętrzny zestaw grafik oraz kod samego edytora są osobnymi elementami integracji.

## Dane sceny potrzebne do importu

- Identyfikator i wersja sceny.
- Identyfikator obrazu, jego wymiary i zastosowana transformacja.
- Rodzaj siatki, rozmiar komórki i punkt początkowy.
- Jednostka świata i odległość na komórkę.
- Granice planszy, tokeny, strefy i oznaczenia.
- Widoczność warstw oraz uprawnienia.

Własny eksport sceny może później przenosić obraz razem z tymi danymi. Ponowny import takiego zestawu pozwoli pominąć kalibrację. Przy zwykłym obrazie aplikacja nie będzie zgadywać nieistniejących metadanych.

## Kolejność wdrażania

1. Wyświetlenie dostarczonego obrazu, siatki i tokena w PixiJS.
2. Import lokalnego pliku i formularz kalibracji.
3. Zapis sceny, dystrybucja plików i cache.
4. Proste strefy, znaczniki i warstwa DM-a.
5. Kreator pustej planszy z kształtami oraz stemplami.
6. Kafelki, bogatsze zestawy grafik i ewentualne importy natywnych formatów.
