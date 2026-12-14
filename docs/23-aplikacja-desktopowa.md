# Przystań na Windows · wersja 0.9.0

## Uruchomienie

W folderze `release` znajdują się dwa gotowe programy:

- **Przystan-Instalator-0.9.0.exe** — instalacja dla bieżącego użytkownika, skrót na pulpicie i w menu Start. Po instalacji uruchamia aplikację. Nie wymaga ręcznego instalowania Node.js ani uruchamiania serwera.
- **Przystan-0.9.0-Przenosna.exe** — uruchomienie bez instalatora. Pierwsze otwarcie rozpakowuje aplikację do folderu tymczasowego. To również kompletna aplikacja, bez osobnego runtime'u do instalacji.

Obie wersje korzystają z tego samego folderu danych użytkownika: **`%APPDATA%\Przystan\tables`**. Zapis nie jest przechowywany obok EXE, więc wymiana pliku programu nie usuwa kampanii. „Przenośna” oznacza brak instalatora, a nie przechowywanie danych na pendrivie. Na ekranie startowym znajduje się przycisk **Otwórz folder danych**.

To lokalne wydanie robocze, bez certyfikatu podpisu kodu i bez automatycznych aktualizacji. Gotowych EXE i danych sesji nie dodajemy do repozytorium Git. Należy udostępniać znajomym wyłącznie gotowy instalator lub przenośny EXE, nie własny folder danych.

Nową nawigację, przesyłanie osobistych kart i panel DM-a opisuje [instrukcja wersji 0.4.0](24-nawigacja-i-osobiste-karty.md).

## Ekran startowy

**Moje stoły** pozwala utworzyć nazwaną kampanię, wrócić do wcześniejszej lub dołączyć przez pełny link zaproszenia od DM-a. Nowa kampania ma osobny zapis i początkowo pustą listę postaci / jednostek. Bohaterów można utworzyć w menedżerze postaci albo skopiować z biblioteki.

Po wybraniu stołu aplikacja uruchamia jego serwer i pokazuje grę w głównym oknie. Górny pasek pozwala wrócić do menu. Ponowne otwarcie aktywnej kampanii przywraca jej widok. Jeśli port 3210 jest zajęty, aplikacja dobiera wolny port; zaproszenia w oknie gry zawierają właściwy adres i port.

Zaproszenia wkleja się w pole **Dołącz do stołu**. Link musi zawierać `http://` albo `https://`, adres gospodarza, port, jeśli jest wymagany, oraz parametr `?join=…`. Aplikacja nie uruchamia serwera dla gracza dołączającego do znajomych. Okno znajomych nie otrzymuje dostępu do plików ani interfejsu sterującego aplikacją gospodarza.

Gra na różnych komputerach nadal wymaga wspólnej sieci LAN lub VPN. Aplikacja nie tworzy VPN-u ani publicznego serwera pośredniczącego. Przy pierwszym hostowaniu Windows może poprosić o dostęp sieciowy; bez niego gracze z innego komputera nie dołączą. Link `localhost` działa tylko na komputerze DM-a — dla znajomych należy wybrać w zaproszeniach adres sieciowy LAN / VPN.

Powrót do menu pozostawia stół uruchomiony. Zamknięcie głównego okna przy uruchomionym stole wymaga potwierdzenia i kończy hostowanie. Przed zakończeniem programu kolejka zapisów jest domykana. Podczas gry postępy zapisują się automatycznie po zaakceptowanych działaniach.

## Moja biblioteka

Biblioteka ma własny zapis, niezależny od kampanii, i działa bez internetu oraz bez otwartego stołu dla graczy. Wykorzystuje istniejące kreatory i kompendia: postacie, potwory, zaklęcia, przedmioty i mapy. Korzysta z wewnętrznego lokalnego serwera, którego nie trzeba uruchamiać ani konfigurować ręcznie i który nie jest wystawiony na sieć LAN.

Prywatne wzorce DM-a są kopiowane do nowej kampanii i uzupełniane przy ponownym otwieraniu stołu. Kopiowane są brakujące identyfikatory, bez nadpisywania istniejących wariantów kampanii. Zmiana wzorca w kampanii nie zmienia oryginału w bibliotece. **Zapisz wzorce** przy kampanii kopiuje jej brakujące prywatne wpisy DM-a do biblioteki; nie kopiuje prywatnych wpisów graczy ani całego zapisu walki.

Mapy dodaje się w **Moja biblioteka → Mapy → Wgraj mapę do biblioteki**. Obrazy map i portretów są przenoszone razem z odpowiednimi materiałami. Dotychczasowe ograniczenia PNG, rozmiaru map oraz liczby kart pozostają takie jak w prototypie.

## Postacie i tokeny

**Moje postacie** pokazuje bohaterów utworzonych w osobnej bibliotece. Przycisk **Twórz i rozwijaj postacie** otwiera kreator i menedżer. Aby użyć bohatera w kampanii, wybierz stół i właściciela, następnie **Dodaj do stołu**. Powstaje niezależna kopia karty i tokena. Lista właścicieli pochodzi z wybranej kampanii.

Istniejące karty z kampanii można nadal eksportować i importować przez dotychczasowe funkcje karty. Nie ma jeszcze automatycznej dwukierunkowej synchronizacji poziomów i zmian między kopią w kampanii a wzorcem osobistej biblioteki.

