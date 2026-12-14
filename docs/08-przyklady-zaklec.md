# Sleep i Eldritch Blast w kreatorze

## Dlaczego te przykłady

Sleep sprawdza rozdzielenie sposobu wyboru celów od nakładanego efektu. Eldritch Blast sprawdza wiele oddzielnych rozliczeń, modyfikatory z postaci i opcjonalne decyzje podczas działania. Oba przykłady dotyczą pierwszego pakietu D&D 2014.

Opisy poniżej są projektem formularzy i zachowania aplikacji. Pełne teksty zaklęć nie są kopiowane do tej dokumentacji.

## Sleep 2014

### Dane widoczne w formularzu

| Pole | Wartość |
| --- | --- |
| Poziom i szkoła | 1, Enchantment |
| Koszt działania | Akcja |
| Zasięg | 90 stóp |
| Obszar | Promień 20 stóp od wybranego punktu |
| Komponenty | V, S, M |
| Czas działania | 1 minuta, bez koncentracji |
| Tagi | Sen, kontrola |
| Sposób rozliczenia | Pula według aktualnego HP |
| Pula | 5d8; dodatkowe 2d8 za każdy poziom slotu powyżej pierwszego |
| Efekt | Magiczny sen powiązany ze stanem Unconscious |

W tej wersji Sleep nie wykonuje ataku ani save. Dobiera istoty według rosnącego aktualnego HP, pomija nieprzytomne i nie obejmuje nieumarłych ani odpornych na Charmed. Każdy objęty cel zużywa ze wspólnej puli swoje aktualne HP. Przebudzenie następuje po końcu czasu, otrzymaniu obrażeń lub odpowiednim działaniu innej istoty. [Sleep 2014](https://www.dndbeyond.com/spells/2254-sleep).

### Przepływ aplikacji

1. Gracz wybiera poziom slotu. Podgląd pokazuje właściwą pulę.
2. Mapa pokazuje zasięg ustawienia punktu i osobno obszar działania.
3. DM widzi rzeczywistych kandydatów, w tym informacje ukryte przed graczem.
4. Program stosuje skonfigurowane odporności i wyjątki pakietu. Niejasny przypadek otrzymuje decyzję DM-a.
5. Gospodarz wykonuje jeden rzut puli, ustala kolejność i wylicza objęte cele.
6. Przy remisie HP kolejność rozstrzyga DM do czasu przyjęcia konkretnej reguły kampanii.
7. Program nakłada aktywne efekty, powiązane z daną akcją, i ustawia warunki przebudzenia.
8. Gracz widzi dozwolone skutki. HP przeciwników, ich kolejność oraz pozostała pula nie muszą być publiczne.

Podgląd dla DM-a i gracza jest różny. Wyświetlenie graczowi rankingu celów według ukrytego HP ujawniałoby więcej, niż potrzeba do wykonania zaklęcia.

### Przykład obliczenia

Fikcyjny wynik puli: 22. Trzy kwalifikujące się cele mają aktualnie 6, 9 i 14 HP. Pierwsze dwa zużywają 15 punktów. Pozostałe 7 nie wystarcza na trzeci cel. Program nakłada dwa efekty, bez odejmowania HP. To przykład działania algorytmu, nie kolejny rzut obrażeń.

### Ponowne wykorzystanie efektu

Własny Senny dotyk może wybierać pojedynczy cel i wymagać save, a następnie nakładać tę samą skonfigurowaną odmianę snu. Kreator wykorzystuje gotowy efekt, ale nie dziedziczy automatycznie puli HP, zasięgu ani skalowania Sleep.

Efekty o innych warunkach przebudzenia dostają osobną konfigurację lub definicję. Sam tag sen nie rozstrzyga odporności, sposobu trafienia i wszystkich skutków.

### Scenariusze odbioru

- [ ] Cel z HP równym pozostałej puli zostaje objęty.
- [ ] Cel przekraczający pulę nie otrzymuje częściowego efektu.
- [ ] Wyższy slot zmienia pulę według wpisu.
- [ ] Nieprzytomni i wykluczone cele nie zużywają puli.
- [ ] Przebudzenie usuwa właściwy efekt wraz z jego wpływem.
- [ ] Tag sen bez dodanego efektu nie uruchamia mechaniki.
- [ ] Gracz nie otrzymuje ukrytych HP z podglądu ani historii.

## Eldritch Blast 2014

### Zdolność bazowa

Cantrip wykonuje oddzielny atak dystansowy zaklęciem dla każdego promienia. Trafienie zadaje 1d10 Force. Liczba promieni wynosi kolejno 1, 2, 3 i 4 przy progach poziomu postaci 1, 5, 11 i 17. Promienie mogą mieć wspólny albo różne cele. [Eldritch Blast 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spells#EldritchBlast).

Zdolność ma jeden koszt rzucenia i listę rozliczeń promieni. Promień ma własny cel, rzut, trafienie, obrażenia, krytyk oraz wywołane efekty. Promienie nie zużywają kolejnych zwykłych akcji.

### Modyfikatory postaci

| Modyfikator | Wpływ | Zachowanie formularza |
| --- | --- | --- |
| Agonizing Blast | Modyfikator CHA do obrażeń przy trafieniu | Automatycznie uwzględniany z posiadanej zdolności |
| Eldritch Spear | Zasięg 300 stóp | Zmiana podglądu zasięgu |
| Repelling Blast | Opcjonalne odepchnięcie do 10 stóp przy trafieniu | Pytanie przy wybranym trafieniu |
| Grasp of Hadar | Przyciągnięcie o 10 stóp, raz na własną turę | Opcja znika po wykorzystaniu limitu |
| Lance of Lethargy | Zmniejszenie szybkości o 10 stóp, raz na własną turę, do końca następnej tury rzucającego | Opcjonalny efekt z właściwym czasem |

Powyższe dodatki nie mają identycznych limitów ani tej samej opcjonalności. [Oficjalne omówienie modyfikatorów Eldritch Blasta](https://www.dndbeyond.com/posts/1487-warlock-201-the-best-spells-for-warlocks).

### Wybory podczas użycia

Panel pokazuje modyfikatory wynikające z posiadanych zdolności. Stałe korzyści pojawiają się w wyliczeniu. Efekty opcjonalne mają ustawienie Zapytaj, Używaj gdy możliwe albo Pomiń. Automatyczne użycie nadal respektuje warunki i limity.

Przy trafieniu z Repelling Blast gracz wybiera, czy odepchnąć cel, oraz dozwoloną odległość. Przy Grasp of Hadar i Lance of Lethargy decyzja dotyczy konkretnego trafienia i odpowiedniego limitu. Zaznaczenie opcji przed rzutem może oznaczać preferencję, ale limit zużywa dopiero faktyczne zastosowanie.

Projekt interfejsu powinien umożliwiać sekwencyjne rozliczenie promieni i aktualizowanie mapy przed kolejnym wyborem. Przy przemieszczeniu celu trzeba ponownie sprawdzić warunki następnego promienia. Reakcje mogą wystąpić między odpowiednimi etapami. Dokładny dopuszczalny moment zmiany celu określa pakiet i przyjęta interpretacja kampanii.

Eldritch Spear jest stałą zmianą zasięgu, nie dodatkowym odpychającym skutkiem przy trafieniu. Gracz może wskazać bliższy cel bez wyłączania tej zdolności. Odmienne zachowanie można zdefiniować jako homebrew.

### Scenariusze odbioru

- [ ] Posiadanie zdolności zmienia tylko tę postać i właściwe zaklęcie.
- [ ] Pudło nie zużywa limitu opcjonalnego efektu wymagającego trafienia.
- [ ] Limit raz na własną turę nie odnawia się przy każdym promieniu.
- [ ] Odepchnięcie nie uruchamia się bez wyboru lub ustawionej preferencji.
- [ ] Każdy promień ma oddzielny wynik i składniki obrażeń.
- [ ] Przemieszczenie celu aktualizuje mapę i podgląd dalszych możliwości.
- [ ] Modyfikator nie zmienia globalnego wzorca zaklęcia w bibliotece.

## Kolejność wdrażania przykładów

Najpierw pojedynczy atak i prosty efekt. Potem wiele promieni oraz dodatkowe obrażenia. Następnie opcjonalne efekty przy trafieniu i limity tury. Sleep dołącza jako sprawdzenie kolejnego sposobu rozliczenia. Rozbudowany interfejs kreatora powstaje na działających blokach, które wcześniej sprawdzimy tymi przykładami.
