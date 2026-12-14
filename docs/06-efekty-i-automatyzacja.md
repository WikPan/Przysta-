# Efekty i automatyzacja

## Cztery osobne pojęcia

| Pojęcie | Funkcja | Przykład |
| --- | --- | --- |
| Tag | Wyszukiwanie i grupowanie | sen, ogień, kontrola |
| Sposób rozliczenia | Ustalenie wyniku oraz objętych celów | atak, save, pula HP, wiele promieni |
| Definicja efektu | Gotowa mechanika do użycia w kreatorze | magiczny sen, spowolnienie, dodatkowe obrażenia |
| Efekt aktywny | Konkretny stan z własnym źródłem i czasem | sen na Koboldzie 2 nałożony przez daną akcję |

Te rozróżnienia pozostają wewnątrz modelu. Kreator pokazuje je jako zrozumiałe pola wyboru i podgląd skutków.

## Definicja efektu

Efekt ma identyfikator, wersję pakietu, nazwę, opis i ikonę. Określa parametry, warunki zastosowania, zmiany stanu oraz sposób zakończenia. Może składać się z kilku gotowych części, np. ograniczenia ruchu, modyfikacji rzutu i wymaganego testu na końcu tury.

Kreator powinien pozwolić ustawić:

- Na kogo działa i jakie odporności lub warunki to wykluczają.
- Jakie wartości zmienia: dodawanie, mnożnik, minimum, maksimum albo alternatywny wzór.
- Jakie działania udostępnia lub ogranicza.
- Kiedy wyzwala dodatkowe zdarzenie.
- Jak długo trwa i czy wymaga koncentracji źródła.
- Jak zachowuje się przy ponownym nałożeniu.
- Kiedy i w jaki sposób można go zakończyć.

Alternatywny wzór KP i bonus do KP to inne rodzaje zmian. Efekt ustalający sposób liczenia pancerza nie powinien być traktowany jako kolejne dodawanie do istniejącego wzoru.

## Stan efektu na jednostce

Przechowujemy cel, źródło, zdolność źródłową, akcję utworzenia, parametry, czas rozpoczęcia, warunki wygaśnięcia oraz zużyte limity. Źródłem może być inna jednostka, przedmiot, obszar albo decyzja DM-a.

Jeśli dwa źródła dają podobny efekt, usunięcie jednego źródła nie kasuje automatycznie drugiego. Pakiet rozstrzyga, który wpływ obowiązuje i czy efekty się sumują. W interfejsie można pokazać oba źródła, z wyjaśnieniem, które aktualnie działa.

Zmiana zwykłego HP nie jest jedynym sposobem stwierdzenia obrażeń. Zużycie tymczasowego HP również może wynikać z otrzymanych obrażeń. Wyzwalacze korzystają ze zdarzenia rozliczenia obrażeń i jego wartości, zamiast zgadywać na podstawie różnicy paska życia.

## Zdarzenia do obsłużenia

| Zdarzenie | Przykładowe zastosowanie |
| --- | --- |
| Początek lub koniec tury | Test zakończenia efektu, odnowienie zasobu |
| Deklaracja działania | Sprawdzenie kosztu, zasięgu i wymaganych warunków |
| Rozpoczęcie rzucania | Możliwość odpowiedniej reakcji |
| Ustalenie wyniku rzutu | Reakcja, przerzut albo modyfikator we właściwym momencie |
| Trafienie | Dodatkowe obrażenia, opcjonalne odepchnięcie |
| Rozliczenie obrażeń | HP, koncentracja, zakończenie określonego efektu |
| Wejście, wyjście lub ruch w strefie | Koszt terenu i skonfigurowane zagrożenia |
| Zakończenie odpoczynku | Odnowienie zasobów, ewentualny rzut |
| Wyposażenie lub zdjęcie przedmiotu | Uruchomienie lub usunięcie jego wpływu |
| Utrata koncentracji lub wygaśnięcie źródła | Zakończenie zależnych efektów |
| Spadek celu do 0 HP | Udostępnienie działania powiązanego z nadal aktywnym źródłem, np. przeniesienia klątwy |

Pakiet może dodawać własne zdarzenia i etapy rozliczenia. Nazwy związane z turą są przydatne w D&D, ale przebieg rozgrywki ustala pakiet systemu.

## Kolejność wykonania

1. Przyjąć deklarację i sprawdzić uprawnienia.
2. Wybrać wariant zdolności, źródło kosztu i legalne cele.
3. Zebrać obowiązkowe modyfikatory oraz opcjonalne wybory.
4. Uzyskać potrzebną decyzję DM-a przed poznaniem wyniku.
5. Wykonać właściwy etap rzutu lub rozliczenia.
6. Otworzyć pasujące możliwości reakcji i rozstrzygnąć je w kolejności.
7. Zastosować zatwierdzone skutki, koszty i zdarzenia zależne.
8. Zapisać wynik i udostępnić go odpowiednim uczestnikom.

To szkielet procesu. Szczegółowy moment zużycia slotu, akcji czy ładunku wynika z pakietu i zdolności. Przerwana akcja może mieć inne skutki niż anulowana deklaracja. Nie zakładamy, że każde przerwanie zwraca wszystkie koszty.

Oczekująca akcja ma własny identyfikator i stan. Nie można jej rozliczyć drugi raz po odświeżeniu, kliknięciu przycisku dwukrotnie albo wznowieniu połączenia. Rzut ma jeden zapisany wynik; animacje klientów wyświetlają ten wynik.

## Czas działania i limity

Efekt może kończyć się po czasie świata, na początku lub końcu konkretnej tury, po określonym zdarzeniu, po zużyciu albo ręcznie. Potrzebna jest jednostka wyznaczająca czas: cel, rzucający lub inne źródło.

