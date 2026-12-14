# Czat i zdolności postaci

## Cel interfejsu

Gracz ma widzieć przebieg działań drużyny oraz możliwości wynikające z własnej klasy, podklasy i aktywnych efektów. Czat przechowuje wspólne wyniki, panel zdolności porządkuje opcje, a sekcja Możesz teraz przypomina o istotnych wyborach w odpowiednim momencie.

Publiczny czat i karty prostych rzutów k20 działają w pierwszym prototypie. Pozostałe opisane panele i automatyzacje są projektem dalszej implementacji. Dotyczą pierwszego pakietu D&D 2014; wspólne mechanizmy paneli i historii mają służyć również innym systemom.

## Czat i karty wyników

Czat jest osobnym, przypinanym panelem. Obejmuje wiadomości uczestników, rzuty oraz komunikaty o atakach, leczeniu, efektach i odpoczynku. Filtry Wszystko, Rozmowa, Rzuty i Zdarzenia pozwalają ograniczyć szum. Przeglądanie starszej historii nie powinno przeskakiwać do najnowszego wpisu; pojawia się licznik nowych wiadomości.

Karta rzutu ma autora, jednostkę, nazwę działania, kości, wybrany wynik, źródła modyfikatorów, wynik końcowy i dozwolone skutki. Atak może pokazać dwie kości dla advantage i zaznaczyć używaną. Obrażenia pokazują osobne typy i źródła, np. broń, Sneak Attack i przedmiot.

Jedna akcja grupuje swoje rzuty i reakcje. Jeżeli reakcja zmienia wynik, karta pokazuje wynik pierwotny oraz końcowe rozliczenie, a nie dwa pozornie niezależne trafienia. Oczekiwanie na decyzję jest jawnie oznaczone. Komentarz gracza i zatwierdzone zdarzenie mechaniczne mają rozpoznawalny wygląd.

### Widoczność i ponowne połączenie

- Zakresy: publiczny, wskazani odbiorcy oraz DM; ewentualny ślepy rzut bez wyniku dla wykonującego jako ustawienie kampanii.
- Gospodarz filtruje dane przed wysłaniem. Filtr czatu w interfejsie nie stanowi kontroli uprawnień.
- Ukryte statystyki, jednostki i wyniki nie trafiają do gracza w szczegółach wyliczenia ani w odnośnikach karty.
- Wiadomości i wyniki mają identyfikatory. Powtórne pobranie historii nie tworzy nowych wpisów.
- Przywrócenie historii po rozłączeniu pokazuje zapisane wyniki bez odtwarzania dawnych animacji i wykonywania działań.
- Kliknięcie starej karty służy jej obejrzeniu. Ewentualne Użyj ponownie rozpoczyna nową deklarację z aktualnymi kosztami i warunkami.

Czat wykorzystuje zatwierdzone wyniki silnika. Nie jest osobnym miejscem wykonywania mechaniki. Pierwszy zakres to wiadomości i karty działań; polecenia tekstowe w rodzaju /roll można dodać później przez ten sam moduł rzutów.

## Panel zdolności klasy i podklasy

Panel pokazuje tylko posiadane zdolności i ich źródła. Możliwe grupy to Metamagic, Eldritch Invocations, manewry Battle Mastera, zdolności aktywowane, pasywne i związane z odpoczynkiem. Przy multiclass zachowujemy informację o klasie i poziomie będącym źródłem każdej zdolności.

| Rodzaj zdolności | Prezentacja |
| --- | --- |
| Aktywowana samodzielnie | Przycisk z kosztem, zasobem i celem |
| Modyfikująca inne działanie | Opcja przy właściwym zaklęciu lub ataku oraz opis w panelu |
| Reakcyjna | Dostępność i pasująca propozycja przy wyzwalaczu |
| Pasywna | Opis wpływu i odnośnik do wyliczenia |
| Związana z odpoczynkiem | Przypomnienie przy właściwym odpoczynku |
| Wynikająca z trwającego efektu | Dostępny przycisk powiązany z konkretną instancją |

