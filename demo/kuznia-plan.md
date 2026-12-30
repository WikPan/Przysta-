# Kuźnia • plan prac nad przedmiotami SRD

**137 z 235 grup do sprawdzenia lub uzupełnienia**. 79 ma częściową obsługę, 58 wymaga rozstrzygnięcia MG lub weryfikacji. 98 ma wzorzec podstawowy. Warianty jednej grupy mogą mieć różny zakres automatyzacji.

Źródłem statusów jest [tabela SRD](kuznia-srd.md). Po zmianie wpisów uruchom z katalogu projektu `node src/scripts/forge-backlog.mjs`. Lista grupuje każdą pozycję według jednej głównej mechaniki. Podział służy planowaniu prac. Niektóre przedmioty wymagają też innych bloczków.

## Jak skrócić kolejkę

Dostępne są [czary i ładunki](kuznia-czary.md), [receptury](kuznia-receptury.md), [21 wzorców broni oraz efektów trafienia](kuznia-bron.md), [20 grup ruchu i środowiska](kuznia-ruch.md), [17 grup ochrony i reakcji](kuznia-ochrona.md) i [17 grup przywołań i przemian](kuznia-przywolania.md). Poniżej pozostają mechaniki częściowe i pozycje wymagające sprawdzenia. Następna pełna partia obejmuje wzrok, światło i wykrywanie.

| Kolejność | Mechanika | Część | MG | Razem |
|---:|---|---:|---:|---:|
| 1 | Czary i ładunki | 27 | 0 | 27 |
| 2 | Mikstury, oleje i efekty czasowe | 11 | 0 | 11 |
| 3 | Broń i efekty trafienia | 8 | 0 | 8 |
| 4 | Ruch i środowisko | 8 | 0 | 8 |
| 5 | Pancerze, reakcje i aury | 7 | 0 | 7 |
| 6 | Przywołanie i przemiana | 8 | 0 | 8 |
| 7 | Wzrok, światło i wykrywanie | 5 | 7 | 12 |
| 8 | Obszary i kontrola | 0 | 14 | 14 |
| 9 | Podróże, pojemniki i przestrzeń | 0 | 16 | 16 |
| 10 | Rozwój i długotrwałe zmiany | 0 | 6 | 6 |
| 11 | Klątwy i dostrojenie | 3 | 2 | 5 |
| 12 | Losowe wyniki i wyjątki fabularne | 2 | 13 | 15 |

## 1. Czary i ładunki (27)

Wspólny wybór czaru, kosztu, ST, odnowienia i ryzyka zniszczenia po ostatnim użyciu.

