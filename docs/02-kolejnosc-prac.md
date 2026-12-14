# Kolejność prac

## Zależności między etapami

Kolejność: wspólna mapa → własność i zapis → podstawowy model danych → karta i biblioteki → prosta walka → efekty i reakcje → kreatory zaawansowane → pełna próbna sesja.

Każdy etap kończy się działającym scenariuszem. Jeśli warunki odbioru nie są spełnione, najpierw usuwamy problem, którego dotyczą. Rozbudowane modele danych pozostają propozycją do sprawdzenia w małych przekrojach funkcjonalnych.

## Etap 0 Ustalenia przed implementacją

- [ ] Potwierdzić systemy operacyjne i przeglądarki dwóch urządzeń.
- [ ] Ustalić, kto uruchamia gospodarza.
- [ ] Przygotować środowisko wybranego zestawu z dokumentu [Wybór technologii](11-wybor-technologii.md).
- [ ] Przygotować własny mały obraz testowy mapy i neutralny token.
- [ ] Przyjąć kryteria prototypu oraz sposób zapisywania wyników pomiaru.

Warunek zakończenia: da się opisać jednym zdaniem, co uruchomi gospodarz, co otworzy gracz i jak sprawdzimy wspólny ruch.

## Etap 1 Mapa na dwóch komputerach

- [ ] Uruchomić serwer sesji i stronę klienta.
- [ ] Wyświetlić mapę, siatkę i token w jednym układzie współrzędnych świata.
- [ ] Użyć PixiJS do mapy oraz Socket.IO do synchronizacji zgodnie z wyborem technicznym.
- [ ] Przesyłać podgląd przeciągania oraz zatwierdzoną pozycję.
- [ ] Rozdzielić własny zoom i przesunięcie kamery od wspólnej pozycji tokena.
- [ ] Połączyć dwa komputery w LAN.
- [ ] Obsłużyć ponowne połączenie i aktualny stan początkowy.

Warunek zakończenia: drugi komputer widzi ruch, po odświeżeniu pozycja jest zgodna, a ruch działa również przy różnym zoomie. Szczegóły w [planie prototypu](03-prototyp-dwa-komputery.md).

## Etap 2 Własność i trwałość sesji

- [ ] Dodać rolę DM-a, rolę gracza i przypisanie tokena.
- [ ] Weryfikować uprawnienia po stronie gospodarza.
- [ ] Zachować minimalny zapis mapy i pozycji na dysku.
- [ ] Przywrócić stan po ponownym uruchomieniu gospodarza.
- [ ] Sprawdzić utratę połączenia podczas przeciągania.
- [ ] Sprawdzić połączenie zdalne przez wybrany VPN.

Warunek zakończenia: gracz nie przesuwa cudzych jednostek, a restart nie gubi zatwierdzonej pozycji. Ten etap zamyka eksperyment sieciowy.

## Etap 3 Pierwszy pakiet i model treści

- [ ] Wprowadzić identyfikator i wersję pakietu D&D 2014.
- [ ] Rozdzielić wzorzec przeciwnika od jego egzemplarza na mapie.
- [ ] Zdefiniować podstawy zasobów, zdolności, efektów i modyfikatorów.
- [ ] Wprowadzić stabilne identyfikatory wpisów i odnośniki między nimi.
- [ ] Przygotować własną testową jednostkę, broń i prosty atak.
- [ ] Zapisać mały przykład alternatywnego rzutu pulą kości jako sprawdzenie projektu interfejsu pakietu.

Warunek zakończenia: dwie jednostki jednego wzorca mają niezależny stan, a wspólna mapa nie wymaga wiedzy o KP ani slotach.

## Etap 4 Karta i podstawowa biblioteka