Sorcery Points i kości manewrów są wspólnymi zasobami odpowiednich zdolności. Panel, kreator zaklęcia i szybki skrót korzystają z tego samego stanu. Dla każdej Metamagic i każdego manewru definicja podaje właściwy moment wyboru, koszt oraz ograniczenia łączenia; nie przypisujemy wszystkim jednego momentu użycia.

Z panelu można przypiąć skrót. Ten sam przycisk może być widoczny w kilku miejscach, ale cały czas wskazuje tę samą zdolność i limit.

## Sekcja Możesz teraz

Sekcja proponuje działania po wyborze celu, ustaleniu trafienia, zmianie stanu efektu, początku tury lub zakończeniu odpoczynku. Każda pozycja pokazuje powód, koszt oraz warunek, którego jeszcze nie da się ustalić automatycznie.

Przykłady etykiet projektu: Przenieś Hex — bonus akcja, bez kolejnego slotu; Sneak Attack — dostępny przy tym trafieniu; Arcane Recovery — wybierz odzyskiwane sloty po odpoczynku.

To sugestie, a nie automatyczne wykonanie. Użytkownik może je przypinać i wyciszać. Lista odświeża się po zmianie warunków. Serwer ponownie je sprawdza po kliknięciu, bo zasób lub cel mógł się zmienić w międzyczasie. Ukryte zdarzenie przeciwnika nie powinno zostać ujawnione samym pojawieniem się podpowiedzi bez właściwego udostępnienia przez DM-a.

## Hex jako trwająca zdolność

Projekt rozliczenia dla pakietu 2014 rozdziela pierwsze rzucenie Hex i przeniesienie klątwy. Spadek aktualnego celu do 0 HP może udostępnić przeniesienie w późniejszej własnej turze, podczas dalszego działania zaklęcia. Przeniesienie kosztuje bonus akcję, bez kolejnego slotu. Samo słowo za darmo byłoby więc mylące w opisie przycisku.

Stan źródła przechowuje rzucającego, koncentrację, termin wygaśnięcia, wybrany wariant i historię celu. Skutek na jednostce wskazuje tę instancję. Po utracie celu źródło może pozostać aktywne; usunięcie tokena nie kończy go automatycznie.

Panel gracza pokazuje aktywną koncentrację, aktualny cel albo oczekiwanie na przeniesienie oraz dostępny lub zablokowany przycisk z powodem. Przeniesienie zmienia cel istniejącej instancji i nie rozpoczyna od nowa czasu działania. Utrata koncentracji lub wygaśnięcie usuwa możliwość przeniesienia. Gdy cel spadł do 0 HP w bieżącej turze rzucającego, mechanizm pilnuje późniejszej własnej tury zgodnie z tekstem wersji 2014.