| Nr SRD | Przedmiot | Stan | Zakres i uwagi |
|---:|---|---|---|
| 83 | Kapelusz przebrania | Część | Hat of Disguise · Zmiana widocznego imienia pionka na godzinę. Wygląd i wykrycie iluzji ustala MG. |
| 86 | Hełm języków | Część | Helm of Comprehending Languages · Rozumienie języków na karcie przez godzinę. Treść tłumaczenia podaje MG. |
| 87 | Hełm telepatii | Część | Helm of Telepathy · Detect Thoughts bez limitu. Suggestion raz do świtu podczas koncentracji. MG obsługuje wiadomości i sprawdza tożsamość celu. |
| 104 | Buława grozy | Część | Mace of Terror · 3 ładunki, odnowa 1d3. Wybór celów, strach i ponowne rzuty. MG pilnuje ucieczki i ograniczeń akcji. |
| 111 | Medalion myśli | Część | Medallion of Thoughts · 3 ładunki, odnowa 1d3, koncentracja. MG obsługuje sondę i treść myśli. |
| 116 | Naszyjnik modlitw | Część | Necklace of Prayer Beads · 6 przykładowych korali, 7 mocy za akcję dodatkową. Piętno wzmacnia trafienie, chmura daje lot, przybysz otrzymuje kartę MG. Warunki pomocy oraz część przywracania ustala MG. |
| 122 | Perła mocy | Część | Pearl of Power · wybór zużytego slotu i limit odzyskanego kręgu 3. Wymaga wolnego miejsca w puli docelowej. |
| 127 | Piszczałki grozy | Część | Pipes of Haunting · wymóg biegłości, strach, odnowa 1d3. MG rozlicza słyszalność i odporność na dobę. |
| 148 | Pierścień zwierząt | Część | Ring of Animal Influence · 3 moce, odnowa 1d3. Mowa bestii na karcie. Rozmowa i reakcja zwierząt należą do MG. |
| 164 | Telekineza | Część | Ring of Telekinesis · bez limitu, tylko cel typu obiekt, koncentracja. MG przesuwa obiekt i sprawdza, czy jest noszony. |
| 178 | Berło rozkazów | Część | Rod of Rulership · cele do 120 stóp, ST 15, zauroczenie 8 h. MG rozlicza wcześniejsze zakończenie. |
| 188 | Zwój zaklęcia | Część | Spell Scroll · wybór czaru w Kuźni, przykładowo Fireball. Lista klas, test dla wyższego kręgu, zużycie sztuki. Kopiowanie do księgi rozlicza MG. |
| 191 | Kostur zauroczenia | Część | Staff of Charming · 3 moce, odnowa 1d8+2, utrata magii na 1. MG rozlicza reakcje i rozkazy. |
| 192 | Kostur ognia | Część | Staff of Fire · odporność, 3 czary, koszty 1/3/4. MG rozlicza ponowne obrażenia i wariant kołowy ściany. |
| 193 | Kostur mrozu | Część | Staff of Frost · odporność, 4 czary i dwa typy obrażeń burzy. MG rozlicza niszczenie ściany i trudny teren. |
| 194 | Kostur leczenia | Część | Staff of Healing · leczenie do kręgu 4, usuwanie stanu, leczenie grupowe. MG sprawdza choroby i skupienie grupy wokół punktu. |
| 195 | Kostur potęgi | Część | Staff of Power · 9 czarów, premie +2, odnowa i wyniki 1/20. Rozbicie, bariera i prosta ściana mocy. Wzmocnienie ciosu oraz inne kształty ściany rozlicza MG. |
| 197 | Kostur owadów | Część | Staff of Swarming Insects · Wybór gatunku i liczby owadów, uproszczone karty, koncentracja. MG potwierdza obecność owadów i prowadzi ruch chmury. |
| 198 | Kostur magów | Część | Staff of the Magi · 19 mocy, 50 ładunków, 6 darmowych czarów. Absorpcja i rozbicie, żywiołak, ognista kula, obiekty oraz zmiana planu. MG wskazuje miejsce powrotu i rozstrzyga interakcje poza mapą. |
| 200 | Kostur lasu | Część | Staff of the Woodlands · 9 mocy, w tym drzewo, przebudzenie, mowa roślin i bestii, zmiana terenu i lokalizowanie na mapie. Rozmowy prowadzi MG. |
| 201 | Kostur burzy | Część | Staff of Thunder and Lightning · dwa wyładowania z osobnymi użyciami. MG rozlicza efekty trafień i wyładowanie łączone. |
| 215 | Trójząb ryb | Część | Trident of Fish Command · weryfikacja bestii z tagiem swim lub aquatic, ST 15, zauroczenie i koncentracja. MG rozlicza rozkazy i ponowne rzuty po obrażeniach. |
| 219 | Różdżka więzów | Część | Wand of Binding · Hold Person i Hold Monster za 2/5, ST 17. MG rozlicza reakcję przy uwalnianiu. |
| 221 | Różdżka strachu | Część | Wand of Fear · 1 za rozkaz, 2 za stożek strachu. MG rozlicza wymuszony ruch i rozkaz. |
| 227 | Polimorfia | Część | Wand of Polymorph · wybór dostępnej bestii, zgoda lub obrona, przemiana i koncentracja. Model formy wykorzystuje Wild Shape, MG sprawdza CR potwora i wyjątki. |
| 230 | Pajęczyna | Część | Wand of Web · obszar i unieruchomienie przy rzuceniu. MG rozlicza późniejsze wejścia, ogień i wyrwanie się. |
| 233 | Wachlarz | Część | Wind Fan · linia, ST 13, pierwsze odepchnięcie i ryzyko +20% za każde przeciążenie. MG pilnuje kolejnych rund i zmiany kierunku. |

