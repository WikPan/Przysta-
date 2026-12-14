# Kompendium, narzędzia mapy i sklep · etap 22

Stan: 2 grudnia 2026. Rozszerzenie prototypu dla D&D 2014. Opisy zasad nadal obejmują więcej możliwości niż silnik wykonuje automatycznie.

## Zaklęcia i kreator

Wybór znanych i przygotowanych zaklęć w kreatorze jest podzielony na rozwijane grupy: cantripy, krąg 1, krąg 2 itd. Dotychczasowe filtry szkoły, kręgu i nazwy oraz limity klasy nadal obowiązują. Zmiana filtra nie usuwa zaznaczonych czarów i nie zwalnia ich limitu.

Ikony i tagi oznaczają m.in. ogień, zimno, inne rodzaje obrażeń, koncentrację, rytuał, przywołanie, obszar, leczenie i kontrolę. W spellbooku dostępny jest filtr tagu. W kompendium można szukać także polskich nazw oznaczeń. Metadane list wyboru zostały uzupełnione dla 320 wpisów (319 SRD i Hex).

**Tag wyszukiwania nie jest gotowym skryptem zaklęcia.** W edytorze można wybrać oznaczenia z listy albo dopisać własne. Osobno konfiguruje się rzeczywiste obrażenia, warunek, koncentrację, zasięg, obszar i komponenty. Ręczne opisy w bibliotece pozostają oznaczone jako wymagające DM-a.

Kreator, wyposażenie, szybkie akcje oraz nowe panele mają neutralne ciemnoszare powierzchnie, spójne odstępy i dyskretne kolory semantyczne. Ustawienia motywów pozostają dostępne. W ekwipunku można szukać po nazwie, opisie i tagach, filtrować rodzaj oraz sprawdzić łączną wagę, gp i wykorzystanie dostrojenia.

## Pochodzenie i podrasy

- High Elf: wymagany wybór jednego cantripa z listy wizarda w trybie prowadzonym; używa INT, poza limitem cantripów klasy.
- Forest Gnome: automatyczne Minor Illusion z INT. Rock Gnome: biegłość narzędzi majsterkowicza i opis Tinker / Artificer's Lore.
- Drow: Dancing Lights od początku; od 3. poziomu Faerie Fire raz na long rest, od 5. Darkness raz na long rest, z CHA. Tiefling analogicznie: Thaumaturgy, od 3. Hellish Rebuke na kręgu 2, od 5. Darkness. W panelu rzucania źródło **Pochodzenie** wydaje osobny zasób, bez slotu klasy. Normalna akcja, komponenty i koncentracja nadal obowiązują.
- Elf: biegłość Perception, odpowiednie biegłości broni. Dwarf: biegłości broni i wybór narzędzi; Mountain Dwarf także lekkie i średnie pancerze. Wcześniejsze bonusy cech, +HP Hill Dwarfa i szybkość Wood Elfa nadal działają.
- Halfling: Brave daje advantage na save przeciw frightened. Halfling Lucky automatycznie przerzuca naturalną 1 raz na każdej używanej kości d20; drugi wynik obowiązuje. Nie zmienia wyniku zastąpionego przez Portent.
- Na karcie i w podglądzie pochodzenia widoczne są dodatkowe cechy i ich granice: darkvision, Trance, Mask of the Wild, Sunlight Sensitivity, Stonecunning, Nimbleness itd.

Oświetlenie, ukrywanie za stworzeniami, specjalne testy wiedzy, budowa urządzeń i komunikacja ze zwierzętami wymagają decyzji DM-a. Nie jest to pełna automatyzacja wszystkich cech rasowych. Szczególne efekty czarów pochodzenia, które są opisami ręcznymi, również rozstrzyga DM; aplikacja pilnuje ich dostępności i zasobów.

## Przeciwnicy przy mapie

