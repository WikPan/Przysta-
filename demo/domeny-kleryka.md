# Kleryk · siedem domen z PHB 2014

Wybierz domenę w kreatorze postaci. W trakcie walki rozwiń **Moce domeny**. Poza walką otwórz zasoby na karcie wystawionej na mapę. Kliknij kafelek, aby zobaczyć jego ustawienia. Automatyczne reakcje trzeba włączyć, a ich ustawienia są zapisywane z postacią. Gra sprawdza koszty po stronie serwera.

## Co działa przy stole

| Domena | Mechaniki |
| --- | --- |
| [Życie](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes) | Biegłość w ciężkim pancerzu. Preserve Life rozdziela pulę między wskazane osoby. Niedozwolone cele, nadmiar punktów oraz przekroczenie połowy PŻ blokują wydanie zasobu. Działają też premie do leczenia z poprzednich wersji. |
| [Wiedza](https://dnd5e.wikidot.com/cleric:knowledge) | Wybór dwóch ekspertyz i języków. Knowledge of the Ages daje czasową biegłość w umiejętności lub narzędziu. Po wybraniu narzędzia można rzucić z wybraną cechą. Read Thoughts sprawdza WIS, udana obrona blokuje ponowne użycie na tym celu do długiego odpoczynku kleryka. Po porażce ponownie wybierz cel i wpisz sugestię. Visions of the Past korzysta z osobnego zasobu, czasu i koncentracji. |
| [Światło](https://dnd5e.wikidot.com/cleric:light) | Sztuczka Light tworzy światło przy rzucającym. Warding Flare nakłada utrudnienie na atak. Improved Flare pozwala wskazać sojusznika. Radiance of the Dawn rozlicza wspólny rzut, obronę CON i odporności dla wskazanych wrogów. Corona of Light porusza się z klerykiem i sprawdza zasięg przy tworzeniu testu obronnego czaru ognia lub blasku. |
| [Natura](https://dnd5e.wikidot.com/cleric:nature) | Ciężkie pancerze, wybór biegłości i sztuczki druida jako czaru kleryka. Charm Animals and Plants obejmuje wskazane bestie i rośliny. Obrażenia zrywają urok. Master of Nature kolejkuje Unik, Sprint lub Odskok na turę każdego podwładnego. Dampen Elements zużywa reakcję na pasujące obrażenia przy rozliczaniu ataku lub czaru. |
| [Burza](https://dnd5e.wikidot.com/cleric:tempest) | Broń bojowa i ciężkie pancerze. Wrath of the Storm daje wybór grzmotu lub błyskawic. Destructive Wrath maksymalizuje następny pasujący rzut i wyłącza się. Thunderbolt Strike przesuwa trafiony cel przy obrażeniach od błyskawic. Stormborn włącza lot po potwierdzeniu terenu. |
| [Oszustwo](https://dnd5e.wikidot.com/cleric:trickery) | Blessing of the Trickster daje przewagę w testach skradania na karcie. Invoke Duplicity tworzy iluzję, od 17. poziomu do czterech. Ustal pozycje w kratkach od postaci. Wybierz źródło czaru w oknie celowania. Przesunięcie kosztuje akcję dodatkową. Utrata koncentracji usuwa iluzje. Cloak of Shadows kończy się po ataku, rzuceniu czaru lub z końcem następnej tury. |
| [Wojna](https://dnd5e.wikidot.com/cleric:war) | Broń bojowa i ciężkie pancerze. Z włączonym War Priest ponownie zaatakuj bronią po wyczerpaniu ataków. Guided Strike oraz War God’s Blessing działają w automatycznym rozliczeniu ataku tylko, gdy +10 zmieni wynik. W drugim przypadku należy wybrać sojusznika. Avatar of Battle chroni przed niemagicznymi obrażeniami fizycznymi. |

Premie 8. i 14. poziomu opisuje [rejestr rozwoju postaci](kuznia-postaci.md).

## Kuźnia

Przeciągnij **Moc specjalna** do projektu rasy, klasy lub podklasy. Wybierz mechanikę, nazwę i poziom odblokowania. Zależnie od wariantu ustaw zasięg, czas w rundach albo liczbę i rodzaj kości. Przykład testowy to wojownik Latarnik z wybuchem 4k10 + poziom na 45 stóp. Wariant tej samej mocy zastępuje bazowe parametry. Moce wymagające Channel Divinity korzystają ze wspólnej puli. Kolejne kopie tej samej mocy nie mnożą zasobów.

## Decyzje MG i granice automatyzacji

- Wybór wrogów, zgoda na błogosławieństwo, widoczność poza przeszkodami wykrywanymi przez silnik i warunki terenowe Stormborn pozostają przy stole. Dla aury należy zaznaczyć także wrogów, którzy mogą dopiero wejść w zasięg. Gra nie rozpoznaje nastawienia na podstawie fabuły.
- MG opisuje odczytane myśli i wydarzenia, ocenia sens sugestii, wykonuje fabularne polecenia i rozstrzyga interakcje niemodelowane przez mapę. Dowolny tekst rozkazu wyświetla się przy celu. Automatyczne wykonanie dotyczy trzech zdefiniowanych rozkazów.
- Testy mocy domen używają bezpośrednich rzutów serwera. Nie mają wszystkich okien reakcji zwykłego rzucania zaklęć. Tryb ręcznego rozliczania przez MG nie uruchamia automatycznej korekty trafienia o +10. Reakcje nie obejmują każdej ręcznej zmiany PŻ ani każdego źródła obrażeń na mapie.
- Sztuczki korzystają z istniejącego katalogu i jego zakresu automatyzacji. Light jest wizualizowane przy postaci. Iluzje są znacznikami, a nie osobnymi jednostkami.
- Testy w `tests/domains.test.ts` i `tests/browser/domains.spec.ts` sprawdzają mechaniki oraz zapis. Pełny test wieloosobowy na dwóch komputerach pozostaje osobnym krokiem.
