# Efekty, kompendium i zatwierdzanie działań

Etap z 26 listopada 2026. Instrukcja opisuje zachowanie aplikacji oraz granice automatyzacji. Starsza kampania zachowuje karty, HP, pozycje i zapis walki; otrzymuje pola kompendium, zgłoszeń oraz ustawienia nowego przepływu działań.

## Gdzie są nowe funkcje

- **Menedżer postaci** na lewym pasku: własne karty, tworzenie bohatera, definiowanie klas starszej karty oraz awans / multiclass poza walką.
- **Kompendium** na lewym pasku: zaklęcia, przedmioty, potwory, klasy i rozwój, rasy, featy, backgroundy i mapy.
- **Mgła wojny** na lewym pasku DM-a: pędzel odkrywania / zakrywania oraz operacje na całej mapie.
- Prawy panel ma oddzielne zakładki **Jednostki**, **Czat** oraz **Rzuty**. Lista jednostek pozostaje przydatna do wyboru i centrowania tokena. Widok rozmowy zawiera wiadomości uczestników; rzuty, wyniki akcji i zdarzenia mają własną historię.
- **Aktywne efekty** oraz rozwijane **Akcje specjalne** są na karcie i w panelu walki. Nie trzeba szukać koncentracji w spellbooku.

## Zamiar → decyzja DM-a → rozliczenie

Domyślnie aktywne są ustawienia **DM zatwierdza zamiary graczy** i **Automatyczne trafienie, save i obrażenia**. Można je niezależnie zmienić w ustawieniach zasad kampanii. Tryb ręczny nadal pozwala samodzielnie rzucać i rozstrzygać skutki.

1. Gracz wybiera broń, zaklęcie, użycie przedmiotu lub akcję specjalną. Zasoby klasowe oraz schowanie / wystawienie familiara też mogą wymagać decyzji DM-a.
2. Gospodarz sprawdza podstawową poprawność zamiaru na kopii danych. Nie wykonuje prawdziwego rzutu ani nie wydaje zasobów postaci.
3. Gracz widzi oczekiwanie i może wycofać zgłoszenie. DM dostaje nazwę działania, wykonawcę, cele, wybór osłony i opcjonalny powód odrzucenia.
4. Odrzucenie pozostawia akcję, sloty, amunicję, przedmioty oraz punkty zasobu bez zmian. Po zatwierdzeniu gospodarz ponownie sprawdza aktualny stan, np. zasięg i dostępność akcji.
5. Atak porównuje wynik z bieżącą KP i wybraną przez DM-a osłoną. Naturalne 1 jest pudłem, naturalne 20 trafieniem krytycznym. Obrażenia rzucają się automatycznie po trafieniu. Zaklęcie z save’em korzysta z właściwego atrybutu celu i DC rzucającego, zamiast KP.
6. Każdy typ obrażeń jest rozpatrywany osobno. Następnie ubytek trafia w tymczasowe HP i zwykłe HP, a koncentracja otrzymuje odpowiedni test.

Lucky pozostaje decyzją właściciela rzutu. Automatyczny skutek czeka na przyjęcie wyniku. Przy możliwym Shield / Counterspell działanie zatrzymuje się w oknie reakcji. DM daje graczom czas, a następnie wybiera **Zakończ reakcje i rozlicz**. Zgłoszona reakcja i Counterspell muszą zostać rozstrzygnięte przed pierwotną akcją. Program nie analizuje ścian, widoczności 3D ani wszystkich nietypowych wyzwalaczy; to ocenia DM.

Koszt i skutek są zapisywane w jednej transakcji. Nieudany zapis na dysk nie pozostawia zużytej akcji z nierozliczonym atakiem. Ponowne wysłanie tego samego żądania nie powtarza jego kosztu.

## Obrażenia i odporności

Cechy mogą określać odporność, niewrażliwość i podatność na 13 typów obrażeń, a także osobno odporności / niewrażliwości na niemagiczne obrażenia oraz odporności na magiczne obrażenia. Broń i amunicja mają znacznik magiczności; zaklęcia są źródłem magicznym. Modyfikatory odporności nie mnożą się przez liczbę identycznych źródeł.