DM ma narzędzie **Przeciwnicy na mapę** na dolnym pasku. Paleta domyślnie pokazuje jego prywatne kompendium; druga zakładka dodaje udostępnione wzorce i pięć podstawowych profili: kobold, goblin, szkielet, zombie i wilk. Są to uproszczone profile starcia, nie kompletne statblocki z wszystkimi zdolnościami.

Można przeciągnąć wzorzec na mapę albo wybrać **Jeden / Wiele** i klikać miejsca pojawienia. Jeden kończy narzędzie po wystawieniu; Wiele pozwala stawiać następne kopie. Esc kończy rozmieszczanie. Każda kopia ma niezależne HP i wyposażenie oraz kolejny numer nazwy. Wystawienie podczas walki dodaje rzut inicjatywy nowej jednostki, zachowując aktualnego uczestnika tury. Obowiązuje dotychczasowy limit 50 kart / jednostek.

## Mgła, ping i rysowanie

DM nadal może zakryć całą mapę i odkrywać lub zakrywać kratki pędzlem z panelu mgły wojny. Ping jest dostępny wszystkim z dolnego paska i przez **Shift + lewy klik**. Przez około 2,6 sekundy widoczne są pulsujące pierścienie. Ping nie zapisuje się do kampanii.

Narzędzie ołówka pozwala narysować linię myszą i wybrać kolor. Linie zapisują się w kampanii i wracają po ponownym połączeniu. Obok jest cofnięcie własnej ostatniej linii. Esc i prawy przycisk anulują aktywne rysowanie. Zmiana mapy czyści warstwę rysunków.

Gracz nie może pingować ani rysować w zakrytej części mapy. Rysunki DM-a przecinające zakryte kratki są w całości pomijane w danych gracza, a ping z zakrytego obszaru nie jest do niego wysyłany. Rysunki mają limit 200 linii po maksymalnie 200 punktów. Nie ma jeszcze edycji kształtów, tekstowych etykiet ani ścian dynamicznego oświetlenia.

## Szybkie akcje, pozycja i featy

W oknie szybkich akcji są zakładki **Przypięte** oraz **Akcje i przedmioty**. Druga udostępnia dotychczasowe akcje specjalne, skok w dal, mikstury i rzucanie przedmiotami.

- Mikstury: lista posiadanych stosów z kategorią / tagiem potion albo skonfigurowanym działaniem użytkowym. Leczenie i THP są rzucane i stosowane automatycznie. Pozostałe efekty własnych mikstur opisuje komunikat dla DM-a. Koszt w zasadach 2014 domyślnie wynosi akcję; skonfigurowane przedmioty mogą mieć inny koszt. Zgłoszenie gracza przechodzi przez normalną akceptację DM-a.
- Rzut przedmiotem: oznacz stos tagiem **improvised** w ekwipunku. Panel ataku użyje STR, 1d4 obrażeń obuchowych i zasięgu 20/60 stóp. Po akceptacji ubywa jedna sztuka. Przydatność przedmiotu i odmienny typ / profil broni rozstrzyga DM. Tavern Brawler daje do tego rzutu biegłość; pozostałe części featu są ręczne.
- Skok w dal: z miejsca do połowy STR w stopach, z rozbiegu do STR. Rozbieg w walce wymaga wcześniejszych 10 stóp zwykłego ruchu. Skok wydaje pozostały ruch, nie osobną akcję. Token przeciąga się do lądowania; zbyt daleki skok jest odrzucany. Jest to model 2D: przeszkody, wysokość, warunki lądowania i szczególne modyfikatory ustala DM. Dla wysokiego skoku pozostaje rozliczenie ręczne.
- Sneak Attack: panel wskazuje, czy dostępne jest advantage albo zdolny do działania sojusznik przy celu. Wymaga finesse lub broni dystansowej, nie działa przy disadvantage i pilnuje wykorzystania raz na turę.
- Flankowanie: **opcjonalne**, domyślnie wyłączone w ustawieniach kampanii. Włączone sprawdza sojusznika po przeciwległej stronie / rogach celu i daje advantage na atak bronią wręcz. Nie wykrywa ścian ani linii wzroku; DM zatwierdza sytuację. Sneak Attack z pobliskim sojusznikiem nie wymaga flankowania.
- Savage Attacker: domyślnie automatyczny przy trafieniu wręcz, można odznaczyć przed atakiem. Raz na turę rzuca ponownie cały zestaw podstawowych kości broni i zachowuje większą sumę zestawu. Nie wybiera najlepszej każdej kości osobno, nie powiela bonusu stałego ani kości Sneak Attack / Divine Smite / dodatkowego żywiołu. Rzuty i odrzucony zestaw widać w szczegółach wyniku.
- Great Weapon Master i Sharpshooter: opcja −5 do trafienia / +10 obrażeń dla odpowiedniej broni. Sharpshooter ignoruje kary dalekiego zasięgu i bonus osłony. Dodatkowy bonusowy atak GWM pozostaje do rozliczenia przez DM-a. Starsze własne bronie można oznaczyć jako ciężkie / dystansowe w edytorze.

