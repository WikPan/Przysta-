# Kuźnia • czary i ładunki

**32 wzorce · 89 przypisanych mocy.** Nowe mechaniki użytkowe obejmują 23 przypisania. Liczba mocy oznaczonych jako całkowicie ręczne wynosi 0. Zakres automatyzacji i decyzje MG opisano poniżej.

## Absorpcja i eksplozje

Dodaj do przedmiotu zdolność z ładunkami. Wybierz bloczki Absorpcja czarów i Eksplozja ładunków. Działają na pierwszej puli. Można zmienić przelicznik za krąg, reakcję na przepełnienie, typ obrażeń, mnożnik, ST, promień i szansę ucieczki. Dla czarów czasowych i obszarowych ustawisz też liczbę rund oraz rozmiar strefy.

W walce użyj reakcji Pochłoń przed zatwierdzeniem skutku. Pomiń zamyka powiadomienie, MG kończy okno reakcji. Automatyczna absorpcja dotyczy akcji z jednym odbiorcą na liście celów, z wyłączeniem obszarów. Wariant z eksplozją liczy również ładunki nadmiarowe. Domyślne kostury mają trzy pasy co 10 stóp, mnożniki 8/6/4 i ST 17. Właściciel ma 50% szans na zmianę planu, w przeciwnym razie otrzymuje 16 za ładunek.

## Zakres działania

Przywołania mają uproszczone statystyki i atak. MG potwierdza dostępność składników i istot, prowadzi rozmowy oraz ustala zapłatę. Przeniesienie na inny plan ukrywa pionek i blokuje działania do przywrócenia przez MG. Wybieraj wyłącznie chętne cele. Aplikacja nie tworzy map innych planów.

Drzwi i zamki wymagają pionka typu obiekt. Przejście działa na zamknięte obiekty, bez edycji tła mapy. Ręka obsługuje otwieranie i zamykanie. Ściana ma postać prostego odcinka. Rośliny zmieniają koszt ruchu według pola docelowego. Kula pozwala taranować wskazany cel. Drzewo zachowuje położenie w przedmiocie. Lokalizowanie obejmuje bieżącą scenę. Wykrycie iluzji, interpretację języków i warianty spoza tych reguł rozstrzyga MG.

Wybierz wzorzec z katalogu, a potem zdolność. Ustaw koszt, sposób aktywacji i warunki w prawym panelu. Koszt 0 daje użycie bez wydawania ładunków. Wspólne oznaczenie P1 lub P2 w obrębie jednego przedmiotu oznacza wspólny licznik. Numer puli pochodzi od pierwszej podłączonej zdolności.

Przed użyciem wyposaż przedmiot i dostrój go, jeśli jest to wymagane. W panelu walki wybierz moc. Świt rozlicza MG osobno od odpoczynku.

