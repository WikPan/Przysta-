# Rozwój postaci, klasy i reakcje · etap 21

Stan: 30 listopada 2026. Ten etap rozszerza działający prototyp. Katalog zasad i opisów nadal jest szerszy od automatyzacji. Poniżej podano konkretne zachowania, które wykonuje aplikacja, oraz pozostawione decyzje DM-a.

## Kreator i awans

Nowa postać domyślnie korzysta z prowadzenia przez wymagane wybory. W kroku **Wybory i cechy** dostępne są:

- Listy zaklęć zależne od klasy i jej własnego poziomu. W multiclass wyższy wspólny slot nie pozwala poznać czaru z kręgu niedostępnego danej klasie.
- Wyszukiwanie, filtr kręgu i szkoły, osobne wybory znanych czarów / wpisów księgi i przygotowania. Liczniki i lista braków blokują zatwierdzenie niekompletnego planu.
- Liczba cantripów, znanych czarów i limit przygotowania według podstawowych profili 2014. Eldritch Knight i Arcane Trickster korzystają z listy wizarda oraz ograniczeń szkół; Trickster wymaga Mage Hand.
- ASI albo feat na poziomach właściwych dla klasy. Zapisany ASI nie przyznaje bonusu ponownie przy kolejnym awansie. ASI nie przekracza 20. Szczególne skutki featów nadal mają zakres automatyzacji opisany w ich katalogu.
- Expertise dla barda i rogue'a, wybór dodatkowych języków oraz instrumentów / narzędzi. Background wymaga zamiany biegłości powtarzających wybór klasy.
- Wymagane liczby metamagii, manewrów i invocations, podstawowe warunki invocations oraz Pact Boon. Tome pozwala wybrać trzy dodatkowe cantripy; bard wybiera Magical Secrets z dowolnej listy.
- Automatycznie przygotowane czary Life i Devotion. Fiend rozszerza listę wyboru warlocka, nie przyznaje wszystkich tych czarów za darmo.
- Wyposażenie backgroundu i jego startowe gp, przyznawane raz. Dokładne warianty i masy drobnych przedmiotów można uzupełnić w edytorze ekwipunku. Startowe wyposażenie klasy nadal wybierane jest osobno.

Zaznaczenie **Prowadź przez zaklęcia, ASI i expertise** można wyłączyć dla własnych zasad i starszych kart. Wtedy wymagane wybory rozlicza się z DM-em. Nie należy traktować tego trybu jako walidatora pełnego PHB.

Wybory zapisują się w profilu postaci. Pracownia HTML zawiera katalog potrzebny do utworzenia i awansowania karty bez internetu. Import szkicu do kampanii zachowuje właściciela oraz token. Kopie tego samego czaru w multiclass zachowują własną klasę rzucającą.

## Konkretne mechaniki klasowe

| Mechanika | Zachowanie |
| --- | --- |
| Sneak Attack | Opcja w ataku bronią; finesse / dystans, advantage albo pobliski zdolny do działania sojusznik, bez disadvantage. Dodatkowe d6 i jeden wspólny limit na turę. DM potwierdza sytuację taktyczną. |
| Divine Smite | Wybór slotu przy planowaniu ataku wręcz. Slot schodzi po trafieniu; dodatkowe d8 są podwajane przy krytyku, z dodatkową kością przeciw undead / fiend. |
| Battle Master | Precision Attack dodaje kość do ataku. Trip, Menacing, Disarming i Pushing dodają kość obrażeń po trafieniu i wykonują właściwy save. Trip i Menacing nakładają stan. Przedmiot do upuszczenia i miejsce odepchnięcia wybiera DM. |
| Parry / Rally | Parry w oknie reakcji wydaje reakcję i Superiority Die oraz redukuje obrażenia wręcz. Rally wydaje bonus akcję i kość, przyznając sojusznikowi tymczasowe HP. |
| Champion / Indomitable | Rozszerzony zakres krytyka bronią. Nieudany save można przerzucić w panelu decyzji; zasób schodzi raz, a skutek czeka na przyjęcie wyniku. |
| Jack of All Trades | Połowa proficiency dla testów bez biegłości, w tym inicjatywy. |
| Metamagia | Twinned, Quickened i Subtle oraz Distant, Extended, Heightened, Careful i Empowered. Careful wybiera chronione cele pierwszego save, Heightened pierwszy wskazany cel. Empowered wykonuje jawną, wybraną przy rzucaniu strategię przerzutu kości poniżej średniej, do limitu CHA wspólnego dla czaru; koszt 1 SP przy obrażeniach. |
| Invocations | Agonizing Blast na każdy promień, Eldritch Spear, opcjonalny Repelling Blast dla wskazanych promieni. Wybrane invocations nadają czary bez slotu, z normalnym kosztem akcji i koncentracją. Thirsting Blade i Lifedrinker wymagają oznaczenia broni jako **Broń paktu** w jej edytorze. |
| Wild Shape | Osobne HP formy, statystyki i ataki, limity CR / pływania / latania, czas i zasób short rest. Moon używa bonus akcji. Przedmioty są domyślnie scalone i nie dodają bonusów. Nadmiar obrażeń przechodzi na HP postaci po powrocie. Leczenie trafia w aktywną formę; nieprzytomność ją kończy. Koncentracja pozostaje, o ile nie przerwie jej save albo stan. |

Wild Shape ma obecnie pięć szablonów: kot, wilk, niedźwiedź brunatny, krokodyl i wielki orzeł. Szczególne właściwości, lista widzianych bestii, ruch wspinaczkowy / pływanie oraz dokładna sekwencja Multiattack wymagają potwierdzenia DM-a. Pełny katalog bestii i form żywiołów nie jest gotowy.

## Walka, reakcje i stany