**Magic Resistance** jest osobną cechą dającą advantage na odpowiednie save’y przeciw magii. Nie oznacza automatycznie połowy wszystkich magicznych obrażeń. Także Haste i War Caster wpływają na właściwe save’y, a Bless dodaje kość do obsługiwanych ataków i save’ów.

Warunki szczególne, np. broń srebrzona, adamantowa, wyjątki konkretnej zdolności lub widoczność źródła strachu, wymagają obecnie oceny / korekty DM-a. Zwykły tag opisowy nie jest dowolnym skryptem zasad.

## Koncentracja, Haste i Hex

Karta i panel walki pokazują nazwę koncentracji, cele albo położenie obszaru, czas zaklęcia / pozostałe rundy oraz przycisk zakończenia. Właściciel może przerwać koncentrację także poza własną turą. Upływ czasu świata poza walką rozstrzyga DM; aplikacja nie prowadzi pełnego kalendarza kampanii.

Haste zapewnia +2 KP, podwójną szybkość, advantage na save DEX oraz oddzielną dodatkową akcję. Dodatkowy atak Haste to jeden atak bronią, a nie kolejna pełna pula Extra Attack. Akcję można też wybrać dla Dash, Disengage, Hide lub zwykłej interakcji z przedmiotem. Nie służy do czarowania ani Grapple / Shove. Po zakończeniu efektu pojawia się osłabienie, które blokuje ruch i działania do końca następnej własnej tury. Poza walką odpowiedni upływ czasu lub ręczne usunięcie oznaczenia potwierdza DM.

Hex ma cel i połączenie z koncentracją. Trafienie obsługiwanym atakiem przeklętego celu dodaje kość nekrotycznych obrażeń. Śmierć celu nie kończy koncentracji rzucającego; w akcjach specjalnych można przenieść Hex za bonus akcję po spadku poprzedniego celu do 0 HP, bez kolejnego slotu. Szczególne warianty wyższego kręgu oraz wybór atrybutu klątwy wymagają obecnie ręcznego doprecyzowania.

## Mapa: tura, stany, śmierć i ruch

Bieżący token ma delikatnie pulsującą poświatę. Koncentracja i tymczasowe HP mają osobne obwódki, a stany — małe znaczniki nad tokenem. Zmarły otrzymuje półprzezroczystą czaszkę.

Zwykły przeciwnik przy 0 HP jest oznaczany jako zmarły. Bohater przy 0 HP jest nieprzytomny; śmierć może oznaczyć DM. Familiar przy 0 HP znika zamiast pozostawiać zwłoki. Śmierć usuwa efekty znajdujące się na jednostce i kończy jej własną koncentrację. Zmarłe jednostki oraz schowane familiary są pomijane podczas przechodzenia do następnej tury. Automatyczne death save’y i pełne zasady wskrzeszania pozostają osobnym etapem.

Podczas przeciągania widać miejsce rozpoczęcia ruchu, linię do planowanego punktu, dystans i koszt. Trudny teren wpływa na koszt. Przekroczenie dostępnego ruchu zmienia kolor podglądu. **Puszczenie LPM** zatwierdza, a **PPM albo Esc podczas przeciągania** anuluje zamiar. Podgląd nie wydaje ruchu ani nie zadaje obrażeń. Dopiero zatwierdzona pozycja trafia do zapisu.

Przycisk cofnięcia do początku tury przywraca zapisany punkt i licznik ruchu. Nie cofa wcześniej otrzymanych obrażeń ani zużytych przedmiotów. Pozwala to rozróżnić anulowanie podglądu od cofania już rozliczonego ruchu.

