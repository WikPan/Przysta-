# Wybór technologii

## Kierunek do pierwszej implementacji

Przyjmujemy TypeScript jako główny język, React do interfejsu, PixiJS do mapy, Node.js do gospodarza oraz Socket.IO do synchronizacji. Kampania docelowo korzysta z SQLite, a rzuty z wbudowanego generatora node:crypto. Ten zestaw wybieramy dla naszego stołu 2D z dużą liczbą formularzy i rozszerzalnymi mechanikami.

To kierunek projektowy z 25 listopada 2026. Pierwszy prototyp mapy i sieci jest już zaimplementowany. Zweryfikowano go na lokalnym Node.js 22.20.0; przyjęty wcześniej Node.js 24 pozostaje opcją do osobnego sprawdzenia. Instrukcja i zakres działającej części znajdują się w dokumencie [Uruchamianie prototypu](14-uruchamianie-prototypu.md).

## Elementy zestawu

| Element | Wybór | Odpowiedzialność |
| --- | --- | --- |
| Język | TypeScript | Klient, gospodarz, reguły i wspólne dane |
| Interfejs | React oraz CSS | Karty, szybkie akcje, biblioteki i kreatory |
| Budowanie klienta | Vite | Środowisko pracy i gotowe pliki interfejsu |
| Mapa | PixiJS 8, początkowo WebGL | Tło, kamera, siatka, tokeny, obszary i rysowanie |
| Gospodarz | Node.js i Fastify; prototyp sprawdzony na 22.20.0 | Stan sesji, pliki i obsługa żądań |
| Synchronizacja | Socket.IO oraz socket.io-client | Zdarzenia, potwierdzenia i ponowne łączenie |
| Walidacja | Zod | Sprawdzanie komunikatów, importu i definicji treści |
| Trwały zapis kampanii | SQLite przez better-sqlite3 | Transakcje, obiekty i historia |
| Losowanie | node:crypto randomInt | Autorytatywne wyniki kości |
| Zależności projektu | npm i plik blokady wersji | Jeden pakiet prototypu; rozdzielenie na workspaces przy dalszym rozwoju |
| Późniejsze opakowanie desktopowe | Electron dla gospodarza | Instalator i uruchamianie sesji z własnego okna |

