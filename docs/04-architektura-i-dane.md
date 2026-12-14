# Architektura i dane

## Gospodarz sesji

Wybrany kierunek do prototypu: jeden autorytatywny serwer uruchamiany na komputerze gospodarza i interfejs dostępny w przeglądarce. Późniejsza aplikacja gospodarza może opakować ten sam serwer i klienta w Electron. Najpierw sprawdzamy wariant na dwóch komputerach.

Gospodarz przechowuje kampanię, rozstrzyga uprawnienia, losuje autorytatywne wyniki i zatwierdza zmiany. Klienci wysyłają zamiary, np. wykonanie zdolności lub przesunięcie tokena. Wyświetlają wyniki zatwierdzone przez gospodarza. Host techniczny i rola DM-a mogą być w przyszłości rozdzielone; początkowo obsługuje je jedna osoba.

### Zestaw technologii do pierwszej implementacji

| Część | Wybór do prototypu i dalszego rozwoju | Powód |
| --- | --- | --- |
| Klient i wspólne definicje | TypeScript | Jeden język dla danych, komunikatów i interfejsu |
| Serwer | Node.js i Fastify; obecny prototyp na Node.js 22.20.0 | Lokalny proces, pliki, interfejs i obsługa kampanii |
| Aktualizacje sesji | Socket.IO po obu stronach, transport WebSocket gdy dostępny | Zdarzenia, potwierdzenia i ponowne łączenie |
| Mapa prototypu | PixiJS 8, początkowo WebGL | Rysowanie 2D na GPU, tokeny, obszary i późniejsza rozbudowa |
| Formularze i panele | React, TypeScript, CSS i Vite | Karty, biblioteki, kreatory i budowanie klienta |
| Zapis prototypu | Mały plik stanu z bezpieczną podmianą | Ograniczony zakres pierwszej próby |
| Zapis kampanii | SQLite i better-sqlite3 | Lokalny zapis i transakcje, obrazy jako osobne pliki |
| Losowanie | node:crypto randomInt u gospodarza | Jeden autorytatywny wynik każdego rzutu |
| Walidacja danych | Zod | Sprawdzanie komunikatów i własnej treści podczas działania |

Wersje zależności prototypu przypina package-lock.json. Pierwsze uruchomienie wykorzystuje obecne lokalne środowisko Node.js 22.20.0 bez zmiany instalacji systemowej. Szczegóły wyboru, źródła i koszty alternatyw zawiera dokument [Wybór technologii](11-wybor-technologii.md). Socket.IO ma własny protokół i wymaga swojego klienta; wbudowany klient WebSocket nie zastępuje go bezpośrednio.

PixiJS zastępuje wcześniejszy pomysł ręcznego rysowania w Canvas 2D. W prototypie używamy tylko tła, siatki i tokenów; wybór renderera nie wymaga od razu rozbudowanego kreatora. Animacje kości i efekty graficzne dołączą później.

## Podział odpowiedzialności

### Wspólny silnik

- Uczestnicy, uprawnienia, kampanie, sceny, tokeny i pliki.
- Zasoby o nazwach nadawanych przez pakiet.
- Zdarzenia, kolejność rozliczeń, modyfikatory i efekty.
- Polecenia, zatwierdzenia, historia, zapis i synchronizacja.
- Podstawowe możliwości rzutów i rozszerzalny sposób ich interpretacji.

### Pakiet systemu

- Pola i układ karty, rodzaje jednostek oraz walidacja danych.
- Sposób obliczania obron, bonusów i wyników.
- Dostępne działania, przebieg tury i zasady reakcji.
- Reguły ruchu, odpoczynku, odnawiania i kumulowania efektów.
- Własne sposoby rozliczania zdolności, np. pula HP dla Sleep.

### Biblioteki treści

Przechowują konkretne wzorce korzystające z pakietu: przeciwników, przedmioty, zaklęcia i gotowe efekty. Własna treść kampanii może rozszerzać bibliotekę. Zmiana wpisu nie zmienia automatycznie wszystkich już utworzonych egzemplarzy.

## Podstawowe obiekty

