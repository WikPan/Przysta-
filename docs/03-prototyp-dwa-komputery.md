# Pierwszy prototyp na dwóch komputerach

## Cel eksperymentu

Komputer A uruchamia gospodarza. Komputer B dołącza jako gracz. Oba wyświetlają tę samą mapę i token, którego ruch jest widoczny po obu stronach. Rozłączenie i ponowne dołączenie przywraca ostatnią zatwierdzoną pozycję.

Prototyp obejmuje połączenie, rysowanie i minimalny stan sesji. Mechaniki D&D dołączymy po sprawdzeniu tej podstawy.

## Zakres

- Jedna kampania testowa i jedna mapa z własnego pliku graficznego.
- Siatka, jeden wspólny układ współrzędnych świata i kilka tokenów.
- Osobne przybliżenie oraz przesunięcie kamery każdego uczestnika.
- DM, gracz i przypisanie tokena.
- Podgląd przeciągania, zatwierdzenie końcowej pozycji i przyciąganie do siatki.
- Informacja o połączeniu, ponowne dołączenie i minimalny zapis pozycji.

Poza eksperymentem pozostają karty postaci, rzuty, animacje kości, ściany, oświetlenie i kreatory treści. Obraz mapy oraz proste okrągłe tokeny wystarczą do oceny sieci.

## Przygotowanie urządzeń

1. Zanotować system operacyjny i przeglądarkę każdego komputera.
2. Wybrać gospodarza oraz upewnić się, że drugi komputer jest w tej samej sieci.
3. Sprawdzić dostępność lokalnego adresu i wybranego portu gospodarza. Sieć gościnna może izolować urządzenia.
4. Jeżeli zapora blokuje połączenie, sprawdzić regułę dla konkretnej aplikacji i sieci prywatnej. Szerokie wyłączanie zapory nie jest częścią planu.
5. Dla próby zdalnej wybrać VPN i sprawdzić jego bieżące warunki dla liczby osób w grupie. Ten wybór nie jest jeszcze dokonany.

Gracz może otwierać interfejs w przeglądarce. VPN może wymagać osobnej instalacji na uczestniczących komputerach. Zapis kampanii zostaje u gospodarza. Po zamknięciu gospodarza wspólna sesja przestaje działać.

## Kolejność weekendowego eksperymentu

### Blok A Jeden komputer

- [x] Utworzyć minimalny projekt TypeScript z klientem React, mapą PixiJS i serwerem Node.js.
- [x] Serwer Fastify udostępnia zbudowany interfejs i pliki; Socket.IO obsługuje zdarzenia pod tym samym adresem. Podczas prac Vite może korzystać z lokalnego proxy.
- [x] Dwie karty przeglądarki widzą ten sam stan.
- [x] Token można przesunąć, a druga karta widzi podgląd i wynik.

Warunek przejścia dalej: jeden gospodarz ustala pozycję, a obie karty potrafią odtworzyć ją po odświeżeniu.

### Blok B Dwa komputery w LAN

- [ ] Otworzyć adres gospodarza na drugim urządzeniu.
- [ ] Pobrać tę samą mapę i stan początkowy.
- [ ] Przesuwać token przy różnym powiększeniu i przesunięciu widoku.
- [ ] Sprawdzić przyciąganie do siatki i zmianę rozmiaru okna.
- [ ] Upewnić się, że ruch nie przesyła ponownie obrazu mapy.

Warunek przejścia dalej: wspólne współrzędne pozostają zgodne, a ruch jest płynny w przyjętym obciążeniu.

### Blok C Odporność i własność

- [ ] Gracz nie może przejąć roli DM-a przez zmianę komunikatu.
- [ ] Próba przesunięcia cudzego tokena zostaje odrzucona przez gospodarza.
- [ ] Rozłączyć gracza w trakcie przeciągania i ponownie go połączyć.
- [ ] Wywołać spóźniony podgląd po zatwierdzeniu ruchu; token nie wraca do starej pozycji.
- [ ] Sprawdzić równoczesne próby przeciągnięcia tego samego tokena.
- [ ] Zapisać stan i ponownie uruchomić gospodarza.

