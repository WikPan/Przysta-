# Kompaktowy stół i rozszerzona karta

Aktualizacja z 26 listopada 2026. Poniższe funkcje są zaimplementowane w prototypie. Zmiany kart, zasobów i ekwipunku zapisuje gospodarz i rozsyła do uprawnionych okien.

## Widok i sterowanie

- Górna belka ma 50 px, nagłówek sceny 44 px. Informacje o kampanii zajmują mniej miejsca. Kolory rozróżniają HP, tymczasowe HP, KP, magię i ataki.
- DM ma przycisk **Podgląd gracza ↗**. Otwiera on prawdziwe zaproszenie Borina, z uprawnieniami gracza. Gracz widzi własną kartę i kontroluje własny token; kolejność tur ma na osobnym pasku nad mapą.
- Na karcie **Oddziel okno ↗** otwiera zsynchronizowaną kartę bez belki stołu i czatu. Można przenieść ją na drugi monitor. Przeglądarka musi pozwalać na otwieranie okien. Broń i zaklęcia wybrane z odłączonej karty uruchamiają wybór celu na mapie w pierwotnym oknie.
- Rzuty z karty pogrupowano w bloki społeczne, wiedzę i badanie, sprawność oraz teren i opiekę.
- Ikona przy rzucie w czacie pokazuje po najechaniu wyniki każdej kości, formułę i bonus. Kliknięcie przypina szczegóły. Analogiczna podpowiedź przy KP pokazuje źródła pancerza.
- Panel kości przyjmuje np. `3d6+2`, `d100` albo `2d8+1d6-1`. Dostępne są też przyciski popularnych kości. Gospodarz losuje wyniki; klient wyświetla krótki animowany panel wyniku.

## Bonusy, cechy i przedmioty

Przycisk obok KP pozwala dodać nazwany bonus, np. +3 „Kamienna skóra”. **Edytuj cechy** udostępnia bonusy do ataków, obrażeń, DC, inicjatywy, testów, umiejętności i save’ów. Bonus można wyłączyć bez kasowania. Języki oraz biegłości pancerzy, broni i narzędzi są osobnymi polami.

Ekwipunek ma zakładki Broń, Wyposażenie, Plecak i Component pouch. Przedmioty mają ilość, opis, masę, wartość jednostki oraz opcjonalne bonusy i cechy. Automatyczne bonusy i cechy przedmiotu obowiązują tylko, gdy znajduje się w Wyposażeniu, jest założony i ma dodatnią ilość.

Cecha zawiera opis i mechaniczne oznaczenia: odporności na stany, advantage przeciw wskazanym stanom i odporności na tagi efektów. **Fey Ancestry** daje advantage przeciw zauroczeniu i odporność na magiczny sen. Nie daje pełnej odporności na zauroczenie. Osobny szablon opisuje pełną odporność.

To zestaw obsługiwanych mechanizmów, nie kompletny silnik wszystkich zdolności klasowych. Bonusy sumują się według wpisów; wyjątkowe zasady kumulowania, wymagane dostrojenie i nieobsługiwane cechy rozstrzyga grupa. Opis własnej cechy sam w sobie nie wykonuje reguł.

## Spellbook, składniki i rytuały

Filtry pokazują wszystkie, przygotowane, nieprzygotowane albo rytualne zaklęcia. Cantripy nie wymagają przygotowania. Zwykłe rzucenie zaklęcia kręgu 1+ wymaga przygotowania i odpowiedniego slotu.

W kreatorze można określić rodzaj składnika, ilość, minimalną wartość jednostki w gp, zużycie i dodatkową ilość za wyższy krąg. W Component pouch wybiera się ten sam rodzaj składnika. Karta zaklęcia pokazuje braki lub liczbę użyć ograniczoną zużywanymi składnikami. Wartość przedmiotu jest deklarowana ręcznie; aplikacja nie prowadzi ekonomii kampanii.