**Moje tokeny** przyjmuje PNG, JPG i WebP. Program przycina obraz do kwadratu, zmniejsza go i zapisuje jako PNG. Ten sam obraz nie tworzy kolejnych duplikatów. W kreatorze i wyborze portretu lokalnej karty jest przycisk **Z mojej biblioteki tokenów**. Przy dołączeniu do cudzego stołu nadal dostępne jest zwykłe wgrywanie pliku przez kartę; zdalny stół nie otrzymuje dostępu do osobistego folderu biblioteki.

## Dotychczasowy zapis

**Importuj dotychczasowy stół** rozpoznaje folder `data` przy uruchamianym projekcie / wydaniu przenośnym. Jeśli go nie znajdzie, **Importuj zapis kampanii** otwiera wybór pliku `campaign.json`. Należy wskazać plik we wcześniejszym folderze `Game\data`.

Import tworzy osobną kampanię w nowym folderze danych i kopiuje znane pliki map oraz portretów. Zachowuje karty, wpisy, stan walki i zaproszenia z zapisu. Oryginał pozostaje bez zmian. Ponowny import tego samego zapisu tworzy kolejną kopię. Obsługiwany jest aktualny format zapisu prototypu (`version: 2`).

Kopia bezpieczeństwa całej aplikacji użytkownika to kopia folderu `tables`, wykonana najlepiej przy zamkniętym programie. Zapisy kampanii mają również dotychczasowy plik `.bak`. Odinstalowanie programu nie jest skonfigurowane do usuwania danych.

## Budowanie i sprawdzanie

Dla twórcy projektu z zainstalowanym Node.js:

```powershell
npm ci
npm run build:desktop
npm run desktop
npm run test:desktop
npm run package:desktop
```

`build:desktop` buduje interfejs, samodzielną pracownię HTML, backend ESM i izolowany preload Electron. `package:desktop` tworzy instalator i wersję przenośną Windows x64. Wydanie zawiera potrzebny silnik oraz zależności produkcyjne; pliki `data`, `.test-data`, środowiska `.env`, repozytorium i narzędzia deweloperskie nie są jego danymi użytkownika.

W środowisku korzystającym z systemowych certyfikatów Windows pobieranie zależności może wymagać ustawienia `$env:NODE_USE_SYSTEM_CA='1'`. Nie wyłączamy walidacji TLS.

Testy obejmują niezależne kampanie, import bez modyfikowania źródła, prywatne wzorce, katalog tokenów, sprawdzanie zaproszeń oraz rzeczywisty Electron: tworzenie stołu, kopiowanie postaci, powrót po restarcie i odizolowany widok dołączającego gracza. Osobny test spakowanego programu uruchamia gotowy plik EXE z katalogu `release` z danymi testowymi w workspace.

Architektura aplikacji wykorzystuje [model procesów Electron](https://www.electronjs.org/docs/latest/tutorial/process-model) oraz [izolowany preload](https://www.electronjs.org/docs/latest/tutorial/context-isolation/). Instalator bazuje na [NSIS electron-builder](https://www.electron.build/docs/nsis/).

## Poprawka 0.4.1: oddzielenie profili testowych

Zwykły EXE korzysta z `%APPDATA%\Przystan`, również gdy odziedziczy zmienne środowiskowe `PRZYSTAN_DATA_DIR` lub `PRZYSTAN_DESKTOP_TEST`. Alternatywny profil wymaga teraz równocześnie argumentu `--przystan-test-profile`, `PRZYSTAN_DESKTOP_TEST=1` i wskazanego `PRZYSTAN_DATA_DIR`. Harnessy testowe przekazują komplet tych ustawień. Okna testowe pozostają ukryte, a błąd startu testu trafia do stderr i kończy proces bez wyskakującego komunikatu na pulpicie użytkownika.

## Poprawka 0.4.2: niezależne rozpakowywanie wersji przenośnej

Domyślny launcher używał jednego katalogu TEMP dla całego wydania. Każde następne uruchomienie usuwało i odtwarzało ten katalog, a zakończenie launchera ponownie go usuwało. Mogło to usunąć pliki innej, nadal działającej instancji, również po zwykłym dwukrotnym kliknięciu EXE. Błąd `lstat` w katalogu TEMP dotyczył plików programu, a nie zapisów kampanii.

Konfiguracja `portable.unpackDirName: true` wybiera katalog `$PLUGINSDIR` unikalny dla każdego uruchomienia. W użytej wersji electron-builder 26.18.0 potwierdzono to w `NsisTarget.js` i szablonie `portable.nsi`; opis wartości logicznej w dokumentacji tej zależności jest sprzeczny z jej kodem. Zachowanie sprawdza test gotowego EXE: dwie równoczesne instancje mają różne katalogi, a zamknięcie jednej nie usuwa zasobów drugiej.

Testy zamykają proces aplikacji przez polecenie dostępne wyłącznie w jawnym profilu testowym i czekają na zakończenie launchera. Nie kończą samego launchera, pozostawiając działający proces Electron. Instalator nadal zapewnia stałą lokalizację programu i zachowuje dotychczasowe dane użytkownika.

Przy powrocie z dołączonej sesji aplikacja pobiera jeszcze aktualny stan od gospodarza, zanim zapisze lokalną kartę. Test czeka na zakończenie powrotu do menu, zanim odczyta plik zapisu.

Sprawdzono także zwykły ponowny start bez flag testowych przez `src/scripts/smoke-portable-relaunch.ps1`: drugi launcher przekazuje sterowanie pierwszej instancji, kończy pracę, a archiwum `app.asar` pierwszej instancji pozostaje na miejscu z tym samym hashem. Ten test pozostawia normalną aplikację otwartą i wymaga wcześniejszego zamknięcia innych zwykłych instancji Przystani.