Spike Growth ma widoczny obszar kolców. Silnik wylicza odcinek drogi znajdujący się wewnątrz koła, liczy trudny teren oraz 2d4 magicznych obrażeń kłutych za każde przebyte 5 stóp. Ułamki odcinka są zachowywane między kolejnymi przesunięciami. Nakładający się trudny teren nie mnoży kosztu ponownie. Samo pojawienie się obszaru nie zadaje obrażeń. Aktywny lot omija tę obsługę gruntu; pozostałe nietypowe sposoby przemieszczania rozstrzyga DM.

## Find Familiar

Wbudowany szablon ma 15 zwykłych form z podstawowymi statystykami, wybraną naturą ducha i własną inicjatywą. Formularz rzucenia pozwala wybrać formę. Powstaje osobna karta i token właściciela, a program szuka wolnego miejsca w zasięgu 10 stóp. Ponowne rzucenie zmienia tę samą przywołaną istotę, zamiast tworzyć kolejne familiary.

Zaklęcie trwa godzinę, a rytuał 70 minut. Rytuał nie wydaje slotu, ale nadal zużywa zestaw węgla, kadzidła i ziół za 10 gp oraz wymaga mosiężnego paleniska. Wybór rytuału zależy od zdolności postaci. Fokus / zwykły woreczek nie zastępuje płatnych, zużywanych składników ani oznaczonego wymaganego narzędzia.

Familiara można schować i ponownie wystawić za akcję właściciela, w wolnym miejscu do 30 stóp. Jego karta pozostaje zapisana. Przy 0 HP konieczne jest ponowne rzucenie Find Familiar. Zwykły familiar nie może atakować. Widzenie przez jego zmysły, dostarczanie zaklęć dotykowych oraz wyjątki Pact of the Chain są obecnie rozstrzygane ręcznie. Karta pokazuje alternatywne szybkości i cechy formy; właściwy tryb przemieszczania ustala grupa.

## Menedżer, kompendium i własne wpisy

Kreator obejmuje wybór rasy, klasy i podklasy, poziom, atrybuty, featy oraz background. Przycisk losowania atrybutów wykonuje sześć zestawów 4d6 z odrzuceniem najniższej kości i publikuje wyniki. Metodę przyrostu HP wybiera DM: średnia, rzut lub wartość ręczna. Tła mają wybierane biegłości; języki, narzędzia, majątek i szczególne zdolności tła można uzupełnić na karcie.

Kompendium zawiera **319 zaklęć z oficjalnego SRD 5.1** z oryginalnymi opisami EN oraz dodatkowe wbudowane konfiguracje. Obsługiwane przykłady mają parametry mechaniczne; pozostałe wpisy są wyraźnie oznaczone jako referencyjne. Przed ich automatyzacją trzeba skonfigurować celowanie, kości, stany, składniki i szczególne skutki. Dostępny jest także polski interfejs własnego kreatora z listami klas, stanów, szkół i tagów.

Zakładka klas ma tabelę poziomów 1–20 z odblokowanymi zdolnościami oraz rozdział zasad SRD. Katalogi ras, podklas i featów pochodzą z wcześniejszego etapu. Tabela odblokowań jest przewodnikiem po zasadach, nie deklaracją automatycznej obsługi każdej cechy.

Własne zaklęcia, przedmioty i potwory są zapisywane dla tożsamości uczestnika w kampanii. Można je udostępnić grupie albo zachować prywatnie; pozostali uczestnicy, w tym DM, nie otrzymują prywatnych wpisów innego gracza. DM może wystawiać przeciwników ze statblocka z HP, KP, atrybutami, ruchem, atakiem i odpornościami. Dalszą edycję jednostki wykonuje się na jej karcie. Mapy PNG można wgrać do biblioteki bez natychmiastowej zmiany sceny, a następnie aktywować poza walką.

## Ekwipunek i składniki

Biblioteka zawiera podstawowe szablony broni, pancerzy, wyposażenia, amunicji, mikstur i komponentów. Przedmiot użytkowy ma kości efektu i koszt działania. Użycie mikstury odejmuje sztukę, rzuca leczenie i aktualizuje HP; odmowa DM-a nie zużywa mikstury. Tymczasowe HP zastępują mniejszą wcześniejszą pulę zamiast się sumować.

