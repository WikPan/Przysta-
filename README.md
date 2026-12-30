# Projekt lokalnego stołu RPG

[Sesja przez VPN na Windows — instrukcja dla MG i graczy](docs/test-vpn-windows.md)

Projektujemy narzędzie do prowadzenia sesji dla siebie i znajomych. Pierwszym systemem będzie D&D 5e według zasad z 2014 roku. Wspólny silnik ma umożliwić późniejsze dodawanie innych systemów przez pakiety zasad.

Najważniejszy cel użytkowy: skrócić walki przez ograniczenie szukania opcji, ręcznego liczenia i zapominania o efektach. Najbliższy cel techniczny: dwa komputery wyświetlają tę samą mapę i widzą przesuwanie tokena.

Stan na 14 grudnia 2026: aplikacja desktopowa 0.12.0. Obejmuje lokalne stoły, osobiste karty i ich bieżący zapis, kopie zapasowe, wizualny ekwipunek, panel zdolności, 230 pozycji biblioteki przedmiotów, własne sigile zaklęć, XP, kalibrację mapy oraz pomiary odległości i obszarów. Automatyzacja zasad jest stopniowo rozwijana; nie wszystkie zdolności i czary z książek są obsłużone. Testy obejmują klientów lokalnych; próba na dwóch fizycznych komputerach i przez VPN pozostaje do przeprowadzenia.

Poprzedni etap dodał neutralne motywy, wysuwane / osobne kości, pionową kolejkę DM-a, summony, kreator postaci i podstawowy awans / multiclass, zasoby klasowe, Pact Magic, odpoczynki, ładunki, metamagiczne opcje oraz decyzje Lucky / Portent i reakcje. Dostępna jest także samodzielna pracownia HTML do pracy nad kartami bez gospodarza. Zakres automatyzacji i oznaczone ręczne mechaniki opisuje [instrukcja paczek i zasobów](docs/18-paczki-zasoby-i-offline.md).

Etap 19 wprowadza zatwierdzanie zamiarów gracza przed wydaniem zasobów, automatyczne trafienia / save’y / obrażenia, Haste, Spike Growth, Find Familiar, maskę mgły wojny, podgląd ruchu, menedżer postaci i prywatne kompendia z 319 zaklęciami SRD. Nowe zachowanie, granice automatyzacji i obsługę opisuje [Efekty, kompendium i rozliczanie](docs/19-efekty-kompendium-i-rozliczanie.md).

Etap 20 (27 listopada) przebudowuje spellbook i filtry kręgu / szkoły, dodaje składany prawy panel, portrety i tokeny, bogatszy kreator z podklasami na właściwym poziomie, wyposażenie startowe dwunastu klas, miejsca wyposażenia i dostrojenie oraz Mage Armor, Enlarge/Reduce, Fly i Animate Dead. Zakres i obsługę opisuje [instrukcja kreatora, wyposażenia i efektów](docs/20-kreator-ekwipunek-i-magiczne-efekty.md).

Etap 21 (30 listopada) dodaje prowadzenie przez naukę i przygotowanie czarów, ASI / feat, expertise, języki, narzędzia i background, rozwija klasowe ataki i metamagie, Wild Shape, death save, ataki okazyjne i kontrolę przywołań. Konkretne automatyczne skutki i pozostałe wyjątki opisuje [rozwój, klasy i reakcje](docs/21-rozwoj-klasy-i-reakcje.md).

Etap 22 (2 grudnia) dodaje semantyczne tagi i grupy kręgów w kreatorze, rozwija podrasy, porządkuje interfejs, daje DM-owi paletę przeciwników przy mapie, wspólne pingowanie i rysowanie oraz sklep z uzgadnianiem cen i rozliczaniem złota. Rozwija też szybkie akcje, skok, rzuty improwizowane, flankowanie i wybrane featy. Obsługę i granice opisuje [Kompendium, mapa i sklep](docs/22-kompendium-mapa-i-sklep.md).

Etap 23 (3 grudnia) dodaje aplikację desktopową 0.3.0: instalator Windows i przenośny EXE, ekran startowy, osobne kampanie, bibliotekę, katalog tokenów i import starego stołu. Obsługę, lokalizację danych i budowanie opisuje [Aplikacja desktopowa](docs/23-aplikacja-desktopowa.md).

Etap 24 (3 grudnia) wprowadza wersję 0.4.0: jedno okno z nawigacją, osobiste karty przesyłane do DM-a, podgląd kreatora, kolorowe symbole zaklęć i podręczne kompendium DM-a. Obsługę i zasady zapisu opisuje [Nawigacja i osobiste karty](docs/24-nawigacja-i-osobiste-karty.md).

Etap 25 (4 grudnia) dodaje kolorowe kafelki cech rasowych, podglądy zaklęć po najechaniu i fokusie, deduplikację tagów oraz poprawione rasowe rzuty obronne również w kolejnych turach. Zakres opisuje [Podglądy i cechy rasowe](docs/25-podglady-i-cechy-rasowe.md).

