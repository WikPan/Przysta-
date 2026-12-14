# Animacje, obrażenia i obecność · 0.7.0

## Rzuty i ruch interfejsu

W prawym górnym rogu pojawia się niewielki panel rzutu. Kości mają własny prosty symbol geometryczny, krótki obrót i delikatne lądowanie. Środek każdej kości pokazuje rzeczywisty wynik otrzymany od serwera; suma wraz z modyfikatorem jest osobno. Wynik 17 + 3 = 20 nie jest prezentowany jako naturalne 20.

Przy advantage/disadvantage odrzucona kość jest przygaszona i przekreślona. Przy kilku typach kości widoczne są ich rozmiary. Jednocześnie pokazujemy najwyżej cztery kości; szczegóły wszystkich pozostają w zakładce Rzuty. Kolejne wyniki czekają w krótkiej kolejce, maksymalnie osiem powiadomień. Przycisk zamknięcia przechodzi do następnego. Przy dużej serii panel zachowuje bieżący wynik i najnowsze oczekujące; pełny dziennik pozostaje źródłem historii.

Powiadomienie znika po 3,8 sekundy. Nie blokuje mapy i przycisków pod nim; przechwytuje wyłącznie swój przycisk zamykania. Dołączenie do istniejącej sesji nie odtwarza całej starej historii. Animacja nie losuje wyników ani nie opóźnia rozstrzygania akcji.

W **Wygląd i zasady** dostępne są niezależne przełączniki animacji rzutów, pokazywania cudzych rzutów oraz subtelnych przejść interfejsu. Ustawienia są lokalne dla urządzenia. Systemowe ograniczenie animacji wyłącza obroty i przejścia, zachowując czytelne wyniki. Karty i przyciski delikatnie reagują na najechanie, a okna pojawiają się krótkim wygaszeniem bez przesuwania całego układu.

## Obrażenia

Wspólna paleta obejmuje wszystkie 13 typów: kwas, obuchowe, zimno, ogień, moc, błyskawice, nekrotyczne, kłute, truciznę, psychiczne, promieniste, cięte i grzmot. Kolory są używane w tagach i podglądach zaklęć, na kartach broni, w grupach kości i przy wynikach obrażeń. Nazwy i ikony uzupełniają kolor. Legendę można rozwinąć w ustawieniach wyglądu.

Są to własne ikony i paleta interfejsu, bez kopiowania grafik Baldur’s Gate.

## Monitor sesji

Kliknij lub najedź licznik **Przy stole** na górnym pasku. Monitor pokazuje nazwy uczestników, rolę, stan online/offline i przybliżony czas odpowiedzi. Kilka okien jednej osoby nadal daje jeden wpis. Zaproszenia i sekrety nie są przekazywane w danych monitora.

Serwer mierzy czas odpowiedzi na niewielką sondę co pięć sekund; zwracana przez klienta liczba nie jest uznawana za pomiar. Wyniki sond są wysyłane zbiorczo. Brak pomiaru oznacza brak wartości, a nie fikcyjne 0 ms. To wskaźnik połączenia, nie pomiar FPS ani jakości komputera. Stan offline opiera się na faktycznym rozłączeniu Socket.IO.

## Sprawdzony zakres materiałów

W ustawieniach znajduje się rozwijana sekcja **Zakres katalogu D&D 2014**, wyliczana z rzeczywistych danych aplikacji:

| Obszar | Stan |
|---|---|
| Klasy podstawowe | 12 |
| Podklasy PHB 2014 | 40 wpisów |
| Rasy | 9 |
| Warianty i podrasy | 11, w tym warianty człowieka |
| Featy PHB 2014 | 42 wpisy: 1 automatyczny, 8 częściowo automatycznych, 33 ręczne |
| Tasha | Wybrany Genie i Elemental Gift; brak pełnej paczki |
| Wildemount | Wybrany Echo Knight i Unleash Incarnation; brak pełnej paczki |

Katalog nazw i własnych skrótów nie oznacza wdrożenia wszystkich skutków mechanicznych. Istniejące opisy i automatyzacje zaklęć również mają osobny zakres. Ta wersja dodaje przejrzystość statusu, a nie pełny import nowych książek.

Kolejne etapy rozbudowy danych:

1. Dopracować mechaniki klas, podklas i featów używanych przez drużynę; oznaczać automatyczne, częściowe i ręczne skutki przy każdym wpisie.
2. Rozwijać paczki **Xanathar’s Guide to Everything** oraz **Tasha’s Cauldron of Everything** oddzielnie od PHB 2014. Artificer wymaga dodania nowej klasy do silnika, progresji i kreatora, a nie samego opisu.
3. Rozszerzenia rasowe przechowywać w osobnych paczkach z wersją zasad, źródłem, identyfikatorami i opisem zakresu. Nie mieszać automatycznie wariantów 2014 i 2024.
4. Importowane wpisy najpierw sprawdzać pod kątem duplikatów, wyborów na odpowiednim poziomie, zużycia zasobów i warunków działania. Sama obecność tagu nie dowodzi poprawnej obsługi reguły.

Otwarte pełne teksty można dołączać z [SRD 5.1 na CC BY 4.0](https://www.dndbeyond.com/srd). Pozostałe źródła wymagają osobnego zakresu i odpowiednich praw do danych; nie są automatycznie częścią SRD. Oficjalne spisy rozszerzeń: [Tasha](https://www.dndbeyond.com/sources/dnd/tcoe), [Xanathar](https://www.dndbeyond.com/sources/dnd/xgte), [zestaw rozszerzeń i Monsters of the Multiverse](https://marketplace.dndbeyond.com/category/rules-expansion-gift-set).

## Weryfikacja wydania

Kompilacja TypeScript oraz interfejsy stołu i pracowni offline przeszły. Pozytywny wynik: 284 testy logiki i serwera, 12 różnych scenariuszy przeglądarkowych oraz 3 scenariusze gotowej aplikacji Windows. Nowe scenariusze sprawdzają zgodność pojedynczych kości z serwerem, kolejkę, ograniczenie ruchu, wyłączanie animacji, 13 różnych kolorów oraz dołączenie i rozłączenie osobnej sesji gracza. Podglądy znajdują się w `artifacts/07-minimalny-rzut.png` i `artifacts/07-monitor-polaczen.png`.

Gotowy przenośny EXE sprawdzono w dwóch niezależnych uruchomieniach. Zamknięcie drugiego nie naruszyło plików pierwszego; kompendium nadal się otwierało, a oba procesy i launchery zakończyły się poprawnie.
