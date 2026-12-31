# Aktualizowanie Przystani na Windows

W przenośnej wersji 0.12.2 i nowszych kliknij **Aktualizuj do…** w lewym panelu ekranu startowego. Gdy stół jest otwarty, potwierdź zakończenie sesji. Zostaw aplikację włączoną do końca pobierania. Po sprawdzeniu pliku Przystań zapisze dane, zamknie się i uruchomi ponownie z tego samego miejsca. Nazwa pliku i cel skrótu pozostaną bez zmian, nawet jeśli nazwa EXE zawiera starszy numer. Aktualną wersję znajdziesz na dole panelu.

Wersja 0.12.1 pobiera nowy plik do Pobranych. Wybierz **Pokaż plik EXE**, zamknij starą wersję i uruchom pobraną. W przypadku 0.12.0 pobierz nową wersję ręcznie ze [strony wydań](https://github.com/WikPan/Przysta-/releases).

## Bezpieczeństwo zapisów

Na tym samym koncie Windows aplikacja korzysta z profilu w `%APPDATA%\\Przystan`. Nie usuwaj tego katalogu. Zmiana komputera lub konta wymaga osobnego przeniesienia danych. Sprawdzanie aktualizacji nie wysyła postaci ani kampanii.

Do podmiany potrzebny jest zapisywalny folder na dysku Windows obsługującym zamianę plików. W podfolderze `.Przystan-…` obok EXE znajdziesz kopię `Przystan-poprzednia.exe`. To kopia programu. Kopie kampanii twórz osobno. Po udanym starcie możesz usunąć zbędne kopie programu. Jeśli program nie może przygotować automatycznej podmiany, użyj przycisku **Pokaż plik EXE** lub pobierz wersję ze strony wydań. Brak internetu nie blokuje gry.

## Publikowanie zgodnego wydania

Zwiększ numer wersji w package.json i package-lock.json. Dla wersji X.Y.Z opublikuj stabilne wydanie z tagiem `vX.Y.Z` i plikiem `Przystan-X.Y.Z-Przenosna.exe` do 512 MiB. Najpierw wgraj plik do szkicu i sprawdź jego sumę SHA-256. Po publikacji oznacz wydanie jako najnowsze. Starszy tag z końcówką `-vpn` i plik z końcówką `-VPN.exe` również są obsługiwane.

Aktualizator korzysta z [API wydań GitHuba](https://docs.github.com/en/rest/releases/releases#get-the-latest-release). Suma kontrolna pochodzi z tego samego wydania. Nie jest podpisem cyfrowym wydawcy. Podmiana i restart następują po wyborze aktualizacji przez użytkownika.

## Test podmiany na Windows

Po zbudowaniu przenośnego EXE i mając lokalną wersję 0.12.0 do utworzenia starszego zapisu, wykonaj poniższe polecenia.

```powershell
node_modules/.bin/electron-builder.cmd --config tests/portable-fixture.config.cjs --win portable --x64 --publish never
node src/scripts/smoke-portable.mjs release/Przystan-0.12.3-Przenosna.exe --upgrade --swap
```

Test korzysta z oddzielnego profilu, testowego programu startowego z lokalną symulacją GitHuba i właściwego pliku wydania. Nie publikuj pliku TestPortable.exe.

### Próba z opublikowanym wydaniem 0.12.3

W katalogu release umieść oryginalne wydanie 0.12.2 i lokalny plik 0.12.3 do porównania sumy kontrolnej. Gdy najnowszym publicznym wydaniem jest 0.12.3, uruchom poniższe polecenie.

```powershell
node src/scripts/smoke-portable.mjs release/Przystan-0.12.3-Przenosna.exe --upgrade --github
```

Test tworzy profil w .test-data, zapisuje postać i stół, aktualizuje kopię programu przez GitHub i sprawdza samoczynny restart. Porównuje plik kampanii przed otwarciem stołu, pełną kartę, identyfikator profilu oraz sumy EXE i kopii. Oddzielny port sterowania po restarcie dotyczy tylko testu.
