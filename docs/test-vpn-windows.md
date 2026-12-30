# Przystań przez VPN na Windows

Wariant dla jednego MG i 4–5 graczy. MG prowadzi serwer na swoim komputerze. Każdy gracz łączy się z MG. Dodatkowe okno otwieracie z kampanii, bez drugiego zaproszenia.

**Każdy gracz dostaje dwa różne linki.** Pierwszy, z Tailscale, akceptuje w przeglądarce. Drugi, z Przystani, wkleja w aplikacji. Oba linki przekazujcie prywatnie. Nie wrzucajcie ich do zgłoszeń błędów ani na zrzuty ekranu.

## 1. Przygotowanie

1. Wszyscy używają tego samego wydania Przystani. MG robi kopię kampanii lub tworzy nowy stół do prób.
2. Każdy instaluje [Tailscale dla Windows](https://tailscale.com/docs/install/windows) i loguje się na własne konto. W tym wariancie każdy może zachować własną sieć.
3. Na pierwszą próbę zaproś jednego gracza. Po sprawdzeniu połączenia powtórz procedurę z resztą drużyny.

## 2. MG udostępnia komputer

1. W [Machines](https://console.tailscale.com/admin/machines) odszukaj komputer, na którym prowadzisz sesję.
2. Otwórz **… → Share → Copy invite link**. Pozostaw **Reusable link** wyłączone. Wybierz **Copy share link** i prześlij link prywatnie jednej osobie. Dla każdej kolejnej wygeneruj nowy link.
3. Udostępniasz maszynę. Zależnie od reguł dostępu i zapory mogą być osiągalne także inne usługi. Udostępniaj komputer tylko zaufanym osobom. W razie potrzeby ogranicz dostęp do portu gry zgodnie z [zasadami udostępniania Tailscale](https://tailscale.com/docs/features/sharing). Po próbie możesz cofnąć udostępnienie w Machines.
4. Zostaw Tailscale włączony. Przystań odczyta adresy z lokalnych kart sieciowych. Nie trzeba uruchamiać terminala ani podawać hasła do VPN.

## 3. MG zaprasza do kampanii

1. Uruchom Przystań. Wybierz **Nowy stół** albo **Otwórz stół**. Utrzymuj aplikację i Tailscale włączone przez całą sesję.
2. Otwórz **Zaproś graczy** i zaznacz **Tylko przez VPN**. Sprawdź wybrany adres. Program preferuje Tailscale, a w razie potrzeby możesz wybrać inną rozpoznaną kartę VPN. Po włączeniu ograniczenia osoby połączone przez LAN zostaną rozłączone. Jeśli VPN jest wyłączony, stół pozostanie dostępny tylko lokalnie. Po uruchomieniu VPN wybierz jego adres z listy.
3. Podaj nazwę osoby, wybierz **Dodaj gracza**, potem **Kopiuj link** obok jej imienia. Adres zaproszenia pozostaje zasłonięty. Jeśli system obsługuje udostępnianie z aplikacji, można użyć też **Udostępnij prywatnie**. Sprawdź, czy link zawiera IP Tailscale MG. Wartości localhost i 127.0.0.1 wskazują komputer osoby otwierającej link.
4. Przystań próbuje użyć portu TCP 3210. Przy zajętym porcie wybiera inny. Liczy się numer po dwukropku w aktualnym zaproszeniu. Przekaż każdej osobie jej własny pełny link. Nie przekierowuj portu gry na publiczny internet.
5. Przyjmij zgłoszone karty lub przed walką w **Przypisanie postaci** przydziel postać właściwemu graczowi. Przy zmianie portu ponownie skopiuj bieżące zaproszenia. **Nowy link** unieważnia stary dostęp.

### Jak działa ograniczenie

Przystań zapisuje wybrany adres IPv4 osobno dla każdego stołu. Przy ponownym uruchomieniu lub utracie karty sieciowej gra nie przełącza się na LAN. Po zmianie adresu wybierz nowy w panelu i prześlij aktualne linki. Wyłączenie ograniczenia wymaga potwierdzenia. Ważne zaproszenia nadal działają, więc w razie potrzeby cofnij je oddzielnie.

Aplikacja odrzuca połączenia TCP na innych adresach jeszcze przed obsługą HTTP i WebSocket. Lokalny MG korzysta z adresu pętli zwrotnej. Karty są rozpoznawane po nazwie. Dla Tailscale gra dodatkowo sprawdza [zakres IPv4 obu końców](https://tailscale.com/docs/concepts/tailscale-ip-addresses). Nie przekazuj ruchu przez lokalny serwer pośredniczący. Gra widziałaby go jako lokalne połączenie. Ustawienie dotyczy tylko Przystani, nie zmienia zapory Windows ani uprawnień innych usług. Sam port TCP może nadal być widoczny. Systemowa blokada połączeń przychodzących może uniemożliwić grę również przez VPN.

## 4. Gracz dołącza

1. Zaakceptuj link Tailscale od MG w przeglądarce. Na komputerze do gry włącz Tailscale na koncie, na którym przyjąłeś udostępnienie.
2. Opcjonalnie, jeśli połączenie nie działa, w PowerShellu wstaw prawdziwy adres MG i port z zaproszenia zamiast przykładowych wartości. Nie wklejaj do terminala całego zaproszenia.

```powershell
$adresMG = '100.101.102.103'
$portGry = 3210
tailscale ping $adresMG
tailscale status
Test-NetConnection -ComputerName $adresMG -Port $portGry
```

3. Wynik [Test-NetConnection](https://learn.microsoft.com/en-us/powershell/module/nettcpip/test-netconnection) powinien pokazać `TcpTestSucceeded : True`. Jeśli ping działa, a TCP nie, MG sprawdza aktualny port, działanie stołu oraz reguły dostępu i zapory dla tego portu. Nie wyłączajcie zapory.
4. W Przystani w sekcji **Dołącz do stołu** wybierz swoją postać lub **Bez osobistej karty**. W pole **Zaproszenie do stołu** wklej cały drugi link, razem z częścią `?join=…`. Kliknij **Dołącz do stołu**. Jeśli wysyłasz kartę, zaczekaj na akceptację MG.
5. Po połączeniu wybierz **Drugi ekran**, jeśli chcesz mieć osobno kartę lub księgę zaklęć.

## 5. Próba i opóźnienia

MG otwiera **Diagnostyka stołu** ikoną wykresu obok **Przy stole**. Panel odświeża się co 2 sekundy. Próbki pingu powstają co 5 sekund. Brak odpowiedzi w ciągu 3 sekund może wynikać z opóźnienia i nie jest pomiarem utraty pakietów IP. Przy kilku oknach ping jest ostatnim udanym pomiarem, wahania liczone są w obrębie tego samego połączenia. Zamknięcie ostatniego okna osoby też liczy się jako rozłączenie.

Transfer obejmuje dane Socket.IO gracza we wszystkich jego oknach. Nie obejmuje pobierania grafik ani narzutu VPN. Czasy serwera dotyczą ostatnich 100 próbek. Obliczenia obejmują kopiowanie kampanii i reguły, zapis obejmuje operacje dyskowe, kolejka pokazuje czekanie za innymi akcjami, a rozsyłanie obejmuje przygotowanie widoków i zlecenie wysyłki.

**Ochrona dostępu.** Udostępniaj tylko zaufanym graczom, ogranicz zaporę do portu gry w sieci VPN. Adres w polu zaproszeń określa treść linku. Nie ogranicza nasłuchiwania serwera do wskazanej karty. Nie udostępniaj pulpitu z odsłoniętym linkiem. W razie ujawnienia użyj **Nowy link** lub **Cofnij dostęp**. Pliki zapisów i kopie zapasowe zawierają dane kampanii i klucze dostępu. Zachowaj je na komputerze MG.

- Sprawdźcie, czy każde okno pokazuje ten sam stół. Przy pięciu graczach i MG licznik powinien pokazać sześć osób. Przesuńcie własne tokeny, wyślijcie wiadomość i wykonajcie rzut.
- Zagrajcie dwie rundy. Przygotujcie czar wymagający slotu i przywołanie. Na testowym stole jeden gracz wyłącza Tailscale na 15 sekund, a MG wysyła wiadomość. Po powrocie porównajcie turę, PŻ, sloty, przywołania i czat. Przy braku potwierdzenia sprawdźcie wynik przed kolejnym kliknięciem.
- Wykonajcie ponownie `tailscale status` podczas ruchu. [Połączenie bezpośrednie](https://tailscale.com/docs/reference/connection-types) oznaczone `direct` zwykle daje najmniejsze opóźnienia. Początkowe przejście przez DERP może być chwilowe. Przy stałym `relay` sprawdźcie możliwość połączenia bezpośredniego z innej sieci.
- Zapiszcie dla każdej osoby rodzaj trasy, kilka wyników pingu, wskazanie ms na pasku Przystani i czas widocznej reakcji na ruch lub atak. Powtórzcie pomiar w spoczynku i podczas walki. Na próbę zatrzymajcie wysyłanie dużych plików i użyjcie kabla Ethernet.
- 100 ms to 0,1 s. Wskaźnik na pasku mierzy odpowiedź gospodarza na lekkie zapytanie. Akcja wymagająca zapisu i synchronizacji zwykle trwa dłużej. Ręczna decyzja MG dodaje czas oczekiwania na człowieka.

Wyniki pomiarów lokalnych opisują [porównanie synchronizacji](../demo/test-dlugiej-walki.md) i [symulacja awarii łącza](../demo/test-vpn.md).