Przy wyjściu z walki czasowe efekty nadal istnieją. Upływ czasu świata zatwierdza DM. Sam brak kliknięć w interfejsie nie oznacza, że w świecie minął odpoczynek lub godzina.

Limit może dotyczyć ataku, promienia, rzucenia zaklęcia, własnej tury, dowolnej tury, rundy albo odpoczynku. Raz na własną turę i raz na rundę mają odmienne znaczenie. Zasób zostaje wykorzystany wtedy, kiedy rzeczywiście doszło do określonego użycia, np. po wybraniu dodatkowego efektu przy trafieniu.

## Działania powiązane z aktywnym efektem

Instancja trwającej zdolności może udostępniać dalsze działania, np. przeniesienie klątwy lub ponowne użycie skonfigurowanego skutku. Takie działanie ma własny koszt, warunki i moment dostępności. Nie jest automatycznie kolejnym rzuceniem zaklęcia ani bezkosztową akcją.

Źródło trwające na rzucającym i skutek na celu mogą mieć różne czasy życia. Usunięcie jednostki z mapy albo spadek jej HP nie powinny samoczynnie kasować koncentracji rzucającego, jeśli definicja efektu przewiduje dalsze użycie. Gospodarz zachowuje powiązanie z jednostką i zdarzeniem nawet po usunięciu jej tokena.

Przy wyborze celu, zmienionym stanie zasobów, początku tury i zakończeniu odpoczynku silnik odświeża propozycje Możesz teraz. Każda propozycja wskazuje źródło oraz powód dostępności, a wykonanie ponownie sprawdza warunki. Opis i przykłady znajdują się w dokumencie [Czat i zdolności postaci](13-czat-i-zdolnosci-postaci.md).

## Koncentracja D&D 2014

Po otrzymaniu obrażeń podczas koncentracji wykonywany jest save na KON. DC wynosi większą z wartości 10 albo połowę otrzymanych obrażeń, po zaokrągleniu w dół. Osobne źródła obrażeń mogą wymagać osobnych rzutów. Ustawienie dla zasad 2014 nie otrzymuje automatycznie limitu DC z 2024. [Zasady 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spellcasting#Concentration).

Kampania wybiera automatyczny rzut albo przycisk do wykonania. Formuła DC i lokalne wyjątki są edytowalne jako zasady domowe. Bonusy wynikają z konkretnej postaci. Porażka kończy koncentrację i odpowiednie efekty, z zachowaniem historii.

Przed końcowym rzutem trzeba uwzględnić redukcje i ewentualne reakcje wpływające na otrzymane obrażenia. Bez otrzymanych obrażeń nie tworzymy automatycznie testu z samego faktu trafienia.

## Ruch i strefy

Każda strefa ma geometrię, właściciela lub źródło, widoczność i listę reguł. Mapa ma skalę. Koszt ruchu liczymy po trasie; warunki działania stref mogą zależeć od wejścia, przebytego dystansu lub momentu tury.

W D&D 2014 trudny teren zwiększa koszt przemieszczania. Nakładanie kilku stref trudnego terenu nie oznacza dowolnego mnożenia kosztu. Inne utrudnienia trzeba rozliczać według właściwych reguł pakietu. [Ruch i trudny teren](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/combat#MovementandPosition).

Przy ręcznie utworzonej strefie DM wybiera dokładną częstotliwość działania. Program nie zakłada, że każde wejście lub każda kolejna kratka zadaje obrażenia. Ruch wymuszony, dobrowolny i teleportacja mają odrębne oznaczenie, aby zdolności mogły je rozróżniać.

Jeżeli wyzwalacz lub reakcja może zatrzymać ruch, trasa jest rozliczana do tego miejsca, a jej dalsza część czeka. Podgląd przeciągania nie zatwierdza obrażeń ani ataków okazyjnych.

## Odpoczynki i odnawianie

DM lub uprawniony uczestnik rozpoczyna operację odpoczynku. Program pokazuje przewidywane odnowienia. Zakończenie potwierdza zdarzenie odpoczynku, wykonuje wymagane rzuty i ogranicza zasoby do ich maksimum.

Każde odnowienie jest przypisane do konkretnego odpoczynku, więc ponowne połączenie nie rzuca drugi raz za ten sam przedmiot. Świt i inne zdarzenia czasu świata są oddzielnymi wyzwalaczami.

## Cofanie i obsługa wyjątków

DM widzi plan korekty: koszt, HP, efekty, koncentracja i inne zależne zmiany. Zatwierdzenie zapisuje korektę, zachowując wcześniejszy wynik w historii. Przy zależnych późniejszych akcjach wymagane jest rozstrzygnięcie konfliktu; proste dodanie HP może nie wystarczyć.

Nietypowy element może być rozliczony ręcznie, a jego wynik nadal trafia do historii i stanu jednostki. To zaplanowana ścieżka korzystania z homebrew.

## Pierwszy zestaw bloków automatyzacji

- Modyfikacja wartości i alternatywny wzór.
- Składnik obrażeń z typem i ustawieniem krytyka.
- Leczenie, tymczasowy zasób, wydatek i odnowienie.
- Nadanie lub zakończenie efektu.
- Rzut i porównanie z DC albo obroną.
- Przesunięcie tokena z odległością oraz kierunkiem.
- Pytanie opcjonalne we właściwym momencie.
- Wyzwalacz czasu, tury, trafienia, obrażeń lub ruchu.
- Limit wykorzystania i warunek odporności.
- Ręczna decyzja DM-a.

Bloki korzystają z ograniczonych formuł i walidowanych parametrów. Dowolne skrypty użytkownika pozostają dalszym etapem.