## 2. Mikstury, oleje i efekty czasowe (11)

Czas działania, kilka efektów na jednym celu, warunek zakończenia i zużycie dawki.

| Nr SRD | Przedmiot | Stan | Zakres i uwagi |
|---:|---|---|---|
| 59 | Pył kichania | Część | Pył kichania i duszenia · promień 30 stóp, ST 15 KON, obezwładnienie, ponawianie obrony i utrata HP po wyczerpaniu oddechu. Oddychanie przybliżone na podstawie typu istoty. |
| 119 | Olej eteryczności | Część | Olej eteryczności · dotyk, dodatkowe dawki dla dużych celów. Przejście przez zamknięte obiekty i blokada ataków. Bez drugiej mapy i pełnej obsługi granicy planów. |
| 121 | Śliski olej | Część | Śliski olej · swoboda ruchu lub śliski kwadrat pod użytkownikiem. ST ustawiane w recepturze. System sprawdza pole docelowe ruchu i koniec tury. |
| 126 | Napój miłości | Część | Napój miłości · przez 10 minut wskaż pierwszą widzianą istotę. Godzina zauroczenia. MG potwierdza kolejność i odgrywanie. |
| 131 | Napój przyjaźni zwierząt | Część | Mikstura przyjaźni zwierząt · kolejne użycia za akcję przez godzinę. Zasięg 30 stóp, bestia z INT do 3, ST 13 MDR. Każde obrażenia przerywają efekt. |
| 132 | Napój jasnowidzenia | Część | Mikstura jasnowidzenia · punkt obserwacji w obrębie sceny. Pokazuje widoczne pionki w promieniu 30 stóp przez mgłę. MG rozstrzyga słuch i znajomość miejsca. |
| 133 | Napój wspinaczki | Część | Mikstura wspinaczki · przewaga w teście Atletyki po wskazaniu okoliczności. Ruch z prędkością chodu. Ukształtowanie terenu ocenia MG. |
| 136 | Postać gazowa | Część | Mikstura postaci gazowej · lot 10 stóp, przejście przez obiekty, odporność na niemagiczne obrażenia, blokada ataków i czarów, koniec za akcję dodatkową. MG ocenia szczeliny. |
| 142 | Czytanie myśli | Część | Mikstura czytania myśli · wybór celu, powierzchowne myśli i głęboka sonda z obroną ST 13. Treść myśli i przeszkody określa MG. |
| 143 | Trucizna | Część | Mikstura trucizny · obrażenia początkowe i cykliczne, obrona ST 13 zmniejsza pulę. MG maskuje przedmiot przed identyfikacją. |
| 147 | Maść | Część | Maść regenerująca · jedna sztuka to dawka. Leczenie 2d8+2, usuwa zatrucie i efekty z tagiem disease. Liczbę dawek w słoiku ustala MG. |

## 3. Broń i efekty trafienia (8)

Rzut obronny po trafieniu, cele określonego typu, krytyki, powrót broni i wyzwalanie ładunków.

