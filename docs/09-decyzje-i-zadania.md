# Decyzje i zadania

## Ustalenia z 25 listopada 2026

| Temat | Ustalenie |
| --- | --- |
| Cel | Przyspieszenie sesji i walk przez czytelność oraz automatyzację |
| Odbiorcy | Właściciel projektu i znajomi |
| Pierwsze zasady | D&D 5e 2014 |
| Rozwój | Wspólny silnik i kolejne pakiety systemów |
| Sieć | Lokalny gospodarz, LAN i możliwość gry zdalnej |
| Mapa | 2D, skala i siatka; ocena wysokości i widoczności może należeć do DM-a |
| Treść | Biblioteki zasad, przeciwników, przedmiotów, zaklęć i efektów |
| Tworzenie | Kreatory z gotowymi blokami oraz ręczna ścieżka dla wyjątków |
| Walka | Akcje, bonus akcje, reakcje, ataki, zasoby i zdarzenia tury |
| Czat | Wiadomości oraz wspólne karty rzutów i działań, z kontrolą widoczności |
| Zdolności | Osobny panel klas i podklas, przypinane skróty i podpowiedzi kontekstowe |
| Najbliższy eksperyment | Dwa komputery, wspólna mapa i ruch tokena |
| Obecna faza | Prototyp 0.2: mapa, karty i tryb walki z turami, celami, save’ami i koncentracją; próba dwóch fizycznych komputerów do wykonania |

## Wybór techniczny do prototypu z 25 listopada 2026

- Gospodarz z serwerem lokalnym i interfejsem w przeglądarce.
- TypeScript po obu stronach, React i Vite do interfejsu.
- Node.js i Fastify jako proces gospodarza; prototyp uruchomiono na obecnym Node.js 22.20.0, zgodność z 24 pozostaje do sprawdzenia.
- Socket.IO do zdarzeń sesji, HTTP do interfejsu i plików.
- PixiJS 8 i WebGL do mapy od pierwszej próby.
- Minimalny zapis plikowy w prototypie, SQLite i better-sqlite3 dla kampanii.
- node:crypto randomInt jako generator rzutów po stronie gospodarza.
- Zod do walidacji; ograniczone formuły i gotowe efekty w kreatorze.
- Import obrazów z kalibracją siatki; Dungeon Scrawl i Tiled jako zewnętrzne narzędzia tworzenia map.

To wybór projektowy do pierwszej implementacji, a nie wynik pomiaru wydajności. Dokładne wersje i zgodność instalacji sprawdzimy przy uruchamianiu środowiska. Powód zastąpienia surowego WebSocket i Canvas 2D opisuje dokument [Wybór technologii](11-wybor-technologii.md). Import map i dalszy kreator opisuje [osobny plan](12-import-i-tworzenie-map.md).

## Decyzje potrzebne przed lub podczas pierwszego prototypu

1. Jakie systemy operacyjne mają urządzenia gospodarza i graczy?
2. Czy graczom wystarcza przeglądarka, a program desktopowy jest potrzebny głównie gospodarzowi?
3. Którego VPN użyć do próby zdalnej, biorąc pod uwagę liczbę osób i bieżące warunki usługi?
4. Jaka jest typowa wielkość mapy i liczba tokenów w Waszych walkach?
5. Czy pierwszy zapis ma obejmować tylko pozycje, czy również minimalne przypisania graczy?

Odpowiedzi nie są wymagane do dalszego czytania dokumentacji. Są punktami startowymi przy uruchamianiu próby.

## Decyzje potrzebne przed automatyzacją walki

- Które dodatki do D&D 2014 grupa chce włączyć? Dodatkowe Invocations i Silvery Barbs mają być świadomym wyborem zawartości kampanii.
- Które zasady domowe są już używane przez grupę?
- Czy domyślnie DM zatwierdza każdą deklarację, czy tylko wyjątki?
- Jak długo i komu pokazywać propozycje reakcji?
- Jak obsłużyć brak odpowiedzi lub rozłączonego uczestnika?
- Jakie informacje przeciwników są publiczne: wynik trafienia, stan zdrowia, dokładne HP, KP?
- Jak liczyć przekątne, granice obszarów i odległość między większymi tokenami?
- Kiedy dopuszczać dobrowolną porażkę i automatyczne rzuty?
- Jak rozstrzygać jednoczesne efekty oraz remisy wymagające decyzji?