Broń dystansowa może wymagać strzał, bełtów lub pocisków do procy. Formularz ataku pozwala wybrać konkretny stos. Specjalna amunicja może mieć premię do ataku / obrażeń, znacznik magiczności i dodatkowe kości z wybranym typem obrażeń.

Masa liczy się ze wszystkich stosów, z uwzględnieniem ilości. Karta pokazuje również zwykły udźwig STR × 15 lb. Rozmiar, Powerful Build i wariantowe zasady obciążenia wymagają obecnie korekty / oceny DM-a.

Component pouch pokazuje kosztowne i zużywane składniki oraz brakujące pozycje z przygotowanych zaklęć. Brakujący składnik jest wyszarzony z liczbą 0 i możliwością zaplanowania zakupu. Planowana pozycja nie daje postaci składnika. Niektóre ceny / masy szablonów własnych lub rzadkich przedmiotów są oznaczone jako umowne.

## Zakres dalszej automatyzacji

Ten etap nie kończy implementacji wszystkich cech dwunastu klas i czterdziestu podklas. Podstawowe profile, HP, proficiency, pule, sloty, Pact Magic, Extra Attack i Cunning Action korzystają z silnika. Pozostałe szczególne cechy wymagają kolejnych modułów i testów, m.in. pełny Sneak Attack, Divine Smite, pełne formy Wild Shape, szczególne manewry i invocations, wszystkie metamagie, pełne ASI / wybory poziomów oraz wyjątki poszczególnych reakcji. Help, Ready i kontekst rozmów / ukrycia nadal wymagają decyzji prowadzącego.

Mgła jest ręczną maską obrazu; nie jest systemem automatycznego widzenia ani szyfrowaniem grafiki mapy. Gospodarz filtruje natomiast zakryte tokeny, inicjatywę i związane logi przed wysłaniem danych graczowi. Próba przez LAN / VPN na dwóch fizycznych komputerach pozostaje do wykonania.

## Weryfikacja tego etapu

- `npm test`: **139/139** testów silnika i serwera. Nowe przypadki obejmują zatwierdzanie i odrzucanie bez wydania zasobów, ponowną walidację, transakcje zapisu, Lucky / Shield / Counterspell, odporności, Haste, Spike Growth, Hex, familiara, przedmioty, prywatne biblioteki i mgłę.
- `npm run test:e2e`: **16/16** scenariuszy Chrome, w tym dwie rzeczywiste sesje DM / gracz, tworzenie postaci i potwora, kompendium, rytuał Find Familiar, koncentracja, utrzymujący się obszar, brakujące komponenty, mgła, anulowanie ruchu PPM oraz akceptacja / odmowa i automatyczne rozliczenie ataku.
- `npm run build`: poprawne sprawdzenie typów, pakiet aplikacji oraz samodzielna pracownia offline.
- Zrzuty kontrolne znajdują się w `artifacts/`. Testy przeglądarkowe korzystają z oddzielnego zapisu w `.test-data/` i portu 3211.
- Zaktualizowany gospodarz na porcie 3210 zachował dotychczasowe karty, HP, pozycje oraz piątą rundę z turą Liry. Otworzono menedżer DM-a i odświeżono osobny widok gracza. Historyczne 0 HP nie jest samo w sobie deklaracją śmierci; w panelu efektów DM może użyć **Oznacz śmierć**.

## Źródła

- [Oficjalny SRD 5.1 (CC BY 4.0)](https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1.pdf) — źródło kompendium; przypisanie w `public/credits.html`.
- [Find Familiar 2014](https://www.dndbeyond.com/spells/2097-find-familiar), [Haste 2014](https://www.dndbeyond.com/spells/2138-haste), [Spike Growth 2014](https://www.dndbeyond.com/spells/2262-spike-growth).
- Generator danych: `src/scripts/extract-srd.py`. Odczytuje osobno kolumny PDF, usuwa stopki i kończy opis ostatniego zaklęcia przed rozdziałem pułapek. Wygenerowane dane są w `public/compendium/`.
