# Przystań 0.5.0 — podglądy i cechy rasowe

Kreator pokazuje cechy pochodzenia jako niewielkie kolorowe kafelki. Najechanie lub fokus klawiatury otwiera opis, kliknięcie przypina go, Escape lub kliknięcie poza nim zamyka. Kolory rozróżniają ochronę umysłu, zdolności fey, zmysły, odporności i pozostałe cechy. Informacja o automatycznej ochronie pojawia się przy cechach z obsługiwanymi parametrami; opisowe warunki nadal rozstrzyga DM.

## Podgląd zaklęć

Listy wyboru czarów w kreatorze, wpisy kompendium oraz nagłówki kart spellbooka mają podglądy po najechaniu i fokusie. Tabelka pokazuje szkołę, czas rzucania, zasięg, komponenty, czas trwania oraz obrażenia bazowe lub skutek. Pod nią znajduje się opis. Najechanie na wybór nie zaznacza zaklęcia; checkbox nadal obsługuje zwykły klik i klawiaturę. Dłuższy opis można przewinąć w okienku. Podgląd pozostaje w granicach widoku i może być zamknięty Escape.

Pełne opisy SRD są doładowywane raz i współdzielone przez podglądy. Samodzielna pracownia HTML zawiera te same dane bez konieczności połączenia z internetem. Dla własnego lub zmodyfikowanego zaklęcia podgląd zachowuje jego rzeczywiste parametry; nie zastępuje ich oryginałem SRD. Obrażenia są wartościami bazowymi, przed skalowaniem i modyfikatorami konkretnego rzucenia. Wpis referencyjny może pokazywać kości odczytane z opisu, co nie oznacza pełnej automatyzacji tego czaru.

Karty i pozycje list delikatnie podświetlają się na hover/fokus. Ustawienie systemowe ograniczenia animacji wyłącza nowe przejścia i animację pojawiania się podglądu.

## Tagi

Prezentacja scala powtórzenia i aliasy, np. `concentration` / `Koncentracja`, `necromancy` / `school-necromancy`, `krąg-0` / `cantrip`. Rzeczywisty krąg i szkoła zaklęcia mają pierwszeństwo przed starymi tagami. Kompendium pokazuje jeden zestaw oznaczeń zamiast osobnych zestawów tekstowych i ikonowych.

Szkoła Nekromancja i typ obrażeń Nekrotyczne pozostają oddzielnymi informacjami. Ich podpowiedzi wskazują odpowiednio szkołę i obrażenia. Usunięto powtórzone oznaczenia koncentracji na kartach zaklęć i w kompendium.

## Mechaniki rasowe

Gnome Cunning automatycznie daje advantage na save INT/WIS/CHA przeciw zaklęciom i efektom oznaczonym jako magiczne. Nie obejmuje zwykłych testów, save STR/DEX/CON ani koncentracji (CON). Wybrane disadvantage normalnie anuluje advantage. Szczegóły rzutu wskazują źródło **Gnome Cunning**. Wyłączenie cechy jest respektowane; starsze karty gnomów bez nowych pól nadal działają.

Efekty pochodzące z zaklęć zachowują tę informację również przy ponawianych rzutach na początku/końcu tury. DM może zaznaczyć **Efekt magiczny** przy ręcznym nakładaniu stanu. System nie zgaduje magicznego pochodzenia dowolnego opisu.

Fey Ancestry nadal daje advantage przeciw zauroczeniu i ochronę przed magicznym snem, a nie pełną odporność na zauroczenie. Ustrukturyzowane cechy Dwarven/Stout Resilience uwzględniają także rzuty przeciw obrażeniom od trucizny, nawet gdy zaklęcie nie nakłada stanu Poisoned. Odporności i te modyfikatory działają na podstawie rzeczywistych parametrów efektu; kosmetyczny tag nie zmienia rodzaju obrażeń.
