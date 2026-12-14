# Kreator, wyposażenie i magiczne efekty

Etap z 27 listopada 2026. Rozwinięcie instrukcji z etapu 19.

## Interfejs

Spellbook ma osobne filtry kręgu i szkoły, działające razem z wyszukiwaniem oraz filtrem przygotowania / rytuałów. Szkoły mają nazwy EN i PL. Kompendium także filtruje po szkole i kręgu. Statystyki czarowania i sloty są wspólnym nagłówkiem; karty oraz ich otoczenie mają większe odstępy.

Przycisk w górnym pasku chowa cały prawy panel; wybór jest zapamiętywany lokalnie. W zakładce jednostek można też zwinąć ostatnie rzuty. Otwarcie czatu z lewego paska ponownie pokazuje panel. Licznik zgłoszeń pozostaje dostępny przy przycisku panelu.

## Kreator i wyposażenie

Kreator zawiera imię, nazwisko / przydomek, portret, właściciela, pochodzenie, klasy, atrybuty, background, wybory oraz wyposażenie startowe. Portret PNG / JPG / WebP jest przycinany do kwadratu i zmniejszany, a na gospodarzu zapisuje się jako osobny PNG. Ten sam obraz pojawia się na tokenie. Eksport JSON i pobierana pracownia offline osadzają portret w pliku.

Podklasa pojawia się na poziomie wymaganym przez klasę w zasadach 2014. Wybór przed tym poziomem jest usuwany z wysyłanego planu. Cleric, Sorcerer i Warlock wybierają ją już na 1. poziomie; Wizard i Druid na 2.; pozostałe klasy na 3. Nie trzeba deklarować przyszłej podklasy.

Dwanaście klas ma pakiety startowe, rozwijane do osobnych stosów wyposażenia, amunicji i zawartości plecaka. Dostępny jest wariant lekki oraz start bez przedmiotów. Są to gotowe kombinacje do dalszej edycji, a nie pełny kreator wszystkich alternatyw startowych PHB. Pakiet pierwszej klasy przyznawany jest przy tworzeniu; awans i multiclass nie przyznają go ponownie. Ekwipunek backgroundów i startowe monety wymagają uzupełnienia.

W **Ekwipunek → Wyposażenie** znajdują się miejsca na głowę, szyję, płaszcz, pancerz, rękawice, obie ręce, dwa pierścienie, pas, buty i akcesorium. Przypisanie nowego przedmiotu zwalnia poprzedni w tym miejscu. Własny przedmiot można oznaczyć jako wymagający dostrojenia. Limit wynosi trzy; jego bonusy i cechy działają po założeniu i dostrojeniu. Silnik waliduje limit także po stronie gospodarza. Szczególne warunki dostrojenia, rozmiary ubrań i zasady broni dwuręcznej pozostają decyzją DM-a.

Karty otrzymują wpisy odblokowanych zdolności wszystkich dwunastu klas z tagami klasy i poziomu. Lista nie oznacza pełnej automatyzacji każdej zdolności lub podklasy. Podstawowe zasoby z wcześniejszych etapów pozostają aktywne; dodano wzory Unarmored Defense oraz obsługę Evasion i Potent Cantrip w rozliczaniu save’ów.

## Efekty i zaklęcia