Etap 26 (5 grudnia) dodaje własnych graczy, indywidualne i odnawialne zaproszenia, cofanie dostępu oraz przekazywanie postaci wraz z przywołańcami. Nowe stoły desktopowe nie zawierają przykładowych graczy. Obsługę i próbę LAN opisuje [Zarządzanie graczami](docs/26-gracze-i-zaproszenia.md).

Etap 27 (5 grudnia) dodaje minimalistyczne animowane rzuty z prawdziwymi wynikami kości, wspólną paletę 13 typów obrażeń, monitor uczestników i opóźnień oraz podgląd zakresu katalogu. Obsługę i dalszy plan paczek opisuje [Animacje, obrażenia i obecność](docs/27-animacje-obrazenia-i-obecnosc.md).

Etap 28 (5 grudnia) rozwija Resilient, Durable, Skilled i Linguist: wybory w kreatorze, jednorazowe premie do atrybutów, biegłości, języki i minimalne leczenie z kości życia. Zasady awansu oraz zgodność starszych kart opisują [Wybory i mechaniki featów](docs/28-wybory-i-mechaniki-featow.md).

Wersja 0.12.0 poprawia czytelność, obowiązkowe ASI / feat, blokadę podklasy, opisy featów, Polearm Master, Spell Sniper i osobny panel Arcane Recovery. Zakres i ograniczenia opisuje [Czytelność, awans i featy](docs/32-czytelnosc-awans-i-featy.md).

## Uruchomienie aplikacji

Wersja desktopowa: uruchomić **`release/Przystan-Instalator-0.12.0.exe`** lub **`release/Przystan-0.12.0-Przenosna.exe`**. Program sam uruchamia potrzebne usługi; do korzystania z EXE nie potrzeba Node.js.