| Nr SRD | Przedmiot | Stan | Zakres i uwagi |
|---:|---|---|---|
| 12 | Strzała zagłady | Część | Arrow of Slaying · 6d10 po zadaniu obrażeń wybranemu typowi, KON ST 17 o połowę. Odzysk strzały rozlicza MG. |
| 48 | Tańczący miecz | Część | Dancing Sword · Ataki bonusowe i powrót po czwartym. Pozycja liczona względem celu, bez osobnego pionka. |
| 72 | Mroźne ostrze | Część | Frost Brand · Zimno, odporność i gaszenie podpalenia w promieniu 30 stóp. Temperaturę i ogniska na ilustracji ocenia MG. |
| 81 | Młot piorunów | Część | Hammer of Thunderbolts · Pas i rękawice do dostrojenia, SIŁ +4 do 30, śmiertelne trafienie olbrzyma, rzut z ogłuszeniem. Odzysk ręczny. |
| 89 | Święty mściciel | Część | Holy Avenger · 2d10 przeciw nieumarłym i czartom. Aura 10 lub 30 stóp według właściciela i pionków bohaterów. |
| 99 | Oszczep błyskawicy | Część | Javelin of Lightning · Linia 120 stóp z obroną ZR ST 13 po drodze. Po rzucie wyposaż ponownie. |
| 165 | Taran | Część | Ring of the Ram · 1–3 ładunki, odrzut i obrażenia. Dla obiektu test SIŁ, którego wynik ocenia MG. |
| 218 | Ścinające ostrze | Część | Vorpal Sword · Ignorowanie odporności na cięcie, naturalne 20 i wyjątek 6d8. MG wskazuje szczególne wyjątki, np. rozmiar i wiele głów. |

## 4. Ruch i środowisko (8)

Tryby ruchu, prędkość, lot na czas, obciążenie i wpływ otoczenia.

| Nr SRD | Przedmiot | Stan | Zakres i uwagi |
|---:|---|---|---|
| 22 | Buty lewitacji | Część | Boots of Levitation · Akcja, koncentracja do 10 minut i 20 stóp ruchu pionowego. Utrata koncentracji sprowadza na ziemię. Przy ścianie wybierz wspinaczkę, punkt podparcia ocenia MG. |
| 24 | Buty kroków i skoków | Część | Boots of Striding and Springing · Minimum 30 stóp, pominięcie zadeklarowanej kary, skok w dal ×3. Skok wzwyż pokazuje limit, przestrzeń nad głową i koszt pionowy ocenia MG. |
| 31 | Latająca miotła | Część | Broom of Flying · Lot 50 stóp, ponad 200 lb tylko 30, powyżej 400 blokada. MG rozlicza samodzielny lot miotły i przywołanie. |
| 34 | Latający dywan | Część | Carpet of Flying · Cztery rozmiary, połowa prędkości powyżej nominalnego udźwigu, podwójny udźwig jest granicą. MG prowadzi dodatkowych pasażerów i zdalne sterowanie. |
| 38 | Płaszcz pająka | Część | Cloak of Arachnida · Odporność na truciznę, chód po ścianach i ochrona przed uwięzieniem przez Web. Web ST 13 raz na świt, wariant 40 stóp. Ponowne wejście i wyrwanie się rozstrzyga MG. |
| 92 | Podkowy zefiru | Część | Horseshoes of a Zephyr · Kopyta, przejście po cieczach, pominięcie trudnego terenu i marsz do 12 h. Ślady oraz kontakt z powierzchnią rozstrzyga MG. |
| 114 | Naszyjnik adaptacji | Część | Necklace of Adaptation · Oddychanie w każdym środowisku. Przewaga w teście gazu i przy obronie przed rozpoznanymi gazami. MG rozpoznaje nietypowe źródła i rozlicza skutki ręcznych testów. |
| 180 | Lina wspinaczki | Część | Rope of Climbing · Akcja i komenda bonusowa, ruch 10 stóp na turę, węzły i przewaga, mocowanie, udźwig, KP 20, 20 HP i regeneracja. Punkt zaczepienia i trafienie w linę wskazuje MG. |

## 5. Pancerze, reakcje i aury (7)

Warunkowa KP, przechwytywanie ataków, reakcje na czar i aury zależne od zasięgu.

