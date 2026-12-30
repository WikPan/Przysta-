# Aktualizowanie Przystani na Windows

Wersja 0.12.0 wymaga jednorazowego pobrania nowszego pliku z [wydań Przystani](https://github.com/WikPan/Przysta-/releases). Od wersji 0.12.1 aplikacja przy uruchomieniu sprawdza najnowsze wydanie na GitHubie. Błąd sieci nie blokuje gry. Sprawdzenie możesz ponowić w dolnej części lewego panelu na ekranie startowym.

1. Kliknij **Pobierz** przy numerze nowej wersji. Na czas pobierania zostaw aplikację otwartą.
2. Po sprawdzeniu rozmiaru i sumy SHA-256 kliknij **Pokaż plik EXE**.
3. Dokończ sesję, zamknij starą wersję i uruchom pobrany plik. Jeśli korzystasz ze skrótu, zaktualizuj go.

Nowy plik znajduje się w osobnym podfolderze systemowego katalogu Pobrane. Na tym samym koncie Windows obie wersje korzystają z profilu w `%APPDATA%\Przystan`. Nie usuwaj tego katalogu. Zmiana komputera lub konta wymaga osobnego przeniesienia danych. Sprawdzanie aktualizacji nie wysyła postaci ani kampanii.

## Publikowanie zgodnego wydania

Zwiększ numer wersji w package.json i package-lock.json. Dla wersji X.Y.Z opublikuj stabilne wydanie z tagiem `vX.Y.Z` i plikiem `Przystan-X.Y.Z-Przenosna.exe` do 512 MiB. Najpierw wgraj plik do szkicu i sprawdź jego sumę SHA-256. Po publikacji oznacz wydanie jako najnowsze. Starszy tag z końcówką `-vpn` i plik z końcówką `-VPN.exe` również są obsługiwane.

Aktualizator korzysta z [API wydań GitHuba](https://docs.github.com/en/rest/releases/releases#get-the-latest-release). Suma kontrolna pochodzi z tego samego wydania. Nie jest podpisem cyfrowym wydawcy. Program nie uruchamia pobranego pliku automatycznie.
