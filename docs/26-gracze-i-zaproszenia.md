# Gracze i zaproszenia · wersja 0.6.0

## Panel prowadzącego

Otwórz **Zaproś graczy**. Wpisz nazwę i wybierz **Dodaj gracza**. Każda osoba otrzymuje osobne ID i losowy link, niezależne od nazw postaci. Nazwy uczestników muszą być różne; limit to 32 osoby na stół. Nowe stoły desktopowe zaczynają wyłącznie z prowadzącym. Istniejące kampanie, gracze i przypisania pozostają zachowane.

Wybierz adres gospodarza z LAN lub VPN, skopiuj link i przekaż go właściwej osobie. `localhost` oraz `127.0.0.1` działają wyłącznie na komputerze gospodarza. Gracz wkleja pełny link na ekranie startowym swojej aplikacji; może jednocześnie wskazać osobistą kartę do przesłania DM-owi. Akceptacja karty pozostaje osobnym krokiem DM-a.

Panel pokazuje połączenie gracza i jego postacie. Zmiana nazwy aktualizuje bieżący widok oraz podpis nowych wiadomości; nie zmienia ID ani linku. Wcześniejsze wiadomości zachowują poprzedni podpis.

**Cofnij dostęp** unieważnia link i rozłącza wszystkie połączenia tej osoby, również dodatkowe okna i połączenie osobistej karty. Nie usuwa postaci, wyposażenia, zapisów ani prywatnego kompendium. Gracz zobaczy komunikat i pole ponownego dołączenia. Oczekujące propozycje działań i aktualizacje kart tej osoby zostają usunięte. Cofnięcie obowiązuje dopiero po udanym zapisie; błąd dysku nie powoduje częściowej zmiany uprawnień.

**Nowy link** zastępuje dotychczasowe zaproszenie i rozłącza jego bieżące połączenia. **Przywróć dostęp** ponownie udostępnia tę samą tożsamość z nowym linkiem. Postacie i przypisania zostają zachowane. Zmiany dostępu wymagają potwierdzenia w panelu.

## Własność postaci

W części **Przypisanie postaci** wybierz nowego właściciela. Zmiana obejmuje bohatera, jego familiara, kontrolowanych nieumarłych i pozostałych przywołańców, również nieobecnych na mapie. Zmienia właściciela kart i tokenów oraz zwalnia przeciąganie przez poprzedniego właściciela. Nie przenosi prywatnego kompendium gracza.

Przekazanie odłącza dotychczasowe powiązanie osobistej karty: wcześniejszy właściciel nie może nadpisać przekazanej postaci przez ponowne przesłanie własnej kopii. Nierozpatrzone aktualizacje i działania przekazywanych postaci zostają usunięte. Zmiana jest dostępna poza walką; przywołańca przekazuje się razem z główną postacią.

## Próba na dwóch komputerach

Tego sprawdzenia nie zastępują automatyczne testy wielu klientów na jednym komputerze.

1. Na obu komputerach uruchom wersję 0.6.0. Połącz je przez LAN lub używany przez Was VPN.
2. DM tworzy stół, dodaje gracza i wysyła zaproszenie z adresem LAN/VPN. Windows musi zezwalać aplikacji gospodarza na połączenia w używanej sieci.
3. Gracz wybiera osobistą postać i dołącza. DM akceptuje kartę. Sprawdźcie, że drugi gracz nie widzi cudzych prywatnych kart ani zaproszeń.
4. Przesuńcie token, wykonajcie rzut, rozpocznijcie walkę i zatwierdźcie zaklęcie. Porównajcie pozycję, wynik, zużycie akcji i slotu na obu komputerach.
5. Rozłączcie gracza od sieci, po czym połączcie ponownie. Oczekiwany jest aktualny stan, bez powtórnego zużycia zasobów.
6. Cofnijcie zaproszenie podczas połączenia. Stary link ma przestać działać, a karta pozostać u DM-a. Przywróćcie dostęp i dołączcie nowym linkiem.
7. Wróćcie do menu, zakończcie aplikacje, uruchomcie je ponownie i sprawdźcie zapisy kampanii oraz osobistej karty.

## Zakres sprawdzenia

Automatyczne testy obejmują uprawnienia, unikalne nazwy, ponowienie żądania, prywatność, przekazanie przywołańców, rozłączenie kilku klientów, odrzucenie starego linku i działania oczekującego za cofnięciem uprawnień, błąd zapisu, ponowne dołączenie oraz restart serwera. Scenariusz interfejsu przechodzi przez dodanie, przypisanie, zmianę nazwy, cofnięcie i przywrócenie dostępu w osobnej sesji gracza. Test desktopowy tworzy rzeczywistego gracza na pustym stole i przesyła jego osobistą kartę.

Do wykonania z drużyną pozostaje próba fizycznego LAN/VPN. Ta wersja nie dodaje dalszych mechanik klas i zaklęć ani automatycznego zapisu osobistej karty podczas gry; osobista kopia nadal aktualizuje się przy powrocie lub poprawnym zamknięciu aplikacji. Kampania DM-a zapisuje zatwierdzone działania na bieżąco.

Weryfikacja wydania 0.6.0 (5 grudnia 2026): kompilacja TypeScript i oba interfejsy przeszły; 280 testów logiki/serwera, 10 scenariuszy przeglądarkowych i 3 scenariusze gotowej aplikacji Windows zakończyły się powodzeniem. Dwa uruchomienia tego samego przenośnego EXE użyły oddzielnych katalogów programu; zamknięcie drugiego nie usunęło plików pierwszego, a oba launchery zakończyły się poprawnie.