Punktem odniesienia jest karta [Hex 2014](https://www.dndbeyond.com/spells/2317-hex), do której prowadzi oficjalny artykuł o warlocku. Pełny tekst może wymagać dostępu do podręcznika; przy implementacji szczegółowych wyjątków trzeba sprawdzić tekst tej wersji, zamiast przenosić nowsze skalowanie czasu działania.

## Sneak Attack jako wariant ataku

Sneak Attack 2014 dodaje obrażenia do kwalifikującego się trafienia bronią finesse albo dystansową. Działa raz na turę. Może wynikać z advantage lub z obecności innej wrogiej celowi, zdolnej do działania istoty w odległości 5 stóp przy braku disadvantage. Szczególne zdolności podklas mogą dodawać własne warunki. [Rogue 2014](https://www.dndbeyond.com/classes/12-rogue#SneakAttack).

Interfejs pozwala przypiąć wariant Atak ze Sneak Attack dla konkretnej broni. Oznacza on preferencję zastosowania dodatkowych obrażeń przy prawidłowym trafieniu. Nie tworzy osobnej darmowej akcji ani drugiego ataku. Przy pudle nie zużywa limitu tej zdolności.

Przy każdym ataku pokazujemy skuteczny tryb rzutu i jego znane źródła. Przykładowe statusy projektu: Dostępny — advantage; Dostępny — wróg celu obok; Niedostępny — użyty w tej turze; Wymaga decyzji DM-a — warunek nieznany. Ustawienie advantage nie jest automatycznie włączane tylko dlatego, że gracz przypiął Sneak Attack.

Można też wybrać zastosowanie po trafieniu. Limit jest wspólny dla wszystkich skrótów oraz sposobów atakowania i odnosi się do konkretnej tury, także cudzej. Przejście do innej tury może ponownie dopuścić Sneak Attack przy ataku reakcyjnym, jeśli pozostałe warunki są spełnione. Wpis obrażeń w czacie wskazuje ten składnik osobno.

## Arcane Recovery po odpoczynku

Wersja 2014 pozwala raz na dzień wybrać odzyskiwane sloty po ukończeniu short rest. Suma ich poziomów nie przekracza połowy poziomu wizarda, zaokrąglonej w górę; sloty poziomu 6 i wyższych są wykluczone. [Wizard 2014](https://www.dndbeyond.com/classes/8-wizard#ArcaneRecovery).

Po zakończeniu odpowiedniego odpoczynku panel przypomina o dostępnej zdolności i pokazuje zużyte sloty oraz pozostały budżet. Gracz wybiera konkretne sloty albo pomija użycie. Aplikacja nie odzyskuje ich samodzielnie bez decyzji i nie tworzy uprawnienia do wykonania odpoczynkowej zdolności w dowolnym późniejszym momencie walki.

Źródłem budżetu jest poziom w klasie wizard. Stan raz na dzień i sposób przechodzenia dnia są elementem czasu kampanii. Nie zamieniamy tego automatycznie na odnowienie po każdym short rest ani na sformułowanie z pakietu 2024. Pominięcie przypomnienia nie zużywa zdolności; późniejsza ręczna korekta pozostaje dostępna dla DM-a z historią.

## Wymagania modelu danych

Zdolność lub powiązana opcja ma źródło, rodzaj użycia, wspólny zasób, limit z określoną jednostką czasu, moment decyzji, warunki dostępności, koszt oraz dozwolone skróty. Aktywna instancja może udostępniać dalsze działania bez tworzenia nowego rzucenia zaklęcia.

Propozycja kontekstowa wskazuje zdolność lub instancję, aktualne warunki, potrzebny wybór i zakres odbiorców. Wiadomość czatu wskazuje zatwierdzoną akcję lub rzut, odbiorców oraz wersję rozliczenia. Te obiekty prezentują stan silnika, a nie utrzymują osobne kopie mechaniki.

## Scenariusze odbioru

- [ ] Publiczny rzut widzą uprawnieni uczestnicy; rzut DM-a pozostaje prywatny.
- [ ] Ponowne połączenie nie dodaje drugiej karty tego samego rzutu ani nowych kosztów.
- [ ] Reakcja zmienia końcowy wynik tej samej akcji widocznej w czacie.
- [ ] Metamagic i manewry w kilku panelach zużywają właściwą wspólną pulę.
- [ ] Przeniesienie Hex zachowuje źródło i czas działania oraz rozlicza tylko właściwy koszt.
- [ ] Brak koncentracji, wygaśnięcie i niedozwolony moment blokują przeniesienie z wyjaśnieniem.
- [ ] Sneak Attack nie tworzy osobnej akcji, nie zużywa limitu przy pudle i nie wymaga zawsze advantage.
- [ ] Limit Sneak Attack jest wspólny i rozróżnia turę od rundy.
- [ ] Arcane Recovery proponuje wyłącznie istniejące zużyte sloty w dozwolonym budżecie.
- [ ] Pominięcie przypomnienia nie wydaje zasobu ani nie tworzy bezterminowego uprawnienia.
- [ ] Żadna podpowiedź nie ujawnia graczowi ukrytych danych przeciwnika.

## Kolejność implementacji

Najpierw prosty czat i karty pojedynczych rzutów. Następnie panel zdolności oraz przypinanie skrótów. Potem wyjaśnianie dostępności i wspólne limity. Hex, Sneak Attack oraz Arcane Recovery sprawdzają trzy różne mechanizmy podpowiedzi na etapie rozbudowy automatyzacji. Pierwszy prototyp mapy pozostaje wcześniejszym zadaniem.