- **Koncentracja**: obrażenia tworzą test CON o DC równym większej z wartości: minimum kampanii albo połowa otrzymanych obrażeń. Automatyczne wykonanie zależy od ustawienia kampanii; War Caster i obsługiwane premie są uwzględniane. Porażka kończy koncentrację i powiązane efekty. Właściciel może ją zakończyć przyciskiem X.
- **Mage Armor**: aktywny efekt przez 8 godzin; wzór 13 + DEX jest porównywany z innymi obsługiwanymi wzorami, bez ich sumowania. Założenie pancerza kończy efekt. Stare kopie Mage Armor na kartach również korzystają z nowej mechaniki podczas rzucania.
- **Enlarge/Reduce**: wybór powiększenia / pomniejszenia i chętnego celu. Niechętny wykonuje save CON. Zmiana rozmiaru o kategorię, znacznik stanu, odpowiedni save STR i modyfikacja obrażeń broni o d4. Tryb testów atrybutów / umiejętności STR wybiera się obecnie na karcie. Medium → Large zajmuje 2 × 2 kratki; Medium → Small ma mniejszy rysunek, ale nadal jedną kratkę według zasad 2014. Zakończenie koncentracji przywraca poprzedni rozmiar. Ściany, miejsce na wzrost, obiekty i fizyczne kolizje ocenia DM.
- **Fly**: koncentracja, lot 60 stóp i dodatkowe cele przy upcaście. Token ma skrzydełka; właściciel może wylądować / wzlecieć. Utrata koncentracji usuwa źródło lotu; obrażenia od upadku rozstrzyga DM.
- **Animate Dead**: szkielet lub zombie z dostępnych zwłok małego / średniego humanoida do 10 stóp. Zużyte zwłoki są ukrywane, powstaje karta przywołańca gracza. Można zamiast tego zgłosić fabularne zwłoki — ten wariant zawsze wymaga akceptacji DM-a dla gracza. Czas rzucania: minuta, poza walką. Fabularny wariant tworzy jednego przywołańca. Odnowienie kontroli po 24 godzinach, utrata kontroli i Undead Fortitude wymagają ręcznego rozstrzygnięcia.
- **Find Familiar i Haste**: zachowują obsługę z etapu 19, koncentrację, formy, reakcje, dodatkową akcję i znaczniki.

DM może w panelu aktywnych efektów poza walką przesunąć czas o 10 minut, godzinę lub 8 godzin. Aktualizuje to pozostałe czasy efektów i koncentracji. Nie jest to zegar czasu rzeczywistego ani automatyczny kalendarz. Przemieszczanie oraz szczególne wyzwalacze stanów nadal wymagają oceny sytuacji przez prowadzącego.

Automatyczne save’y rozliczają połowę obrażeń, jeśli zaklęcie to przewiduje. Evasion przy odpowiednich save’ach DEX daje zero przy sukcesie i połowę przy porażce; Potent Cantrip Evocation Wizard od poziomu 6 daje połowę przy udanym save przeciw cantripowi. Nie jest to ogólna połowa obrażeń przy pudle ataku. Testy sprawdzają te przypadki osobno.

Składniki z `consumed` są odejmowane po zatwierdzonym rzuceniu; wymagane niezużywane pozostają w ekwipunku. Fokus nie zastępuje płatnych lub zużywanych materiałów.

## Źródła i ograniczenia

Mechaniki bazują na [oficjalnym SRD 5.1 / zasadach 2014](https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1.pdf) oraz [Mage Armor 2014](https://www.dndbeyond.com/spells/2172-mage-armor). Opisy Animate Dead i Enlarge/Reduce porównano z lokalnymi wpisami tego SRD, ponieważ wyszukiwarka D&D Beyond często zwraca wariant 2024. Dane kompendium i przypisanie źródła pozostają w `public/compendium/` oraz `public/credits.html`.

Pełna automatyzacja wszystkich klas, podklas, cech rasowych, ekwipunku backgroundów, 24-godzinnej kontroli nieumarłych i szczególnych kombinacji efektów pozostaje pracą kolejnych etapów. Połączenie przez LAN / VPN na dwóch fizycznych komputerach nadal wymaga próby.


## Weryfikacja

- `npm test`: 163/163 testów silnika i serwera. Nowe przypadki obejmują wszystkie 12 pakietów startowych, tagi klas, dostrojenie i blokadę zaklęć niedostrojonego przedmiotu, Mage Armor, Enlarge/Reduce, Fly i utratę koncentracji, zwłoki Animate Dead, automatyczny save z połową obrażeń, Evasion i Potent Cantrip.
- Poprzednie 16 scenariuszy Chrome przeszło pełny przebieg po naprawie wysokości prawego panelu. Nowy, siedemnasty scenariusz przechodzi filtry kręgu / szkoły, schowanie panelu, szkoły kompendium, moment wyboru podklasy, zapis portretu i startowy ekwipunek. Uruchamiany również osobno po wymianie uszkodzonego pliku testowego PNG.
- `npm run build`: typy, aplikacja oraz samodzielna pracownia offline. Zrzuty: `artifacts/spellbook-nowy-uklad.png` i `artifacts/kreator-portret-i-startowy-ekwipunek.png`.
- Testy używają oddzielnego zapisu i portu 3211. Gospodarz aktualnej kampanii działa na 3210; dotychczasowe karty i zapis pozostają zachowane.
