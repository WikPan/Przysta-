# Przystań 0.4.0 — nawigacja i osobiste karty

Biblioteka, kreator i stoły otwierają się w jednym głównym oknie. Górny pasek daje **Wstecz** oraz **Ekran startowy**. Powrót do menu pozostawia własny stół uruchomiony dla graczy. Zamknięcie całej aplikacji kończy hostowanie; program pyta o to przy zamykaniu uruchomionego stołu. Osobne okno karty lub kości na drugim monitorze pozostaje świadomie wybieraną funkcją.

## Karta na komputerze gracza

**Moje postacie** to prywatna biblioteka. Przy tworzeniu nie wybierasz fikcyjnego właściciela z listy uczestników kampanii. Aplikacja zapisuje stałe ID profilu lokalnego w katalogu danych. Nie jest to konto internetowe ani synchronizacja w chmurze. Przeniesienie profilu na inny komputer wymaga skopiowania jego folderu danych.

Przy **Dołącz do stołu** wybierz swoją postać albo dołącz bez osobistej karty. Wybrana karta, w tym portret, trafia do kolejki DM-a. DM widzi imię, poziom, klasę, podstawowe statystyki i czary; wybiera **Tak** albo **Nie**. Akceptowanie i aktualizowanie kart jest dostępne poza walką. Zaproszenie do stołu określa tożsamość gracza; ID profilu nie nadaje uprawnień do cudzych kart.

Pierwsza akceptacja tworzy kopię postaci przy stole i token. Następne zgłoszenia z tego samego profilu i źródłowej karty aktualizują tę kopię, zachowując pozycję i ID tokena. DM zatwierdza również awans zrobiony przed sesją. Jeżeli kopia przy stole zmieniła się od wysłania propozycji, DM musi odrzucić propozycję i poprosić o ponowne dołączenie. Propozycje są widoczne wyłącznie ich autorowi i DM-owi.

Przy powrocie ze stołu lub normalnym zamknięciu aplikacji zaakceptowana karta wraca do biblioteki gracza. Jeżeli lokalna karta zmieniła się niezależnie podczas gry, program tworzy dodatkową kartę **„— kopia z sesji”**, zachowując obie wersje. Odrzucona propozycja nie zastępuje nowej lokalnej karty starszą kopią DM-a. Przy przerwanym połączeniu zapis opiera się na ostatnim otrzymanym stanie; gwałtowne zakończenie procesu nie uruchamia zapisu końcowego. Kopia kampanii pozostaje u DM-a.

## Kreator i zaklęcia

Po lewej znajdują się wybory kreatora, a po prawej aktualizowany podgląd: portret, pochodzenie, klasy, atrybuty z modyfikatorami, cechy rasowe, odblokowane cechy klas i brakujące wybory. Ostateczne HP i zasoby wylicza zapis karty. Cechy klas mają fioletowe akcenty, pochodzenie — turkusowe, a wskazówki wymaganych wyborów — bursztynowe.

Zaklęcia mają oznaczenia sztuczki/kręgu, szkoły i działania, np. ogień, koncentracja, obszar czy przywołanie. Główny symbol jest dobierany według rodzaju obrażeń lub szkoły magii. To wspólny zestaw ikon, bez osobnej ilustracji dla każdego czaru. Tagi pomagają w prezentacji i klasyfikacji; nie czynią opisowego szablonu automatycznym zaklęciem. Metamagia nadal sprawdza jego konkretne parametry mechaniczne.

## Panel DM-a

Po prawej są osobne zakładki **Jednostki**, **Czat**, **Rzuty** i **Biblioteka**. Nie ma powielonego czatu w panelu jednostek ani jego dodatkowego przycisku w lewym pasku. Prawy panel można schować.

Podręczna biblioteka DM-a daje własne wzorce potworów i map oraz dostęp do gotowych przeciwników. Potwory można przeciągać lub rozmieszczać pojedynczo/wielokrotnie. Mapę przeciąga się na stół lub wybiera kliknięciem; zmiana mapy jest blokowana podczas walki. Nowe prywatne wzorce trafiają do uruchomionego własnego stołu przy ponownym wejściu do niego z menu. Pełne kompendium służy do edytowania wzorców.

Propozycje działań i kart pojawiają się w osobnym panelu decyzji, także przy schowanym prawym panelu. **Tak · wykonaj** dopiero rozpoczyna działanie i zużywa wymagane zasoby, **Nie** pozostawia je dostępne. Osłona i powód odrzucenia są opcjami rozwijanymi. Okna reakcji nadal poprzedzają końcowe rozliczenie skutku, jeśli akcja ich wymaga.

W zasadach kampanii można wybrać zgodę DM-a w aplikacji albo uzgodnienie słowne i wykonanie bez dodatkowego pytania. Domyślna zgoda jest teraz poprawnie pokazywana także w starszych zapisach, w których to ustawienie nie występowało.