Warunek przejścia dalej: rozłączenie nie pozostawia trwałego podglądu ani zawieszonej blokady tokena, a ostatnia zapisana pozycja wraca po restarcie.

### Blok D Połączenie zdalne

- [ ] Połączyć komputery z różnych sieci przez wybrany VPN.
- [ ] Powtórzyć ruch, zmianę zoomu i ponowne połączenie.
- [ ] Zanotować, czy połączenie jest bezpośrednie czy pośredniczone, jeśli narzędzie to pokazuje.
- [ ] Porównać czas wczytania mapy i opóźnienie z próbą LAN.

Przy Tailscale bezpośrednia ścieżka i ścieżka przez pośrednika mogą mieć różną wydajność. Sposób połączenia należy zanotować przy pomiarze. [Dokumentacja połączeń](https://tailscale.com/docs/reference/connection-types).

Jeśli blok A lub B wymaga całego weekendu, poprawny ruch w LAN jest wystarczającym wynikiem pierwszej próby. Dalsze bloki pozostają kolejnymi zadaniami.

## Przepływ ruchu tokena

1. Gracz rozpoczyna przeciąganie. Gospodarz sprawdza własność i przydziela krótką blokadę konkretnego tokena.
2. Gracz widzi podgląd lokalnie bez oczekiwania na odpowiedź przy każdej klatce.
3. Klient wysyła ograniczoną liczbę aktualizacji w jednostkach mapy. Początkowa propozycja to 20 aktualizacji na sekundę, do oceny w próbie.
4. Gospodarz rozsyła podgląd tylko uprawnionym odbiorcom. Pozostali płynnie odtwarzają pozycje.
5. Po puszczeniu tokena klient wysyła żądanie zatwierdzenia z końcową pozycją i identyfikatorem ruchu.
6. Gospodarz sprawdza dane, zatwierdza pozycję i zwiększa rewizję stanu.
7. Klienci przyjmują wynik gospodarza. Starsze podglądy tego ruchu przestają obowiązywać.

Podgląd jest tymczasowy. Rozłączenie przed zatwierdzeniem przywraca ostatnią zatwierdzoną pozycję; później można rozważyć inne zachowanie. W wersji z walką cała trasa ruchu będzie potrzebna do obliczania kosztów i efektów terenu.

## Minimalne komunikaty

| Komunikat | Znaczenie |
| --- | --- |
| Dołączenie | Uwierzytelnienie zaproszenia i przypisanie uczestnika |
| Stan początkowy | Dozwolony widok mapy, tokenów i bieżącej rewizji |
| Początek przeciągania | Prośba o przejęcie konkretnego tokena |
| Podgląd ruchu | Współrzędne, identyfikator przeciągania i rosnący numer próbki |
| Zatwierdzenie ruchu | Końcowa pozycja, rewizja tokena i unikatowy identyfikator żądania |
| Ruch zatwierdzony | Autorytatywna pozycja i nowa rewizja |
| Żądanie odrzucone | Powód oraz aktualny stan potrzebny do korekty widoku |
| Ponowna synchronizacja | Pobranie aktualnego dozwolonego stanu po przerwie |

Powtórzone żądanie z tym samym identyfikatorem zwraca istniejący wynik. Nie wykonuje drugi raz skutków. Podglądy Socket.IO są ulotne i mogą być scalane do najnowszego. Polecenia zatwierdzające mają potwierdzenie, identyfikator i kontrolę powtórzeń. Klient po rozłączeniu blokuje nowe polecenia świata i nie buforuje ich do późniejszego wykonania; najpierw odzyskuje bieżący stan. Sam mechanizm ponownego połączenia biblioteki nie zapewnia spójnego zapisu kampanii. [Gwarancje dostarczania Socket.IO](https://socket.io/docs/v4/delivery-guarantees).

## Kryteria odbioru

- [ ] Oba komputery mają tę samą zatwierdzoną pozycję po 50 ruchach i odświeżeniu strony.
- [ ] Inny zoom i kamera nie zmieniają współrzędnych wspólnego świata.
- [ ] Własny podgląd reaguje bez oczekiwania na sieć; nie ma skoków do spóźnionych próbek.
- [ ] Przesyłanie ruchu nie powoduje ponownego pobierania mapy ani pełnego zapisu kampanii.
- [ ] Nieuprawniony ruch jest odrzucany na serwerze.
- [ ] Powrót po rozłączeniu daje bieżący stan i nie odtwarza dawnych poleceń.
- [ ] Restart gospodarza odtwarza zapisany stan.

Cele pomiarowe do weryfikacji: około 60 klatek na sekundę na wybranym komputerze testowym i typowa widoczność podglądu na drugim urządzeniu w LAN w okolicach 100 ms. To cele robocze, nie potwierdzone parametry. Po próbie określimy realny budżet i dopuszczalne odchylenia.

## Jak zanotować wynik

Przy każdej próbie zapisać datę, urządzenia, przeglądarki, rodzaj sieci, rozmiar pliku i wymiary obrazu w pikselach, liczbę tokenów oraz liczbę klientów. Początkowy zestaw porównawczy: obraz do 5 MB i około 4096 × 4096 pikseli, 20 tokenów i dwóch klientów; potem czterech klientów. Rozmiar skompresowanego pliku nie wystarcza do oceny zużycia pamięci grafiki.

Osobno mierzyć płynność rysowania, czas pierwszego pobrania mapy i czas odpowiedzi ping–pong aplikacji. Ping–pong mierzy pełną drogę tam i z powrotem, a nie czas pojawienia się ruchu na innym ekranie. Do oceny tego ostatniego można użyć nagrania obu ekranów w LAN; dokładniejsze pomiary zaprojektujemy później.

Szablon wpisu: urządzenia / sieć / obciążenie / wynik / zauważone przycięcia / sposób odtworzenia / następna poprawka. Pomiar wydajności rzeczywistej grupy i dwóch fizycznych komputerów pozostaje do przeprowadzenia.

## Wynik pierwszej implementacji

Weryfikacja z 25 listopada 2026:

- Budowanie klienta i kontrola typów TypeScript zakończone powodzeniem.
- 20 testów logiki i rzeczywistego serwera Socket.IO zakończonych powodzeniem.
- Sprawdzono 50 kolejnych zatwierdzonych ruchów i przywrócenie ostatniej pozycji po restarcie gospodarza.
- Dwa testy Chrome zakończone powodzeniem. Obejmują dwie niezależne sesje, różne powiększenie, kontrolę tokenów, czat, wspólny wynik k20, rozłączenie, odświeżenie, ukrywanie jednostek, siatkę, import PNG i wąski ekran.
- Sprawdzono generowanie identyfikatorów również bez dostępności crypto.randomUUID, jak na zwykłym adresie HTTP w LAN.
- Kontrola uruchomionego stołu pod localhost:3210 nie zgłosiła błędów JavaScript.
- Audyt zależności uruchamianej aplikacji z opcją omit=dev nie zgłosił znanych luk po aktualizacji biblioteki plików statycznych.

Próby wykonano na jednym fizycznym komputerze. Potwierdzają działanie i spójność prototypu. Odbiór LAN na drugim urządzeniu oraz połączenie przez VPN pozostają nieoznaczone jako wykonane. Wyników automatycznej przeglądarki nie traktujemy jako benchmarku sprzętu graczy.

Instrukcja użytkowa znajduje się w dokumencie [Uruchamianie prototypu](14-uruchamianie-prototypu.md).
