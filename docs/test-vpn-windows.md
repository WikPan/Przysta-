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
4. W PowerShellu odczytaj [adres IPv4 Tailscale](https://tailscale.com/docs/reference/tailscale-cli) swojego komputera.

```powershell
tailscale ip -4
```

## 3. MG zaprasza do kampanii

1. Uruchom Przystań. Wybierz **Nowy stół** albo **Otwórz stół**. Utrzymuj aplikację i Tailscale włączone przez całą sesję.
2. Kliknij **Zaproś graczy**. W polu **Adres komputera gospodarza** wybierz lub wpisz samo IP z poprzedniego kroku, bez protokołu i portu.
3. Podaj nazwę osoby, wybierz **Dodaj gracza**, potem **Kopiuj link** obok jej imienia. Sprawdź, czy link zawiera IP Tailscale MG. Wartości localhost i 127.0.0.1 wskazują komputer osoby otwierającej link.
4. Przystań próbuje użyć portu TCP 3210. Przy zajętym porcie wybiera inny. Liczy się numer po dwukropku w aktualnym zaproszeniu. Przekaż każdej osobie jej własny pełny link. Nie przekierowuj portu gry na publiczny internet.
5. Przyjmij zgłoszone karty lub przed walką w **Przypisanie postaci** przydziel postać właściwemu graczowi. Przy zmianie portu ponownie skopiuj bieżące zaproszenia. **Nowy link** unieważnia stary dostęp.

## 4. Gracz dołącza

1. Zaakceptuj link Tailscale od MG w przeglądarce. Na komputerze do gry włącz Tailscale na koncie, na którym przyjąłeś udostępnienie.
2. W PowerShellu wstaw prawdziwy adres MG i port z zaproszenia zamiast przykładowych wartości. Nie wklejaj do terminala całego zaproszenia.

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

- Sprawdźcie, czy każde okno pokazuje ten sam stół. Przy pięciu graczach i MG licznik powinien pokazać sześć osób. Przesuńcie własne tokeny, wyślijcie wiadomość i wykonajcie rzut.
- Zagrajcie dwie rundy. Przygotujcie czar wymagający slotu i przywołanie. Na testowym stole jeden gracz wyłącza Tailscale na 15 sekund, a MG wysyła wiadomość. Po powrocie porównajcie turę, PŻ, sloty, przywołania i czat. Przy braku potwierdzenia sprawdźcie wynik przed kolejnym kliknięciem.
- Wykonajcie ponownie `tailscale status` podczas ruchu. [Połączenie bezpośrednie](https://tailscale.com/docs/reference/connection-types) oznaczone `direct` zwykle daje najmniejsze opóźnienia. Początkowe przejście przez DERP może być chwilowe. Przy stałym `relay` sprawdźcie możliwość połączenia bezpośredniego z innej sieci.
- Zapiszcie dla każdej osoby rodzaj trasy, kilka wyników pingu, wskazanie ms na pasku Przystani i czas widocznej reakcji na ruch lub atak. Powtórzcie pomiar w spoczynku i podczas walki. Na próbę zatrzymajcie wysyłanie dużych plików i użyjcie kabla Ethernet.
- 100 ms to 0,1 s. Wskaźnik na pasku mierzy odpowiedź gospodarza na lekkie zapytanie. Akcja wymagająca zapisu i synchronizacji zwykle trwa dłużej. Ręczna decyzja MG dodaje czas oczekiwania na człowieka.

Wyniki pomiarów lokalnych opisują [porównanie synchronizacji](../demo/test-dlugiej-walki.md) i [symulacja awarii łącza](../demo/test-vpn.md).