Dotychczasowa wersja przeglądarkowa: otworzyć [Uruchom.cmd](Uruchom.cmd), a następnie wejść na [lokalny stół](http://localhost:3210). Okno gospodarza pozostaje otwarte podczas sesji. W panelu Zaproś graczy można skopiować osobne linki do dwóch postaci testowych.

Instrukcja uruchomienia, sterowania, importu map i połączenia drugiego komputera znajduje się w dokumencie [Uruchamianie prototypu](docs/14-uruchamianie-prototypu.md). Karty opisuje [Karta postaci i szybkie akcje](docs/15-karta-i-szybkie-akcje.md), a walkę i obecny zakres automatyzacji [Tryb walki](docs/16-tryb-walki.md).

## Spis treści

| Dokument                                                                       | Zawartość                                                                                                         |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| [Wizja i ustalenia](docs/01-wizja-i-ustalenia.md)                              | Cel, odbiorcy, zasady projektu, zakres i granice                                                                  |
| [Kolejność prac](docs/02-kolejnosc-prac.md)                                    | Etapy, zależności i warunki przechodzenia dalej                                                                   |
| [Pierwszy prototyp na dwóch komputerach](docs/03-prototyp-dwa-komputery.md)    | Plan weekendowego eksperymentu, sieć, ruch tokena i kryteria odbioru                                              |
| [Architektura i dane](docs/04-architektura-i-dane.md)                          | Gospodarz sesji, pakiety systemów, zapis, uprawnienia i synchronizacja                                            |
| [Biblioteki i kreatory](docs/05-biblioteki-i-kreatory.md)                      | Tworzenie przeciwników, przedmiotów, zaklęć, map i spotkań                                                        |
| [Efekty i automatyzacja](docs/06-efekty-i-automatyzacja.md)                    | Tagi, efekty, wyzwalacze, modyfikatory i odnawianie zasobów                                                       |
| [Walka i interfejs](docs/07-walka-i-interfejs.md)                              | Akcje, ataki, reakcje, panel DM-a, rzuty i szybkie akcje                                                          |
| [Sleep i Eldritch Blast](docs/08-przyklady-zaklec.md)                          | Konkretne przykłady kreatora i modyfikacji zaklęcia                                                               |
| [Decyzje i zadania](docs/09-decyzje-i-zadania.md)                              | Ustalenia, otwarte pytania, priorytety i scenariusze sprawdzenia                                                  |
| [Źródła](docs/10-zrodla.md)                                                    | Oficjalne odnośniki do sprawdzanych zasad i technologii                                                           |
| [Wybór technologii](docs/11-wybor-technologii.md)                              | Wybrany zestaw do prototypu, losowanie, wydajność i rozważone alternatywy                                         |
| [Import i tworzenie map](docs/12-import-i-tworzenie-map.md)                    | Gotowe edytory, kalibracja siatki, skalowanie i prosty kreator                                                    |
| [Czat i zdolności postaci](docs/13-czat-i-zdolnosci-postaci.md)                | Wspólne rzuty, panel klasowy, podpowiedzi, Hex, Sneak Attack i Arcane Recovery                                    |
| [Uruchamianie prototypu](docs/14-uruchamianie-prototypu.md)                    | Gotowa aplikacja, sterowanie, zapis, zaproszenia i próba LAN                                                      |
| [Karta postaci i szybkie akcje](docs/15-karta-i-szybkie-akcje.md)              | Edycja, rzuty, broń, spellbook, sloty i aktualne granice automatyzacji                                            |
| [Tryb walki](docs/16-tryb-walki.md)                                            | Panel zasobów, inicjatywa, tury, celowanie, obszary, koncentracja, save’y i stany                                 |
| [Kompaktowy stół i rozszerzona karta](docs/17-kompaktowy-stol-i-karta.md)      | Widok gracza, drugie okno, kości, bonusy, składniki, rytuały i cechy                                              |
| [Paczki, zasoby i karty offline](docs/18-paczki-zasoby-i-offline.md)           | Neutralne motywy, kolejka DM-a, summony, kreator, rozwój, odpoczynki, reakcje i samodzielna pracownia             |
| [Efekty, kompendium i rozliczanie](docs/19-efekty-kompendium-i-rozliczanie.md) | Zgłoszenia do DM-a, automat walki, Haste, Spike Growth, familiar, mgła, menedżer, własne biblioteki i wyposażenie |

| [Kreator, wyposażenie i magiczne efekty](docs/20-kreator-ekwipunek-i-magiczne-efekty.md) | Portrety, startowy ekwipunek, filtry, miejsca wyposażenia, dostrojenie i nowe zaklęcia |

| [Rozwój, klasy i reakcje](docs/21-rozwoj-klasy-i-reakcje.md) | Prowadzony kreator, spell lists, ASI, klasowe ataki, metamagie, Wild Shape, death saves, reakcje i kontrola przywołań |

| [Kompendium, mapa i sklep](docs/22-kompendium-mapa-i-sklep.md) | Tagi, kręgi, podrasy, paleta przeciwników, pingi, rysowanie, szybkie akcje, featy i zakupy |

| [Aplikacja desktopowa](docs/23-aplikacja-desktopowa.md) | Instalator i przenośny EXE, ekran startowy, kampanie, biblioteka, tokeny, import i dane użytkownika |

## Od czego zacząć w weekend

1. Przeczytać [plan prototypu](docs/03-prototyp-dwa-komputery.md).
2. Ustalić urządzenia testowe i przygotować wybrany [zestaw technologii](docs/11-wybor-technologii.md).
3. Uruchomić gospodarza i klienta na jednym komputerze.
4. Połączyć drugi komputer w LAN i zsynchronizować token.
5. Sprawdzić powrót po rozłączeniu i odrzucenie niedozwolonego ruchu.
6. Dopiero po działającym LAN sprawdzić połączenie zdalne przez VPN.

Plan na 28 i 29 listopada jest kolejnością eksperymentów, a nie zobowiązaniem do ukończenia całej aplikacji. Pierwszy sukces to stabilna wspólna mapa. Karty i automatyzacja walki są następnymi etapami.

## Jak utrzymywać dokumentację

- Zmiany ustaleń wpisywać do dokumentu [Decyzje i zadania](docs/09-decyzje-i-zadania.md), a następnie aktualizować właściwy opis.
- Zadanie oznaczać jako ukończone dopiero po spełnieniu jego kryteriów odbioru.
- Parametry wydajności traktować jako cele do pomiaru, dopóki nie istnieją wyniki testów.
- Szczegóły D&D przechowywać w projekcie pakietu D&D 2014. Wspólny silnik opisuje mechanizmy przydatne również w innych RPG.
- Nietypowe zdolności mogą początkowo działać ręcznie, z opisem i wpisem w historii.

Wersja 0.9.0: bieżący zapis osobistych kart, kopie kampanii z zasobami i przywracaniem, diagnostyka połączeń, magiczne przedmioty, widok dostrojenia, nowe motywy oraz Crusher/Dao. [Instrukcja przygotowania do sesji](docs/29-przygotowanie-do-sesji.md).

Wersja 0.10.0: widok wyposażenia „Na postaci”, schowana broń, wiele pierścieni, źródła KP i udźwig oraz boczny panel metamagii, manewrów i zasobów. [Zakres i ograniczenia](docs/30-ekwipunek-i-zdolnosci.md).

Wersja 0.12.0: oryginalne sigile zaklęć i ikonografia przedmiotów, 20 dedykowanych szablonów magicznych oraz 141 wariantów broni i pancerzy +1/+2/+3. XP z podziałem puli i kontrolą awansowania; kalibracja siatki na obrazie, lokalne szablony obszarów, obrys Tiny Hut i automatyczne Magic Missile z obsługą Shield. [Obsługa, źródła i ograniczenia](docs/31-xp-sigile-i-mapa.md).
