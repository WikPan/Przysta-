# Przystań · próba niestabilnego połączenia

## Próba z panelem diagnostycznym MG

Po każdej z 12 rund klient MG odpytuje serwer o pomiary. Test wymaga sześciu uczestników po dwa połączenia, odczytów pingu, transferu w obie strony i odnotowania utraty łączności każdego gracza. Sprawdza też odmowę dostępu do raportu z konta gracza. Adresy sieciowe są pobierane osobno przez panel zaproszeń.

| Pomiar | Wynik |
|---|---:|
| Czas pełnej symulacji | 193 s |
| Odzyskanie stanu w 10 oknach po 13 s przerwy | 3,964 s |
| Polecenia graczy, mediana / P95 / maksimum | 312 / 559 / 623 ms |
| Fragmenty z symulowaną utratą | 1330 z 46 123 |
| P95 obliczeń / zapisu / rozsyłania na końcu walki | 11,1 / 16,0 / 46,0 ms |

Ostatni wiersz obejmuje ostatnich 100 próbek każdego rodzaju z końca 12. rundy. Percentyli nie sumujemy. Polecenia graczy obejmują całą próbę. Ping w panelu jest czasem odpowiedzi na osobną sondę. Komputer wykonywał równolegle także inne testy i kompilację. Przy tej próbie korzystaliśmy z lokalnego pośrednika TCP, bez fizycznego VPN.

## Wyniki po poprawkach

Walka trwała 196 sekund symulacji. Przeszło 12 rund, 288 tur, 36 czarów, 84 ataki, 17 osobnych powrotów graczy oraz wspólna awaria dziesięciu połączeń. Po restarcie MG serwer odtworzył stan aktywnej walki. Wznowienie zgłoszenia Haste z tym samym identyfikatorem nie zużyło drugiego slotu.

| Pomiar | Wynik |
|---|---:|
| Fragmenty z symulowaną utratą | 1318 z 45 801 (2,88%) |
| Czas odzyskania stanu wszystkich graczy od powrotu sieci | 3,504 s |
| Odrzucone próby połączenia podczas przerwy | 22 |
| Mediana potwierdzenia graczy (283 polecenia) | 324 ms |
| 95. percentyl graczy | 574 ms |
| Maksimum graczy | 652 ms |
| 95. percentyl łącznie z lokalnym MG (598 poleceń) | 544 ms |

W pierwszej próbie pośrednik mógł zamienić kolejność fragmentów i uszkodzić ramkę WebSocket. Tę próbę odrzucono. Wyniki w tabeli dotyczą ponownego pełnego przebiegu z kolejką zachowującą kolejność TCP. Dodatkowy test zweryfikował zgodność 2 MiB danych przesłanych w obie strony. Podczas części pomiaru komputer wykonywał też inne testy.

## Warunki

MG z dwoma oknami łączy się bezpośrednio z lokalnym serwerem. Dziesięć okien pięciu graczy korzysta z testowego pośrednika TCP. Scenariusz wykorzystuje [walkę 24 jednostek](test-dlugiej-walki.md). Ustawienia systemu, prawdziwe łącze i kampanie użytkownika pozostają bez zmian.

- Każdy kierunek ma 80–160 ms losowego opóźnienia. Daje to 160–320 ms na drogę tam i z powrotem przed doliczeniem pracy aplikacji i retransmisji.
- Pośrednik dzieli odczyty do obliczeń na fragmenty do 1400 bajtów. Każdy ma 3% szans na symulowaną utratę. Jeśli dotyczy to co najmniej jednego fragmentu odczytu, pośrednik dodaje 250 ms oczekiwania na retransmisję i wstrzymuje późniejsze dane do czasu doręczenia wcześniejszych. To przybliżony model wpływu utraty pakietów na TCP. Brak rzeczywistego tunelu, szyfrowania VPN, limitu przepustowości i pomiaru fizycznych pakietów IP.
- Po zapisaniu zgłoszenia Haste na serwerze i przed doręczeniem potwierdzenia pośrednik przerywa komunikację wszystkim graczom na 13 sekund. MG zatwierdza czar i wysyła wiadomość. Po powrocie sieci klienci muszą samodzielnie wznowić połączenia i odzyskać stan. Skrypt ponawia zgłoszenie z tym samym identyfikatorem i sprawdza, czy stan pozostał bez zmian i zużyto jeden slot.
- Dwa niezależne testy serwera sprawdzają zagubienie prośby o odtworzenie stanu oraz brak ostatniej aktualizacji na bezczynnym stole. Klient ponawia prośbę po 1,5 s, potem po 3 s, następnie co 6 s. Pełny stan lub odłączenie zatrzymuje ponawianie. Co 5 s serwer przesyła numer ostatniej aktualizacji.

## Powtórzenie w PowerShellu

```powershell
$env:PRZYSTAN_VPN = '1'
$env:PRZYSTAN_SOAK_ROUNDS = '12'
try {
  npm.cmd test -- tests/multiplayer-soak.test.ts --reporter=verbose
} finally {
  Remove-Item Env:PRZYSTAN_VPN, Env:PRZYSTAN_SOAK_ROUNDS -ErrorAction SilentlyContinue
}
npm.cmd test -- tests/server.test.ts -t "lost resync|idle table"
```

W logu wartości z prefiksem `remote` dotyczą tylko poleceń graczy. Potwierdzenie celowo odcięte podczas awarii nie wchodzi do statystyki czasu odpowiedzi. Czas przywracania odliczamy od wznowienia łączności do odebrania stanu przez ostatnie okno. Zestawienie obejmuje też próby ponownego łączenia, więc czas może zmieniać się między przebiegami.