| Nr SRD | Przedmiot | Stan | Zakres i uwagi |
|---:|---|---|---|
| 5 | Animowana tarcza | Część | Animated Shield · Akcja dodatkowa zwalnia rękę na 10 rund. Po zakończeniu MG rozstrzyga konflikt zajętej dłoni. |
| 55 | Smocza łuska | Część | Dragon Scale Mail · 10 kolorów, KP, odporność i przewaga przeciw oddechowi i strachowi smoka. Skan wymaga oznaczenia smoka i koloru. Poza sceną rozstrzyga MG. |
| 78 | Rękawice chwytania pocisków | Część | Gloves of Missile Snaring · Wolną ręką zmniejszasz obrażenia pocisku o 1k10 + modyfikator Zręczności. MG ustala rozmiar i odzyskanie pocisku. |
| 151 | Pierścień uniku | Część | Ring of Evasion · Reakcja zamienia nieudaną obronę Zręcznością w sukces. 3 ładunki, odnowienie 1k3 o świcie. Rzuty poza automatycznym rozliczeniem obsługuje MG. |
| 176 | Berło czujności | Część | Rod of Alertness · Przewaga w inicjatywie i percepcji, 4 wykrycia, światło i aura +1 KP i obrony wokół berła. MG rozstrzyga nietypowe sojusze i przeszkody. |
| 182 | Skarabeusz ochrony | Część | Scarab of Protection · Przewaga przeciw czarom i 12 reakcji po porażce przeciw nekromancji lub nieumarłym. Ostatnie użycie niszczy przedmiot. Rzuty poza automatyczną walką obsługuje MG. |
| 185 | Tarcza przyciągania pocisków | Część | Shield of Missile Attraction · Odporność na broń dystansową i automatyczne przekierowanie w promieniu 10 stóp. Klątwa wiąże tarczę do zdjęcia klątwy. MG rozstrzyga zbieg kilku tarcz. |

## 6. Przywołanie i przemiana (8)

Czas istnienia, własna inicjatywa, polecenia, odwołanie i odnowienie po kilku dniach.

| Nr SRD | Przedmiot | Stan | Zakres i uwagi |
|---:|---|---|---|
| 6 | Mechaniczny krab | Część | Apparatus of the Crab · Pionek konstruktu, 200 PŻ, KP 20, ruch i dwa ataki. MG prowadzi pasażerów, dźwignie, zapas powietrza i głębokość. |
| 32 | Świeca przywołania | Część | Candle of Invocation · 240 minut światła, przewaga w promieniu 30 stóp i zachowanie slotu 1. kręgu kapłana lub druida. Trzy uproszczone charaktery. Bramę i zgodność bóstwa ocenia MG. |
| 42 | Płaszcz nietoperza | Część | Cloak of the Bat · Przewaga w skradaniu, lot 40 stóp, przemiana z koncentracją do godziny. MG ocenia półmrok i zajęcie dłoni. |
| 62 | Butelka ifryta | Część | Efreeti Bottle · Pierwszy k100 ustala wynik. Wrogi ifryt na 5 rund, służba albo życzenia. MG rozlicza życzenia i moment pojawienia się. |
| 69 | Magiczna figurka | Część | Figurine of Wondrous Power · 11 wariantów. Minuty i wielodniowa odnowa. MG rozlicza specjalne moce, godziny kozy podróżnej i osobne użycia lwów. |
| 128 | Piszczałki szczurów | Część | Pipes of the Sewers · Biegłość w instrumencie dętym, akcja i bonus, 1–3 roje pod kontrolą MG, odnowa 1k3. MG rozlicza dostępność i testy kontroli. |
| 150 | Pierścień żywiołów | Część | Ring of Elemental Command · Cztery żywioły i wersje przebudzone, premie przy atakach, 5 ładunków i ST 17. MG zmienia wariant, rozstrzyga języki, przeszkody i szczególne efekty czarów. |
| 199 | Kostur pytona | Część | Staff of the Python · Dusiciel, rozkaz do 60 stóp, powrót za bonus, zniszczenie przy 0 PŻ. MG obsługuje chwyt, odłożenie kostura na mapie i ograniczenie użycia dłoni. |

## 7. Wzrok, światło i wykrywanie (12)

Oświetlenie jako warunek, widzenie specjalne, ujawnianie ukrytych celów i testy obserwatorów.