- [ ] Pokazać HP, tymczasowe HP, obrony, szybkość i źródła bonusów.
- [ ] Dodać zasoby klasowe oraz sloty według poziomów.
- [ ] Dodać listę wpisów, wyszukiwanie, kopię i ręczne tworzenie.
- [ ] Dodać wyposażanie przedmiotów oraz szybkie akcje.
- [ ] Dodać panel jednostki DM-a otwierany z tokena.
- [ ] Dodać panel zdolności klasy i podklasy ze wspólnymi zasobami oraz przypinaniem skrótów.
- [ ] Dodać czat uczestników i widoczną historię zdarzeń z zakresem odbiorców.
- [ ] Dodać prywatne i udostępnione notatki.

Warunek zakończenia: gracz wykonuje ulubiony atak bez otwierania pełnej biblioteki, a DM szybko przełącza jednostki.

## Etap 5 Prosta walka

- [ ] Inicjatywa, aktywna tura i jawne przechodzenie do kolejnej jednostki.
- [ ] Osobne akcja, bonus akcja, reakcja i ruch.
- [ ] Atak przeciw KP, trzy tryby rzutu, krytyki i obrażenia według pakietu.
- [ ] Rzut obronny przeciw DC.
- [ ] Deklaracja, decyzja DM-a, wynik i zastosowanie skutków.
- [ ] Kontrolowane cofnięcie pomyłki z historią.
- [ ] Publikowanie kart rzutów i rozliczeń w czacie bez ponownego wykonywania akcji.

Warunek zakończenia: mała walka własnych testowych jednostek działa od inicjatywy do zakończenia, bez ręcznego odejmowania HP.

## Etap 6 Efekty i reakcje

- [ ] Efekty na początku i końcu właściwej tury.
- [ ] Koncentracja po obrażeniach, z ustawieniami kampanii.
- [ ] Efekty ze źródłem, czasem trwania i warunkiem zakończenia.
- [ ] Extra Attack i osobna akcja z Haste.
- [ ] Kolejka reakcji z pominięciem i rozliczeniem zasobu.
- [ ] Ruch po trudnym terenie i przez skonfigurowane strefy.
- [ ] Odpoczynek i odnawianie zasobów z ewentualnym rzutem.
- [ ] Kontekstowe przypomnienia i działania wynikające z aktywnego efektu.

Warunek zakończenia: program pamięta o wymaganym rzucie, reakcja może zmienić wynik przed skutkami, a utrata efektu usuwa właściwe modyfikatory.

## Etap 7 Kreatory i trudniejsze przykłady

- [ ] Kreator zaklęć oparty na gotowych sposobach rozliczania.
- [ ] Sleep 2014 jako próba puli HP i nakładania efektu.
- [ ] Eldritch Blast jako próba wielu promieni i modyfikatorów.
- [ ] Hex, Sneak Attack i Arcane Recovery jako próby przenoszenia efektu, dodatkowych obrażeń i decyzji po odpoczynku.
- [ ] Kreator przedmiotów z typami obrażeń i ładunkami.
- [ ] Kreator przeciwnika z tokenem i przeciąganiem na mapę.
- [ ] Przygotowywanie map, stref i zapisanych spotkań.
- [ ] Import i eksport własnych bibliotek z walidacją wersji.

Warunek zakończenia: DM tworzy użyteczny wpis formularzem, bez edytowania kodu, i widzi zakres jego automatyzacji.

## Etap 8 Próba z grupą

- [ ] Rozegrać przygotowaną krótką walkę i fragment eksploracji.
- [ ] Zmierzyć czas tur, liczbę zatwierdzeń i potrzebę ręcznych korekt.
- [ ] Sprawdzić zapis, przerwę i powrót całej grupy.
- [ ] Zebrać problemy z czytelnością, wydajnością i brakującymi mechanikami.
- [ ] Ustalić kolejne priorytety na podstawie tej sesji.

Warunek zakończenia: grupa potrafi poprowadzić krótki scenariusz, a znalezione problemy mają priorytet i możliwy do odtworzenia przykład.