| Obiekt | Znaczenie |
| --- | --- |
| Kampania | Wybrany system i wersja, ustawienia, uczestnicy oraz sceny |
| Scena | Mapa, skala, siatka, strefy i tokeny |
| Uczestnik | Tożsamość w kampanii, rola i przypisania |
| Jednostka | Konkretna postać, przeciwnik lub inny podmiot ze stanem |
| Token | Reprezentacja jednostki na mapie, pozycja, rozmiar i widoczność |
| Wzorzec biblioteki | Dane, z których można utworzyć egzemplarz |
| Przedmiot jednostki | Egzemplarz z wyposażeniem, ładunkami i własnymi zmianami |
| Zdolność | Koszt, cele, sposób rozliczenia i lista skutków |
| Efekt aktywny | Stan na jednostce ze źródłem i warunkami zakończenia |
| Modyfikator | Zmiana wartości albo zachowania określonej zdolności |
| Polecenie | Zamiar uczestnika, podlegający walidacji |
| Zdarzenie | Zatwierdzony fakt potrzebny do dalszego rozliczenia i historii |

Token i jednostka mają oddzielne identyfikatory. Jeden wzorzec może utworzyć wiele jednostek. Usunięcie reprezentacji z mapy nie powinno bez pytania usuwać postaci z kampanii.

## Wersje i zgodność

Pakiet ma identyfikator, wersję, wersję formatu danych i wymagania wobec aplikacji. Kampania przypina konkretną wersję. Migracja tworzy kopię zapasową i jest osobną operacją.

Wpisy biblioteki mają stabilne identyfikatory oraz wersje. Egzemplarz pamięta użyty wzorzec i jego wersję, a także lokalne zmiany. Import nie powinien nadpisywać istniejącej treści tylko dlatego, że nazwa jest taka sama.

Uniwersalność sprawdzamy małym fikcyjnym pakietem testowym z pulą kości i zasobem o innej nazwie niż HP. To sprawdzenie granic silnika; pełny drugi system pozostaje dalszym etapem.

## Zatwierdzanie i zapis

Polecenie ma unikatowy identyfikator, nadawcę ustalonego przez sesję, obiekt docelowy i oczekiwaną rewizję. Gospodarz sprawdza uprawnienia oraz aktualne warunki. Zwraca zatwierdzone zdarzenia albo powód odrzucenia.

Powtórne dostarczenie polecenia nie powoduje ponownego zużycia slotu ani obrażeń. Podczas wyboru reakcji lub celu akcja ma stan oczekujący i pilnuje zarezerwowanych zasobów. Ostateczne koszty zależą od zasad danego rozliczenia.

Zapis świata oraz jego zatwierdzone skutki muszą pozostać spójne. Początkowo wystarczy bieżący stan i czytelna historia. Pełne odtwarzanie całej kampanii ze zdarzeń nie jest warunkiem startu. Cofnięcie zapisuje korektę i zależności, zamiast usuwać fakt, że wykonano wcześniejszy rzut.

## Prywatne dane i zasoby graficzne

- Uprawnienia sprawdza gospodarz przy każdym poleceniu oraz wysyłaniu stanu.
- Klient gracza nie otrzymuje ukrytych notatek, KP, HP ani tokenów, do których nie ma dostępu.
- Plik obrazu ukrytej jednostki również wymaga dostępu. Ukrycie samej ikony w interfejsie nie wystarcza.
- Podglądy ruchu respektują widoczność jednostek.
- Zaproszenie przypisuje uczestnika i rolę po stronie serwera; klient nie wybiera samodzielnie uprawnień.
- Importowane dane i formuły podlegają walidacji. Pierwszy kreator korzysta z ograniczonych bloków, bez wykonywania dowolnego kodu z biblioteki.

Grafiki mają identyfikator lub skrót zawartości i są pobierane tylko przy potrzebie. Komunikaty ruchu nie zawierają obrazu mapy. Przy udostępnianiu treści trzeba określić, które pliki stają się widoczne dla uczestników.

## Przyszły układ kodu

Propozycja katalogów po rozpoczęciu implementacji: client, server, shared oraz system-packs. Wspólne definicje opisują komunikaty i podstawowe obiekty. Pakiet dnd5e-2014 dostarcza mechaniki D&D. Zasoby kampanii i zapisy oddzielamy od kodu aplikacji.

Ten podział wprowadzamy w minimalnej postaci. Pierwszy prototyp nie wymaga gotowego sklepu rozszerzeń, menedżera aktualizacji ani pełnego API dla autorów zewnętrznych pakietów.