| Nr SRD | Przedmiot | Stan | Zakres i uwagi |
|---:|---|---|---|
| 40 | Elfi płaszcz | Część | Przewaga przy ukrywaniu z kapturem. Akcję kaptura i utrudnienie dla obserwatorów rozlicza MG. |
| 77 | Iluzoryczna skóra | Część | KP. Wygląd ręcznie |
| 170 | Szata oczu | Część | Widzenie w ciemności min. 120 stóp i przewaga przy obserwacji wzrokowej. Pozostałe efekty wzroku i światła rozlicza MG. |
| 220 | Wykrywanie wrogów | Część | Baza i ładunki. Sprawdź listę czarów i reguły szczególne |
| 228 | Wykrywanie sekretów | Część | Baza i ładunki. Sprawdź listę czarów i reguły szczególne |
| 44 | Kryształowa kula | MG | Do sprawdzenia z zasadami SRD |
| 74 | Klejnot blasku | MG | Do sprawdzenia z zasadami SRD |
| 75 | Klejnot widzenia | MG | Do sprawdzenia z zasadami SRD |
| 85 | Hełm blasku | MG | Do sprawdzenia z zasadami SRD |
| 100 | Latarnia ujawniania | MG | Do sprawdzenia z zasadami SRD |
| 154 | Pierścień niewidzialności | MG | Do sprawdzenia z zasadami SRD |
| 169 | Widzenie przez ściany | MG | Do sprawdzenia z zasadami SRD |

## 8. Obszary i kontrola (14)

Strefy, linie i stożki, bariery, więzy, powtarzane rzuty i niszczenie obiektów.

| Nr SRD | Przedmiot | Stan | Zakres i uwagi |
|---:|---|---|---|
| 17 | Kula mocy | MG | Do sprawdzenia z zasadami SRD |
| 45 | Kostka mocy | MG | Do sprawdzenia z zasadami SRD |
| 49 | Dzban wody | MG | Do sprawdzenia z zasadami SRD |
| 54 | Kajdany wymiarów | MG | Do sprawdzenia z zasadami SRD |
| 64 | Butelka dymu | MG | Do sprawdzenia z zasadami SRD |
| 90 | Róg huku | MG | Do sprawdzenia z zasadami SRD |
| 94 | Nieruchomy pręt | MG | Do sprawdzenia z zasadami SRD |
| 95 | Twierdza | MG | Do sprawdzenia z zasadami SRD |
| 97 | Żelazne więzy | MG | Do sprawdzenia z zasadami SRD |
| 160 | Spadające gwiazdy | MG | Do sprawdzenia z zasadami SRD |
| 171 | Szata kolorów | MG | Do sprawdzenia z zasadami SRD |
| 181 | Lina oplatania | MG | Do sprawdzenia z zasadami SRD |
| 190 | Kula unicestwienia | MG | Do sprawdzenia z zasadami SRD |
| 210 | Talizman kuli | MG | Do sprawdzenia z zasadami SRD |

## 9. Podróże, pojemniki i przestrzeń (16)

Przenoszenie między scenami, przechowywanie, waga, pojemność i uwięzienie.

| Nr SRD | Przedmiot | Stan | Zakres i uwagi |
|---:|---|---|---|
| 4 | Amulet planów | MG | Do sprawdzenia z zasadami SRD |
| 14 | Pożerający worek | MG | Do sprawdzenia z zasadami SRD |
| 15 | Torba przechowywania | MG | Do sprawdzenia z zasadami SRD |
| 33 | Peleryna teleportacji | MG | Do sprawdzenia z zasadami SRD |
| 46 | Sześcienna brama | MG | Do sprawdzenia z zasadami SRD |
| 61 | Pojemny kołczan | MG | Do sprawdzenia z zasadami SRD |
| 71 | Składana łódź | MG | Do sprawdzenia z zasadami SRD |
| 82 | Poręczny plecak | MG | Do sprawdzenia z zasadami SRD |
| 88 | Hełm teleportacji | MG | Do sprawdzenia z zasadami SRD |
| 98 | Żelazna flaszka | MG | Do sprawdzenia z zasadami SRD |
| 112 | Lustro więzienia | MG | Do sprawdzenia z zasadami SRD |
| 129 | Płyta eteryczności | MG | Do sprawdzenia z zasadami SRD |
| 130 | Przenośna dziura | MG | Do sprawdzenia z zasadami SRD |
| 172 | Szata gwiazd | MG | Do sprawdzenia z zasadami SRD |
| 179 | Berło schronienia | MG | Do sprawdzenia z zasadami SRD |
| 232 | Studnia światów | MG | Do sprawdzenia z zasadami SRD |