Wartości pochodzą z katalogu gry. [Reguły SRD 5e](https://5e.d20srd.org/srd/magicItems/magicItemsAToZ.htm). Zestawienie odtworzysz przez `npx tsx src/scripts/charged-report.ts`.

## Diadem promieni · Circlet of Blasting

SRD 37 · Wzorzec. Scorching Ray +5, raz do świtu.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Scorching Ray | 2 | Akcja | 1 | P1 · 1 | Pełna | — |

## Oczy zauroczenia · Eyes of Charming

SRD 65 · Wzorzec. 3 użycia, humanoid do 30 stóp, ST 13. Wzajemną widoczność sprawdza MG.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Charm Person | 1 | Akcja | 1 | P1 · 3 | Pełna | — |

## Kapelusz przebrania · Hat of Disguise

SRD 83 · Część. Zmiana widocznego imienia pionka na godzinę. Wygląd i wykrycie iluzji ustala MG.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Disguise Self | 1 | Akcja | Bez limitu | — | — | Zmienia imię pionka do wygaśnięcia iluzji. |

## Hełm języków · Helm of Comprehending Languages

SRD 86 · Część. Rozumienie języków na karcie przez godzinę. Treść tłumaczenia podaje MG.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Comprehend Languages | 1 | Akcja | Bez limitu | — | — | Rozumiesz mowę i pismo we wszystkich językach. |

## Hełm telepatii · Helm of Telepathy

SRD 87 · Część. Detect Thoughts bez limitu. Suggestion raz do świtu podczas koncentracji. MG obsługuje wiadomości i sprawdza tożsamość celu.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Detect Thoughts | 2 | Akcja | Bez limitu | — | — | Koncentracja |
| Suggestion | 2 | Akcja | 1 | P1 · 1 | Pełna | Koncentracja |

## Buława grozy · Mace of Terror

SRD 104 · Część. 3 ładunki, odnowa 1d3. Wybór celów, strach i ponowne rzuty. MG pilnuje ucieczki i ograniczeń akcji.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Fala grozy | — | Akcja | 1 | P1 · 3 | 1d3 | — |

## Medalion myśli · Medallion of Thoughts

SRD 111 · Część. 3 ładunki, odnowa 1d3, koncentracja. MG obsługuje sondę i treść myśli.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Detect Thoughts | 2 | Akcja | 1 | P1 · 3 | 1d3 | Koncentracja |

## Naszyjnik kul ognia · Necklace of Fireballs

SRD 115 · Wzorzec. zasięg 60 stóp, ST 15. Przykład z 6 koralami. Ustaw wynik 1d6+3 w puli. Kręgi od 3 do 9.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Fireball | 3 | Akcja | 1 + 1 za krąg | P1 · 6 | Brak | — |

## Naszyjnik modlitw · Necklace of Prayer Beads

SRD 116 · Część. 6 przykładowych korali, 7 mocy za akcję dodatkową. Piętno wzmacnia trafienie, chmura daje lot, przybysz otrzymuje kartę MG. Warunki pomocy oraz część przywracania ustala MG.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Bless | 1 | Dodatkowa | 1 | P1 · 1 | Pełna | Koncentracja |
| Cure Wounds | 2 | Dodatkowa | 1 | P2 · 1 | Pełna | — |
| Lesser Restoration | 2 | Dodatkowa | 1 | P2 · 1 | Pełna | — |
| Greater Restoration | 5 | Dodatkowa | 1 | P4 · 1 | Pełna | — |
| Branding Smite | 2 | Dodatkowa | 1 | P5 · 1 | Pełna | Koncentracja · Następne trafienie bronią zadaje dodatkowe 2d6 światłości i ujawnia cel. |
| Planar Ally | 6 | Dodatkowa | 1 | P6 · 1 | Pełna | Przywołaj istotę pod kontrolą MG. Uzgodnij warunki pomocy. |
| Wind Walk | 6 | Dodatkowa | 1 | P7 · 1 | Pełna | Lot 300 stóp. W chmurze możesz wykonać sprint albo rozpocząć powrót. |

## Perła mocy · Pearl of Power

SRD 122 · Część. wybór zużytego slotu i limit odzyskanego kręgu 3. Wymaga wolnego miejsca w puli docelowej.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Odzyskaj slot | — | Akcja | 1 | P1 · 1 | Pełna | — |

## Piszczałki grozy · Pipes of Haunting

SRD 127 · Część. wymóg biegłości, strach, odnowa 1d3. MG rozlicza słyszalność i odporność na dobę.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Fala grozy | — | Akcja | 1 | P1 · 3 | 1d3 | — |

## Pierścień zwierząt · Ring of Animal Influence

SRD 148 · Część. 3 moce, odnowa 1d3. Mowa bestii na karcie. Rozmowa i reakcja zwierząt należą do MG.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Animal Friendship | 1 | Akcja | 1 | P1 · 3 | 1d3 | — |
| Fear | 3 | Akcja | 1 | P1 · 3 | 1d3 | Koncentracja |
| Speak with Animals | 1 | Akcja | 1 | P1 · 3 | 1d3 | Porozumiewasz się z bestiami. |

## Pierścień skoku · Ring of Jumping

SRD 155 · Wzorzec. skok ×3 na siebie za akcję dodatkową bez limitu. Silnik liczy skok w dal.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Jump | 1 | Dodatkowa | Bez limitu | — | — | — |

## Telekineza · Ring of Telekinesis

SRD 164 · Część. bez limitu, tylko cel typu obiekt, koncentracja. MG przesuwa obiekt i sprawdza, czy jest noszony.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Telekinesis | 5 | Akcja | Bez limitu | — | — | Koncentracja |

## Berło rozkazów · Rod of Rulership

SRD 178 · Część. cele do 120 stóp, ST 15, zauroczenie 8 h. MG rozlicza wcześniejsze zakończenie.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Rozkaz posłuszeństwa | — | Akcja | 1 | P1 · 1 | Pełna | — |

## Zwój zaklęcia · Spell Scroll

SRD 188 · Część. wybór czaru w Kuźni, przykładowo Fireball. Lista klas, test dla wyższego kręgu, zużycie sztuki. Kopiowanie do księgi rozlicza MG.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Fireball | 3 | Akcja | 1 | P1 · 1 | Brak | — |

## Kostur zauroczenia · Staff of Charming

SRD 191 · Część. 3 moce, odnowa 1d8+2, utrata magii na 1. MG rozlicza reakcje i rozkazy.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Charm Person | 1 | Akcja | 1 | P1 · 10 | 1d8+2 | — |
| Command | 1 | Akcja | 1 | P1 · 10 | 1d8+2 | — |
| Comprehend Languages | 1 | Akcja | 1 | P1 · 10 | 1d8+2 | Rozumiesz mowę i pismo we wszystkich językach. |

## Kostur ognia · Staff of Fire

SRD 192 · Część. odporność, 3 czary, koszty 1/3/4. MG rozlicza ponowne obrażenia i wariant kołowy ściany.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Burning Hands | 1 | Akcja | 1 | P1 · 10 | 1d6+4 | — |
| Fireball | 3 | Akcja | 3 | P1 · 10 | 1d6+4 | — |
| Wall of Fire | 4 | Akcja | 4 | P1 · 10 | 1d6+4 | Koncentracja |

## Kostur mrozu · Staff of Frost

SRD 193 · Część. odporność, 4 czary i dwa typy obrażeń burzy. MG rozlicza niszczenie ściany i trudny teren.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Cone of Cold | 5 | Akcja | 5 | P1 · 10 | 1d6+4 | — |
| Fog Cloud | 1 | Akcja | 1 | P1 · 10 | 1d6+4 | Koncentracja |
| Ice Storm | 4 | Akcja | 4 | P1 · 10 | 1d6+4 | — |
| Wall of Ice | 6 | Akcja | 4 | P1 · 10 | 1d6+4 | Koncentracja |

## Kostur leczenia · Staff of Healing

SRD 194 · Część. leczenie do kręgu 4, usuwanie stanu, leczenie grupowe. MG sprawdza choroby i skupienie grupy wokół punktu.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Cure Wounds | 1 | Akcja | 1 + 1 za krąg | P1 · 10 | 1d6+4 | — |
| Lesser Restoration | 2 | Akcja | 2 | P1 · 10 | 1d6+4 | — |
| Mass Cure Wounds | 5 | Akcja | 5 | P1 · 10 | 1d6+4 | — |

## Kostur potęgi · Staff of Power

SRD 195 · Część. 9 czarów, premie +2, odnowa i wyniki 1/20. Rozbicie, bariera i prosta ściana mocy. Wzmocnienie ciosu oraz inne kształty ściany rozlicza MG.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Cone of Cold | 5 | Akcja | 5 | P1 · 20 | 2d8+4 | — |
| Fireball | 5 | Akcja | 5 | P1 · 20 | 2d8+4 | — |
| Globe of Invulnerability | 6 | Akcja | 6 | P1 · 20 | 2d8+4 | Koncentracja · Bariera blokuje czary niższych kręgów z zewnątrz. |
| Hold Monster | 5 | Akcja | 5 | P1 · 20 | 2d8+4 | Koncentracja |
| Levitate | 2 | Akcja | 2 | P1 · 20 | 2d8+4 | Koncentracja |
| Lightning Bolt | 5 | Akcja | 5 | P1 · 20 | 2d8+4 | — |
| Magic Missile | 1 | Akcja | 1 | P1 · 20 | 2d8+4 | — |
| Ray of Enfeeblement | 2 | Akcja | 1 | P1 · 20 | 2d8+4 | Koncentracja |
| Wall of Force | 5 | Akcja | 5 | P1 · 20 | 2d8+4 | Koncentracja · Ściana 100 × 10 stóp blokuje ruch i ataki. |

## Kostur owadów · Staff of Swarming Insects

SRD 197 · Część. Wybór gatunku i liczby owadów, uproszczone karty, koncentracja. MG potwierdza obecność owadów i prowadzi ruch chmury.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Giant Insect | 4 | Akcja | 4 | P1 · 10 | 1d6+4 | Koncentracja · Wybierz gatunek i liczbę owadów obecnych w pobliżu. |
| Insect Plague | 5 | Akcja | 5 | P1 · 10 | 1d6+4 | Koncentracja |
| Insect Cloud | — | Akcja | 1 | P1 · 10 | 1d6+4 | — |

## Kostur magów · Staff of the Magi

SRD 198 · Część. 19 mocy, 50 ładunków, 6 darmowych czarów. Absorpcja i rozbicie, żywiołak, ognista kula, obiekty oraz zmiana planu. MG wskazuje miejsce powrotu i rozstrzyga interakcje poza mapą.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Conjure Elemental | 5 | Akcja | 7 | P1 · 50 | 4d6+2 | Koncentracja · Żywiołak po zerwaniu koncentracji przechodzi pod kontrolę MG. |
| Dispel Magic | 3 | Akcja | 3 | P1 · 50 | 4d6+2 | — |
| Fireball | 7 | Akcja | 7 | P1 · 50 | 4d6+2 | — |
| Flaming Sphere | 2 | Akcja | 2 | P1 · 50 | 4d6+2 | Koncentracja · Koniec tury w pobliżu lub staranowanie · ZR, połowa obrażeń. |
| Ice Storm | 4 | Akcja | 4 | P1 · 50 | 4d6+2 | — |
| Invisibility | 2 | Akcja | 2 | P1 · 50 | 4d6+2 | Koncentracja |
| Knock | 2 | Akcja | 2 | P1 · 50 | 4d6+2 | Otwiera zamek lub wycisza magiczną blokadę na 10 minut. |
| Lightning Bolt | 7 | Akcja | 7 | P1 · 50 | 4d6+2 | — |
| Passwall | 5 | Akcja | 5 | P1 · 50 | 4d6+2 | Tworzy przejście 5 × 20 stóp przez obiekty na mapie. |
| Plane Shift | 7 | Akcja | 7 | P1 · 50 | 4d6+2 | Wybierz plan oraz chętnych towarzyszy. |
| Telekinesis | 5 | Akcja | 5 | P1 · 50 | 4d6+2 | Koncentracja |
| Wall of Fire | 4 | Akcja | 4 | P1 · 50 | 4d6+2 | Koncentracja |
| Web | 2 | Akcja | 2 | P1 · 50 | 4d6+2 | Koncentracja |
| Arcane Lock | 2 | Akcja | Bez limitu | — | — | Zamyka obiekt. Twórca może go otworzyć. |
| Detect Magic | 1 | Akcja | Bez limitu | — | — | Koncentracja |
| Enlarge/Reduce | 2 | Akcja | Bez limitu | — | — | Koncentracja |
| Light | — | Akcja | Bez limitu | — | — | — |
| Mage Hand | — | Akcja | Bez limitu | — | — | Otwiera lub zamyka niezablokowany obiekt z odległości 30 stóp. |
| Protection from Evil and Good | 1 | Akcja | Bez limitu | — | — | Koncentracja · Utrudnia ataki chronionych typów i blokuje strach oraz zauroczenie. |

## Kostur lasu · Staff of the Woodlands

SRD 200 · Część. 9 mocy, w tym drzewo, przebudzenie, mowa roślin i bestii, zmiana terenu i lokalizowanie na mapie. Rozmowy prowadzi MG.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Animal Friendship | 1 | Akcja | 1 | P1 · 10 | 1d6+4 | — |
| Awaken | 5 | Akcja | 5 | P1 · 10 | 1d6+4 | Przebudź bestię lub roślinę z INT do 3. |
| Barkskin | 2 | Akcja | 2 | P1 · 10 | 1d6+4 | Koncentracja |
| Locate Animals or Plants | 2 | Akcja | 2 | P1 · 10 | 1d6+4 | Znajdź najbliższą bestię lub roślinę do 5 mil. |
| Speak with Animals | 1 | Akcja | 1 | P1 · 10 | 1d6+4 | Porozumiewasz się z bestiami. |
| Speak with Plants | 3 | Akcja | 3 | P1 · 10 | 1d6+4 | Mowa roślin i zmiana terenu w promieniu 30 stóp. |
| Wall of Thorns | 6 | Akcja | 6 | P1 · 10 | 1d6+4 | Koncentracja |
| Pass without Trace | 2 | Akcja | Bez limitu | — | — | Koncentracja |
| Tree Form | — | Akcja | 1 | P1 · 10 | 1d6+4 | Posadź wyposażony przedmiot. Akcja przy drzewie przywraca przedmiot. |

## Kostur burzy · Staff of Thunder and Lightning

SRD 201 · Część. dwa wyładowania z osobnymi użyciami. MG rozlicza efekty trafień i wyładowanie łączone.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Lightning Strike | — | Akcja | 1 | P1 · 1 | Pełna | — |
| Grzmot kostura | — | Akcja | 1 | P2 · 1 | Pełna | — |

## Trójząb ryb · Trident of Fish Command

SRD 215 · Część. weryfikacja bestii z tagiem swim lub aquatic, ST 15, zauroczenie i koncentracja. MG rozlicza rozkazy i ponowne rzuty po obrażeniach.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Dominate Beast | 4 | Akcja | 1 | P1 · 3 | 1d3 | Koncentracja |

## Różdżka więzów · Wand of Binding

SRD 219 · Część. Hold Person i Hold Monster za 2/5, ST 17. MG rozlicza reakcję przy uwalnianiu.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Hold Monster | 5 | Akcja | 5 | P1 · 7 | 1d6+1 | Koncentracja |
| Hold Person | 2 | Akcja | 2 | P1 · 7 | 1d6+1 | Koncentracja |

## Różdżka strachu · Wand of Fear

SRD 221 · Część. 1 za rozkaz, 2 za stożek strachu. MG rozlicza wymuszony ruch i rozkaz.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Command | 1 | Akcja | 1 | P1 · 7 | 1d6+1 | — |
| Stożek grozy | — | Akcja | 2 | P1 · 7 | 1d6+1 | — |

## Różdżka paraliżu · Wand of Paralysis

SRD 226 · Wzorzec. 60 stóp, KON ST 15, ponowne rzuty, 7 ładunków, ryzyko na 1.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Promień paraliżu | — | Akcja | 1 | P1 · 7 | 1d6+1 | — |

## Polimorfia · Wand of Polymorph

SRD 227 · Część. wybór dostępnej bestii, zgoda lub obrona, przemiana i koncentracja. Model formy wykorzystuje Wild Shape, MG sprawdza CR potwora i wyjątki.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Polymorph | 4 | Akcja | 1 | P1 · 7 | 1d6+1 | Koncentracja |

## Pajęczyna · Wand of Web

SRD 230 · Część. obszar i unieruchomienie przy rzuceniu. MG rozlicza późniejsze wejścia, ogień i wyrwanie się.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Web | 2 | Akcja | 1 | P1 · 7 | 1d6+1 | Koncentracja |

## Wachlarz · Wind Fan

SRD 233 · Część. linia, ST 13, pierwsze odepchnięcie i ryzyko +20% za każde przeciążenie. MG pilnuje kolejnych rund i zmiany kierunku.

| Moc | Krąg | Aktywacja | Koszt | Pula | Świt | Uwagi |
|---|---:|---|---|---|---|---|
| Gust of Wind | 2 | Akcja | 1 | P1 · 1 | Pełna | Koncentracja |