## Priorytet P0 Połączenie i mapa

- [x] Uruchomienie gospodarza i klienta.
- [x] Mapa, siatka, token oraz niezależna kamera.
- [x] Podgląd i zatwierdzanie ruchu.
- [ ] Dwa urządzenia w LAN.
- [x] Własność tokena sprawdzana na serwerze.
- [x] Rozłączenie, powrót i zapis pozycji.
- [ ] Próba przez VPN i zapis wyników.

## Priorytet P1 Pierwsza grywalna sesja

- [ ] Pakiet D&D 2014 i przypięta wersja kampanii.
- [x] Postać i przeciwnik jako niezależne jednostki.
- [x] Karta, szybkie akcje i panel DM-a.
- [ ] Czat z rzutami publicznymi oraz prywatnymi i filtrowaną historią.
- [ ] Panel zdolności klasy i podklasy, wspólne pule zasobów i sekcja Możesz teraz.
- [x] Rzuty z wyliczeniem bonusów, wyborem trybu i historią.
- [x] HP, tymczasowe HP, KP i ich źródła.
- [ ] Podstawy klas, zdolności i zasobów; zakres klas do pierwszej próby wybrać z grupą.
- [x] Sloty, znane lub przygotowane czary i DC zaklęć — ręczna konfiguracja klas i slotów.
- [x] Ekwipunek, wyposażanie i własny przedmiot, plecak oraz składniki zaklęć.
- [x] Inicjatywa, tury, akcje, bonus akcje, reakcje i podstawowe ataki; dodatkowe akcje specjalne pozostają osobnym etapem.
- [x] Trafienie, save, obrażenia i podstawowe efekty z zatwierdzeniem DM-a.
- [x] Koncentracja po obrażeniach i skonfigurowane testy stanów na początku / końcu tury.
- [x] Short rest, long rest, kości wytrzymałości i odnowienia; osobne zdarzenie świtu.
- [ ] Notatki, uprawnienia, zapis kampanii i kopia zapasowa.
- [ ] Import mapy, proste strefy i przygotowane spotkanie.
- [ ] Podstawowe formularze własnych wpisów.

## Priorytet P2 Rozbudowa po działającym przekroju

- [x] Sleep jako rozliczenie puli HP, kolejność celów i odporność na magiczny sen.
- [ ] Eldritch Blast z wyborem dodatków i limitami.
- [ ] Przenoszenie Hex z trwającej instancji i właściwym kosztem bonus akcji.
- [ ] Skrót ataku ze Sneak Attack, wyjaśnienie warunków i wspólny limit tury.
- [ ] Podpowiedź Arcane Recovery po short rest i wybór odzyskiwanych slotów.
- [ ] Haste, wiele ataków i bardziej złożone łańcuchy reakcji.
- [ ] Rozbudowane kreatory efektów, skalowania i odnawiania.
- [ ] Kreator map z kafelkami i elementami rysowanymi.
- [x] Kreator i podstawowy rozwój postaci, HP oraz multiclass. Pełne wybory ASI i zdolności pozostają kolejnym etapem.
- [ ] Większa biblioteka klas, zdolności, przedmiotów i przeciwników.
- [ ] Import i eksport zestawów własnej treści.
- [ ] Pakowanie aplikacji dla gospodarza i uproszczenie dołączania.
- [x] Krótkie animacje kości i kompaktowy interfejs z kolorami zasobów.

Pełny drugi system, automatyczna widoczność, rozbudowane oświetlenie i dodatki uruchamiane jako kod wymagają osobnych projektów po ocenie pierwszej wersji.

## Scenariusze chroniące przed typowymi pomyłkami