## 10. Rozwój i długotrwałe zmiany (6)

Czas lektury, trwałe zwiększenie cechy i limitu, jednorazowa korzyść.

| Nr SRD | Przedmiot | Stan | Zakres i uwagi |
|---:|---|---|---|
| 106 | Podręcznik zdrowia | MG | Do sprawdzenia z zasadami SRD |
| 107 | Podręcznik siły | MG | Do sprawdzenia z zasadami SRD |
| 109 | Podręcznik zręczności | MG | Do sprawdzenia z zasadami SRD |
| 212 | Tom intelektu | MG | Do sprawdzenia z zasadami SRD |
| 213 | Tom charyzmy | MG | Do sprawdzenia z zasadami SRD |
| 214 | Tom mądrości | MG | Do sprawdzenia z zasadami SRD |

## 11. Klątwy i dostrojenie (5)

Ukryte właściwości, wymagania wobec właściciela, wymuszone zachowanie i wyjątki.

| Nr SRD | Przedmiot | Stan | Zakres i uwagi |
|---:|---|---|---|
| 10 | Pancerz podatności | Część | Wzorzec Płyta podatności. Więź blokuje zdjęcie, a MG usuwa klątwę z tej kopii. Wariant stołowy ujawnia klątwę od razu. |
| 20 | Topór berserkera | Część | Umagicznienie i związanie broni. Szał i zmiany maksymalnego HP ręcznie. |
| 53 | Demoniczny pancerz | Część | KP. Klątwa ręcznie |
| 209 | Talizman dobra | MG | Do sprawdzenia z zasadami SRD |
| 211 | Talizman zła | MG | Do sprawdzenia z zasadami SRD |

## 12. Losowe wyniki i wyjątki fabularne (15)

Tabele wyników, tryby, życzenia i decyzje MG. Rozliczać osobno po wdrożeniu wspólnych bloczków.

| Nr SRD | Przedmiot | Stan | Zakres i uwagi |
|---:|---|---|---|
| 96 | Kamień Ioun | Część | Dziesięć wariantów obejmuje sześć cech +2 do 20, KP +1, biegłość +1, magazyn trzech kręgów i odzyskanie 15 HP co godzinę. Akcja orbitowania, przechwycenie, pochłanianie, Awareness i Sustenance pozostają do wdrożenia. |
| 101 | Ostrze szczęścia | Część | Premie, ograniczona pula. Życzenia ręcznie |
| 13 | Worek fasoli | MG | Do sprawdzenia z zasadami SRD |
| 36 | Dzwonek otwarcia | MG | Do sprawdzenia z zasadami SRD |
| 50 | Talia iluzji | MG | Do sprawdzenia z zasadami SRD |
| 51 | Talia wielu rzeczy | MG | Do sprawdzenia z zasadami SRD |
| 58 | Pył osuszania | MG | Do sprawdzenia z zasadami SRD |
| 68 | Piórko | MG | Do sprawdzenia z zasadami SRD |
| 110 | Magiczne pigmenty | MG | Do sprawdzenia z zasadami SRD |
| 166 | Trzy życzenia | MG | Do sprawdzenia z zasadami SRD |
| 174 | Szata przedmiotów | MG | Do sprawdzenia z zasadami SRD |
| 177 | Berło władcy | MG | Do sprawdzenia z zasadami SRD |
| 187 | Klej | MG | Do sprawdzenia z zasadami SRD |
| 216 | Rozpuszczalnik | MG | Do sprawdzenia z zasadami SRD |
| 231 | Różdżka cudów | MG | Do sprawdzenia z zasadami SRD |
