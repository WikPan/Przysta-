# Czytelność, awans i featy — 0.12.0

## Interfejs

Domyślny tekst formularzy, karty i paneli ma 14 px, opisy pomocnicze 12 px. W ustawieniach wyglądu każdy użytkownik wybiera tekst kompaktowy, standardowy lub duży. Kreator wykorzystuje większą część okna; pojedyncza broń nie rozciąga się na całą szerokość karty.

Featy mają własne objaśnienia zasad 2014: liczby, warunki i ograniczenia, a osobno informację, które skutki wykonuje program. Opisy są autorskimi objaśnieniami, nie skanami podręczników. W wyborze ASI można rozwinąć przegląd featów i podejrzeć reguły przed wyborem. Podgląd karty i istniejące cechy korzystają z tych samych opisów.

Arcane Recovery ma osobną zakładkę z liczbą użyć. Użytkownik wybiera odzyskiwane sloty, widzi sumę kręgów i limit. Serwer sprawdza zasób, brak walki, liczbę brakujących slotów i limit kręgów. Gracz z DM-em nadal potwierdzają, że odbył się short rest; program nie wymusza chronologii odpoczynku.

## Bezpieczny rozwój

Przy zwykłym awansie wcześniej wybrana podklasa pozostaje zablokowana zarówno w formularzu, jak i na serwerze. Wybór jest dostępny przy pierwszym osiągnięciu poziomu podklasy. Wyjątkowe przebudowy postaci wymagają świadomej edycji karty.

Każde nowe miejsce ASI wymaga +2 do jednej cechy, +1 do dwóch różnych cech albo featu. Wyłączenie prowadzenia przez zaklęcia nie wyłącza tego wymogu. Zapis jest blokowany do uzupełnienia wyboru; limit cechy to 20. Stare ASI i featy nie są ponownie przyznawane. Starsza karta bez historii wyborów zachowuje dotychczasowe statystyki.

Premie +1 z half-featów uwzględniają dozwolone cechy, zapisują wybór i nie powtarzają się przy awansie. Biegłości pancerza z Lightly / Moderately / Heavily Armored trafiają na kartę. Resilient, Skilled, Linguist i Crusher zachowują własne dodatkowe wybory także bez prowadzenia przez zaklęcia.

Silnik pozostaje oparty na **2014**. Początkowy feat wariantu człowieka to osobne miejsce. Kategorie Origin i automatyczny wybór Epic Boon na poziomie 19 z zasad 2024 nie są przyznawane w kampanii 2014. Nie dodano w tej wersji kompletnego silnika 2024.

## Nowe automatyczne skutki

- **Polearm Master:** bonusowy atak d4 bludgeoning po właściwej akcji Attack, z modyfikatorem i bonusami broni; zużywa bonus akcję. Pika nie daje tego ataku. Wejście w zasięg właściwej broni oferuje reakcję, również gdy droga przechodzi przez ten zasięg. Disengage i ograniczenia reakcji nadal obowiązują. Wymuszony ruch nie wywołuje tego sprawdzania.
- **Spell Sniper:** dodatkowa wybrana sztuczka wymagająca ataku z atrybutem wybranej klasy, podwojenie liczbowego zasięgu czarów z atakiem i ignorowanie half / three-quarters cover przy dystansowych atakach zaklęciami. Touch i Self nie są podwajane.
- **Chill Touch:** obrażenia i czasowa blokada leczenia; nieumarły ma disadvantage przeciw rzucającemu podczas efektu.
- **Shocking Grasp:** obrażenia, blokada reakcji i advantage przeciw wyposażeniu oznaczonemu `metal-armor`.
- **Thorn Whip:** obrażenia i opcjonalne przyciągnięcie do 10 stóp celu o rozmiarze najwyżej Large. Przeszkody i sens przemieszczenia rozstrzyga DM.
- **Produce Flame:** automatyczny wariant rzutu płomieniem; samo trzymanie źródła światła pozostaje opisowe.

## Granice

Opis reguły nie oznacza pełnej automatyzacji. Pozostałe warunki featów, wszystkie ich wymagania wstępne oraz szczególne interakcje zaklęć nadal wymagają dalszego wdrażania. Informacja „W programie” w opisie określa faktycznie obsługiwany zakres. Nie wszystkie 319 opisów czarów są mechanicznie zautomatyzowane. Mapa nie sprawdza ścian i widoczności 3D.

## Weryfikacja

Testy logiki obejmują obowiązkowy rozwój bez prowadzenia przez zaklęcia, blokadę podklasy, brak podwójnego ASI, premie half-featów, bonusowy atak i reakcję Polearm Master, Spell Sniper, blokadę leczenia i reakcji. Testy przeglądarkowe sprawdzają wybory featów, ekwipunek, kompletny przepływ awansu i odzyskanie slotu przez osobną zakładkę.