| Sytuacja | Oczekiwany rezultat |
| --- | --- |
| Powtórzone polecenie po przerwie sieci | Jeden koszt i jeden zestaw skutków |
| Dwa koboldy jednego wzorca | Oddzielne HP, efekty i zasoby |
| Dwa efekty z różnych źródeł | Usunięcie jednego nie kasuje bezpodstawnie drugiego |
| Bonus akcja już wykorzystana | Zwykła akcja pozostaje widoczna i jest oceniana osobno |
| Dodatkowa akcja z Haste | Dozwolone zastosowania, bez pełnego Extra Attack |
| Obrażenia pochłonięte przez tymczasowe HP | Wyzwalacze korzystają z otrzymanych obrażeń, nie tylko utraty zwykłego HP |
| Opcjonalny efekt wymagający trafienia i pudło | Limit nie zostaje zużyty |
| Podgląd ruchu przez zagrożenie | Brak trwałych obrażeń przed zatwierdzeniem |
| Świt i odpoczynek | Dwa odrębne wyzwalacze odnowienia |
| Ukryta jednostka | Brak przecieku przez historię, podgląd, dane i pliki |
| Aktualizacja pakietu | Kampania zachowuje przypięte zasady do świadomej migracji |
| Otworzenie karty rzutu w czacie po powrocie | Ten sam wynik, bez nowego rzutu i kosztu |
| Ukryty rzut DM-a | Odbiorcy nie otrzymują niedozwolonej treści nawet przy filtrze Wszystko |
| Hex bez żywego celu i z aktywną koncentracją | Źródło utrzymuje wymagany stan do przeniesienia według reguł |
| Sneak Attack przypięty w kilku miejscach | Jeden wspólny limit na turę oraz koszt właściwego ataku |
| Arcane Recovery po odpoczynku | Wybór gracza i walidacja slotów, bez automatycznej zamiany na zasadę 2024 |

Przy implementacji testy automatyczne warto skupić na obliczeniach, limitach, uprawnieniach i powtórzonych poleceniach. Płynność mapy oraz czytelność paneli wymagają również próby w aplikacji na rzeczywistych urządzeniach.

## Jak dopisywać kolejne decyzje

25 listopada 2026, wersja 0.2: wdrożono podstawową kartę, własne bronie z dodatkową kością obrażeń, prosty kreator zaklęć, małą bibliotekę SRD oraz przypinane akcje dostępne w oknie przy mapie. Atak i obrażenia to oddzielne działania. Gospodarz liczy bonusy i kości, a zużycie slotu zapisuje razem z rzutem. DM rozstrzyga trafienie i skutki ręcznie do etapu automatycznej walki. Szczegółowy zakres i kolejne zadania opisuje [instrukcja kart](15-karta-i-szybkie-akcje.md).

26 listopada 2026: dodano [tryb walki](16-tryb-walki.md), górny lewy panel zasobów, kolejność inicjatywy, tury, liczniki działań i ruchu, konfigurację ataków na akcję, cele i obszary z upcastingiem, powiązaną koncentrację, save’y i stany. DM zatwierdza skutki; program zapisuje ich zastosowanie i nie wykonuje go ponownie. Kolejne priorytety: okna reakcji na wyzwalacze, specjalne akcje i ataki, pełniejsze efekty oraz wygodniejszy kreator przeciwników.

26 listopada 2026, rozszerzenie interfejsu: dodano [kompaktowy stół i rozszerzoną kartę](17-kompaktowy-stol-i-karta.md), osobny pasek tur gracza, żywą kartę w drugim oknie, grupy umiejętności, źródła KP, nazwane bonusy, języki i biegłości. Działają dowolne rzuty i podgląd każdej kości, składniki z atomowym zużyciem, rytuały, filtry przygotowania oraz cechy odporności / advantage. Celowanie działa też poza walką, obszar śledzi kursor i pozostaje na mapie zgodnie z konfiguracją. Odrębnie rozliczane są ataki przeciw KP, save przeciw DC oraz Sleep jako pula HP.

Każdy wpis powinien zawierać datę, temat, wybrane zachowanie, powód i dokumenty wymagające aktualizacji. Zadania pozostają odznaczone, dopóki nie istnieje działająca implementacja i wynik sprawdzenia.

30 listopada 2026: [etap 21](21-rozwoj-klasy-i-reakcje.md) wdraża wybory rozwoju ze sprawdzaniem po stronie hosta, naukę czarów według klas i odtwarzanie jej offline, ASI bez powtórnego przyznania, background i gp, death save / stabilizację, Wild Shape, wybrane klasowe ataki i manewry, dodatkowe metamagie, promienie i reakcje na ruch oraz zegar kontroli Animate Dead. Pełna automatyzacja pozostałych podklas, ras, featów i czarów pozostaje otwartą pracą; zakresy ręczne są wymienione w instrukcji etapu.