Przy spadku bohatera do 0 HP program śledzi sukcesy, porażki i stabilność. Death save wykonuje się na początku tury; naturalne 1 daje dwie porażki, naturalne 20 przywraca 1 HP. Obrażenia przy 0 HP oraz krytyki dopisują porażki; nadmiar równy maksimum HP powoduje natychmiastową śmierć. Leczenie resetuje liczniki. Poza walką można wywołać death save ręcznie. Lucky / Portent korzystają z tego samego panelu decyzji przed zastosowaniem wyniku.

**Stabilizuj** w akcjach specjalnych wykonuje Medicine DC 10 na celu w dotyku. **Spare the Dying** stabilizuje prawidłowy żywy cel. Zużywanie healer's kit i późniejszy powrót stabilnej postaci do 1 HP po 1d4 godzinach pozostają do dodania.

Ruch opuszczający zasięg broni wręcz otwiera okno ataku okazyjnego. Token czeka na decyzję. Reagujący może otworzyć zwykły panel ataku, wybrać jego dodatki albo przepuścić ruch. Atak wydaje reakcję, gracz nadal zgłasza go do DM-a, a Shield może zatrzymać automatyczne zastosowanie obrażeń. Po rozliczeniu ruch jest kończony, chyba że postać utraciła zdolność ruchu. Disengage i Flyby sowy zapobiegają wyzwalaczowi; odpychanie nie wywołuje ataków okazyjnych.

Automatyczna sugestia przeciwnych stron korzysta z rodzaju tokena oraz rodzica summona. Wrogość, widzenie i zasłony potwierdza DM. Nie ma jeszcze pełnego systemu frakcji, geometrii widzenia ani wyzwalaczy Sentinel / Polearm Master / War Caster. Długie przeciągnięcie tokena nie jest modelem wszystkich przecięć zasięgu po drodze — w trudnej sytuacji wykonaj ruch krótszymi odcinkami.

Stany wpływają na advantage / disadvantage ataku, pobliski atak przeciw prone, krytyk przeciw sparaliżowanej lub nieprzytomnej istocie w zasięgu 5 stóp i automatyczne porażki save STR / DEX. Help w walce daje advantage na kolejny atak odpowiedniego sojusznika przeciw wskazanemu przeciwnikowi. Efekty początku i końca tury oraz wspólne limity zapisują się z kampanią. Wyjątki od widoczności i kierunkowy wpływ przerażenia nadal ocenia DM.

## Zaklęcia i przywołania

319 opisów SRD jest materiałem referencyjnym. Zaklęcie oznaczone jako ręczne nie uzyskuje automatycznej mechaniki od samego opisu. Nowe skonfigurowane przykłady to Eldritch Blast, Scorching Ray, Shatter, Lightning Bolt, Sacred Flame, Poison Spray, Inflict Wounds, Guiding Bolt, False Life i Spare the Dying. Ray of Frost obniża szybkość. Guiding Bolt daje advantage na kolejny atak. Przy promieniach można wskazać jeden cel dla wszystkich lub rozdzielić je licznikami; każdy promień ma własny atak i obrażenia, a koszt czaru schodzi raz.

Animate Dead zapisuje kontrolę na 1440 minut. Ponowne rzucenie w trybie odnowienia wybiera do 4 + 2 za wyższy krąg kontrolowanych nieumarłych do 10 stóp. Po wygaśnięciu karta i token przechodzą pod kontrolę DM-a. Były właściciel nie może ich odwołać. Czas maleje podczas rund i przez narzędzie upływu czasu DM-a. Indywidualny przycisk odpoczynku nie przesuwa zegara całego świata za każdego gracza osobno.

Find Familiar pozwala dostarczać czar dotykowy z pozycji familiara w odległości do 100 stóp od rzucającego. Familiar zużywa reakcję, a czar korzysta z atrybutu właściciela. Pomoc w ataku i Flyby sowy mają podstawową obsługę. Współdzielone zmysły, telepatia jako osobny tryb i szczególne formy / ataki Pact of the Chain pozostają do rozbudowy.

## Dalszy zakres

Do pełnej zgodności nadal potrzebne są: pozostałe mechaniki podklas i manewrów, wybory wynikające z konkretnych featów i ras, warianty expertise narzędzi, pełne bonusowe listy podklas, Mystic Arcanum i inne specjalne sposoby rzucania, kolejne szablony form oraz konfiguracje pozostałych czarów. Takie wpisy pozostają opisane jako ręczne; ich obecność w katalogu nie oznacza wdrożonego skutku.

## Weryfikacja

Weryfikacja końcowa: 209 testów jednostkowych / serwera oraz 20 scenariuszy interfejsu w Chrome na Windows (pełna poprzednia seria 19 oraz ponowiona seria 3 dla nowych przepływów, w tym dodatkowy atak okazyjny). Build aplikacji i samodzielnej pracowni HTML przeszedł. Próba na dwóch fizycznych komputerach i przez VPN pozostaje osobnym sprawdzeniem.

Testy jednostkowe i serwera obejmują tworzenie list klasowych, ASI bez powtórnego przyznania, limity przygotowania, zapis multiclass, obrażenia / leczenie formy, koncentrację, death save i Lucky, Smite po trafieniu, limit Sneak Attack, promienie i pojedynczy koszt, metamagie, manewry / Parry, kontrolę nieumarłych, dotyk familiara i zatrzymanie ruchu na reakcje. Osobne scenariusze przeglądarkowe sprawdzają kreator, widok właściciela, awans bez internetu, import i zachowanie Wild Shape po ponownym połączeniu.

Zasady bazowe: [oficjalny SRD 5.1 i atrybucja](../public/credits.html), [Basic Rules 2014 — klasy](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes), [Basic Rules 2014 — walka](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/combat).