Ograniczenia Savage Attacker sprawdzono w [oficjalnym Sage Advice Compendium 2014](https://www.dndbeyond.com/sources/dnd/sac/sage-advice-compendium). Katalog featów nadal zawiera także pozycje z opisem ręcznego rozliczenia.

## Sklep i komponenty

Przycisk torby na lewym pasku otwiera sklep. DM wybiera towary z biblioteki lub swojego prywatnego kompendium, ustala cenę w gp za sztukę, zapas i nazwę sklepu, następnie otwiera sprzedaż.

1. Gracz wybiera swoją postać, ilość i **Poproś o zakup**. Na tym etapie niczego nie traci i nie otrzymuje.
2. Przycisk **Targuj się · Perswazja** wykonuje zwykły rzut umiejętności. DM ocenia wynik; aplikacja nie narzuca stałej zniżki.
3. DM może zaproponować inną cenę za sztukę. Gracz musi ją przyjąć przed zatwierdzeniem zakupu.
4. **Zatwierdź zakup** ponownie sprawdza właściciela, dostępność towaru, zapas, miejsce w ekwipunku i pieniądze. W jednym zapisie przekazuje stos przedmiotu, zmniejsza zapas i odejmuje gp. Obliczenia używają całkowitej liczby miedzi, więc np. 2 × 7,13 gp daje dokładnie 14,26 gp.

Ponowienie tego samego żądania sieciowego nie wykonuje transakcji drugi raz. Dwa oczekujące zamówienia nie rezerwują zapasu: jeśli towar wykupiono wcześniej, kolejne zatwierdzenie jest odrzucane bez wydania złota. Gracz widzi tylko swoje zamówienia. Zakupy odbywają się poza walką. Nie ma jeszcze sprzedaży przedmiotów gracza do sklepu ani osobnych nominałów monet; portfel nadal przechowuje równowartość gp.

Component pouch jest osobnym miejscem ekwipunku. Widać wymagania przygotowanych czarów i brakujące składniki, można zaplanować brakujący stos, edytować ilość albo kupić komponent w sklepie. Kupione przedmioty kategorii **component** trafiają do pouchu. Zwykła torebka na komponenty nie zastępuje kosztownych ani zużywanych materiałów. Silnik sprawdza wartość i ilość oraz zużywa wyłącznie materiały oznaczone jako zużywane, po zaakceptowaniu działania.

## Sprawdzanie

Testy obejmują transakcje, ponowienia i brak częściowego zakupu, prywatność zamówień, rysunków i pingów, niezależne kopie potworów, geometrię flankowania, Sneak Attack, kości Savage Attacker, zużywanie improwizowanego przedmiotu po akceptacji, skok, wybory podras i odnowienie magii pochodzenia. Scenariusze przeglądarkowe sprawdzają także DM-a i gracza równocześnie, kreator online / offline oraz widoczność paneli.

Próba na dwóch fizycznych komputerach i przez VPN nadal pozostaje osobnym testem użytkowym.