React składa interfejs z komponentów i obsługuje zdarzenia użytkownika. Vite buduje klienta do plików, które można udostępniać lokalnie. [React](https://react.dev/learn), [Vite](https://vite.dev/guide/).

PixiJS udostępnia rysowanie sprite’ów i geometrii przez WebGL lub WebGPU. W pierwszej konfiguracji wybieramy WebGL i sprawdzamy faktyczne działanie na urządzeniach grupy. React obsługuje panele, a oddzielna scena PixiJS pozycje i animacje mapy. [PixiJS](https://pixijs.com/), [wskazówki wydajności](https://pixijs.com/8.x/guides/concepts/performance-tips).

Fastify obsługuje część HTTP. Socket.IO podłączamy do tego samego serwera gospodarza. Zod sprawdza dane również podczas działania; same typy TypeScript nie sprawdzają wiadomości przychodzących z sieci. [Fastify](https://fastify.dev/docs/latest/), [Zod](https://zod.dev/).

Wersje obecnego prototypu są zapisane w package-lock.json. SQLite dołączy przed rozbudową pełnej kampanii. better-sqlite3 ma moduł natywny i wymaga sprawdzenia zgodności z systemem oraz runtime. Biblioteka udostępnia gotowe pliki dla głównych platform i architektur. [better-sqlite3](https://github.com/WiseLibs/better-sqlite3).

## Dlaczego ten język

Projekt łączy dużą liczbę formularzy z interaktywną mapą i synchronizacją kilku uczestników. TypeScript pozwala współdzielić definicje danych i mechanik między klientem a gospodarzem. Ułatwia również zmiany podczas wspólnego projektowania, kiedy modele zaklęć i efektów będą ewoluować.

Odczyt i wykonanie TypeScript w aplikacji odbywa się przez jego przetworzenie do JavaScript. Wydajność zależy od implementacji, renderowania, rozmiaru zasobów i komunikacji. Wybór języka nie gwarantuje płynności ani konkretnego czasu odpowiedzi.

### Rozważone alternatywy

Poniższa tabela jest oceną dopasowania do naszego projektu, a nie rankingiem wyników pomiarów.

| Opcja | Kiedy warto ją rozważyć | Ocena dla pierwszej wersji |
| --- | --- | --- |
| TypeScript i renderer 2D | Interfejs, rozbudowane kreatory, klient przeglądarkowy | Wybrany główny kierunek |
| C# i .NET | Gospodarz z rozbudowaną logiką lub preferencja ekosystemu .NET | Sensowna alternatywa; dla naszego klienta potrzebny byłby także stos interfejsu |
| Rust lub C++ | Zmierzone, kosztowne obliczenia albo specyficzne wymagania natywne | Możliwy późniejszy moduł; na początku zwiększa koszt integracji |
| Godot lub Unity | Większy nacisk na sceny gry, symulację i efekty przestrzenne | Do ponownej oceny przy zmianie charakteru produktu; obecnie dominują mapa 2D i formularze |
| Python | Narzędzia pomocnicze, przetwarzanie i import danych | Może wspierać projekt; główna aplikacja pozostaje w jednym ekosystemie |

Wykorzystanie Rust lub C++ może mieć sens dla wybranego zadania po profilowaniu. Nie planujemy przepisywania całej aplikacji w odpowiedzi na problem, którego jeszcze nie zmierzyliśmy.

## Wydajność mapy

1. React nie otrzymuje aktualizacji całej karty przy każdej klatce przesuwanego tokena. Ruch i kamera mają własny cykl w rendererze.
2. Mapa pobiera obrazy raz i ponownie wykorzystuje tekstury. Podgląd ruchu zawiera współrzędne oraz identyfikatory.
3. Rysujemy prostą scenę, ograniczamy rozdzielczość renderowania do potrzeb urządzenia i mierzymy liczbę klatek.
4. Podczas przeciągania wysyłamy ograniczoną liczbę próbek. Klienci płynnie odtwarzają podgląd między aktualizacjami.
5. Grafiki oceniamy według wymiarów w pikselach oraz zużycia pamięci, a nie tylko wielkości pliku.
6. Długie importy i kosztowne przetwarzanie nie mogą blokować pętli serwera. W razie potrzeby dostają osobny proces lub worker.

Próg wydajności i obciążenie testowe opisuje [plan prototypu](03-prototyp-dwa-komputery.md). Pierwszy pomiar musi rozdzielić czas rysowania, opóźnienie sieci i czas wczytywania zasobów.

## Synchronizacja przez Socket.IO

Socket.IO daje mechanizmy ponownego łączenia, potwierdzeń i rozsyłania zdarzeń. Ma własny protokół i korzysta z WebSocket, gdy jest dostępny; może użyć innych transportów. Wymaga odpowiedniego klienta, a nie dowolnego klienta surowego WebSocket. [Wprowadzenie](https://socket.io/docs/v4/).

Wybór zmienia wcześniejszą propozycję użycia biblioteki ws. W zamian za dodatkową warstwę dostajemy gotową obsługę części problemów połączenia. Ocena, że jest to korzystne dla małej grupy i tempa implementacji, jest decyzją projektową. Potwierdzimy ją próbą.

Nadal samodzielnie implementujemy własność, rewizje, zapis i ochronę przed podwójnym rozliczeniem. Domyślne gwarancje biblioteki nie oznaczają, że każdy utracony komunikat świata zostanie odzyskany. [Gwarancje dostarczania](https://socket.io/docs/v4/delivery-guarantees).

Podglądy ruchu są ulotne. Polecenia świata mają unikatowe identyfikatory i potwierdzenie. Przy utracie połączenia blokujemy nowe polecenia zamiast buforować je do bezwarunkowego wykonania później. Po odzyskaniu połączenia najpierw pobieramy dozwolony aktualny stan.

## Losowanie kości

Do podstawowego losowania nie potrzebujemy zewnętrznej biblioteki. Node.js ma funkcję crypto.randomInt, która zwraca liczbę całkowitą z podanego zakresu i unika błędu wynikającego z prostego użycia reszty z dzielenia. Dla k20 zakres obejmuje 1 i wyklucza 21. [Dokumentacja generatora](https://nodejs.org/api/crypto.html#cryptorandomintmin-max-callback).

Na tej podstawie tworzymy mały moduł rzutów:

- Rzut pojedynczą kością oraz zestawem kości.
- Modyfikatory i rozpisanie składników wyniku.
- Dwa wyniki k20 z wyborem odpowiedniego według pakietu.
- Obrażenia rozdzielone na typy i źródła.
- Rzuty puli kości, gdy wymaga ich przyszły pakiet.
- Stabilny identyfikator rzutu i zapis wyniku.

Zewnętrzny parser notacji można dodać, jeśli potrzebujemy szerokiego języka wpisywania rzutów. Pierwsza wersja obsługuje ograniczone formuły, np. 2d6 + 3. Formuły nie wykonują dowolnego kodu. Liczba kości i rozmiar wyrażeń mają limity.

Wynik powstaje raz u gospodarza. Animacja na każdym komputerze pokazuje zapisany rezultat. W testach podmieniamy źródło losowości na kontrolowane wyniki, aby sprawdzać reguły bez losowo zawodnych testów.

## Zapis i pakowanie aplikacji

Pierwsza próba zapisuje mały stan plikowy. Przed rozbudową kampanii wprowadzamy SQLite z transakcjami. Grafiki pozostają osobnymi plikami powiązanymi z bazą. Pozycje podglądu nie powodują ciągłego trwałego zapisu.

Pierwszy gospodarz uruchamia lokalny proces, gracze otwierają jego adres w przeglądarce. Wszystkie potrzebne skrypty, style i grafiki są udostępniane lokalnie; działanie sesji w LAN nie zależy od publicznego CDN.

Przy przygotowaniu instalatora wybieramy Electron jako zgodne z tym kierunkiem opakowanie gospodarza. Electron ma własny model procesów i runtime, więc sprawdzimy osobno zgodność modułów natywnych. Renderer pozostaje odseparowany od uprawnień serwera. [Model procesów Electron](https://www.electronjs.org/docs/latest/tutorial/process-model).

Opakowanie desktopowe powstaje po działającym prototypie. Gracze nie muszą instalować tego samego dużego pakietu, jeśli pozostają przy przeglądarce.

## Kolejność użycia technologii

1. TypeScript, React, Vite, PixiJS, Node.js, Fastify i Socket.IO do pierwszej wspólnej mapy.
2. Walidacja Zod i własność tokenów od początku przyjmowania poleceń sieciowych.
3. Minimalny zapis plikowy oraz ponowne połączenie.
4. Moduł rzutów i SQLite przed pierwszym pełnym rozliczeniem walki i kampanii.
5. Biblioteki, reguły i kreatory na sprawdzonych podstawach.
6. Instalator gospodarza i bardziej rozbudowane narzędzia tworzenia map.