Tryb „woreczek” lub „fokus” zastępuje zwykłe, niezużywane składniki bez podanej ceny. Składniki kosztowne lub zużywane trzeba posiadać. Tryb ścisły wymaga także zwykłych składników; jeśli zaklęcie ma M bez skonfigurowanej listy, prosi o jej uzupełnienie. Komponenty V/S są informacyjne — wolne ręce, ciszę i dostępność gestów ocenia DM.

Przy rzucaniu gospodarz sprawdza jednocześnie cel, zasoby i składniki, a następnie razem zapisuje zużyty slot oraz komponenty. Odrzucony rzut niczego nie zużywa. Powtórzenie żądania nie zużywa zasobów drugi raz.

Postać ma ustawienie rytuałów: brak, przygotowane albo z księgi. Zdolność „z księgi” pozwala użyć nieprzygotowanego rytuału. Rytuał nie zużywa slotu, nie pozwala na upcasting i jest blokowany w walce. Dodatkowe 10 minut jest informacją w historii, bez zegara czasu świata. Składniki nadal obowiązują.

Biblioteka zawiera 17 krótkich przykładów. Nowe przykłady do istniejącej postaci dodaje się przez bibliotekę; migracja nie nadpisuje jej własnych zaklęć ani zasobów.

## Celowanie i rozstrzygnięcie

Po wybraniu działania pojawia się zasięg wokół rzucającego. Szablon obszaru podąża za kursorem i przyciąga do siatki; niedostępne położenie jest czerwone. Prawy przycisk myszy potwierdza położenie. Można też użyć przycisku formularza. Escape anuluje, a środkowy przycisk lub spacja pozwala przesuwać mapę.

Obszary z koncentracją i skonfigurowane trwałe obszary bez koncentracji pozostają widoczne. Właściciel lub DM może je zakończyć w panelu obszarów. Czas w rundach działa podczas walki; poza nią obszar usuwa się ręcznie. Sam obszar nie wykonuje jeszcze wszystkich wyzwalaczy wejścia, wyjścia lub początku tury, np. kolejnych testów Grease.

Rozstrzygnięcie w panelu DM-a pokazuje właściwą procedurę:

- Atak zaklęciem lub bronią porównuje wynik z KP.
- Zaklęcie z save wymaga rzutu celu wraz z jego modyfikatorem przeciw DC rzucającego. Cecha może automatycznie dodać advantage przeciw określonemu stanowi.
- Sleep 2014 rzuca pulę HP, bez ataku i bez save. Cele rozlicza się od najniższych aktualnych HP. Odporność na magiczny sen, pełna odporność na zauroczenie i typ nieumarły blokują ten efekt. Obrażenia usuwają sen nałożony z takim tagiem.

DM nadal zatwierdza skutki i wyjątki: osłony, linię widzenia, szczególne warunki czy dobrowolne odstąpienie od rzutu. Zwykła mapa pozostaje dwuwymiarowa.

## Źródła zasad i weryfikacja

Zasady sprawdzono w oficjalnych materiałach: [rasy 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/races), [rzucanie zaklęć 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spellcasting), [Sleep 2014](https://www.dndbeyond.com/spells/2254-sleep). Biblioteka zawiera skróty do prototypu; atrybucję SRD opisuje `/credits.html`.

Testy logiki obejmują parsowanie kości, bonusy, składniki i ich równoczesne zużycie, rytuały, odporności, advantage oraz trwałe obszary. Testy przeglądarkowe przechodzą przez widok DM-a i gracza, odłączone okno, synchronizację kart, źródła bonusów, poszczególne kości i celowanie prawym przyciskiem. Próba LAN/VPN na dwóch fizycznych urządzeniach pozostaje do wykonania.

Wynik końcowy: build i kontrola typów poprawne, 77/77 testów logiki i Socket.IO oraz 9/9 scenariuszy przeglądarkowych. Nowa wersja działa na localhost:3210; istniejąca kampania zachowała nazwę sceny, cztery tokeny, cztery karty i ich HP. W przeglądarce aplikacji otwarto rzeczywisty widok gracza Borina z dostępem do jednej własnej karty.
