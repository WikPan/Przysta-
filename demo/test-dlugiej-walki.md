# Długa walka w Przystani

## Porównanie synchronizacji

Oba przebiegi wykonano lokalnie na tym samym komputerze, z 12 klientami, 12 rundami i 598 poleceniami. W obu zakończono 288 tur, 36 czarów, 84 ataki, 18 powrotów graczy oraz restart serwera. Rzuty i inicjatywa są losowe. To po jednym przebiegu każdej wersji.

| Pomiar | Przed | Po | Spadek |
|---|---:|---:|---:|
| Mediana czasu do potwierdzenia | 105 ms | 51 ms | 51% |
| 95. percentyl | 458 ms | 139 ms | 70% |
| Maksimum | 711 ms | 234 ms | 67% |
| Dane aktualizacji łącznie | 892,03 MB | 65,18 MB | 93% |
| Czas symulacji | 102 s | 64 s | 37% |

Pomiar czasu obejmuje potwierdzenie przez serwer, w tym zapis i zlecenie rozesłania zmian. Nie obejmuje renderowania u odbiorców. Dane to suma bajtów UTF-8 komunikatów `session:snapshot` i `session:delta` odebranych przez wszystkie gniazda, bez map, pomiarów obecności, odpowiedzi na polecenia i narzutu protokołów sieciowych.

Serwer wylicza widok raz na osobę po uwzględnieniu uprawnień. Okna z tą samą wersją otrzymują wspólną aktualizację. Pełny widok trafia do nowego okna przy wejściu, po powrocie i przy niezgodności numerów aktualizacji. Klient bez obsługi zmian dostaje pełne widoki. Lista obecnych osób aktualizuje się osobno.

## Pierwszy historyczny przebieg

Test przeszedł w 101 sekund przyspieszonej symulacji. Wykonano 12 rund, 288 tur, 36 skutecznie zgłoszonych czarów, 84 ataki bronią i 18 powrotów gracza z dwoma oknami. Po restarcie wszystkie 12 połączeń odtworzyło sesję. Każdy szkielet zużył dokładnie 12 strzał.

W 11. rundzie serwer odrzucił dodatkową próbę rzucenia Fire Bolt podczas osłabienia po Haste. Wersja kampanii pozostała bez zmian. W 12. rundzie Iskra znów mogła rzucać czary.

Klienci odebrali łącznie 7956 aktualizacji stanu. Spośród 598 poleceń 95% otrzymało odpowiedź w ciągu 448 ms, a najdłuższe oczekiwanie wyniosło 737 ms. To czasy potwierdzenia poleceń z zapisem i rozsyłaniem zmian. W trakcie pomiaru komputer wykonywał też krótszą próbę i kontrolę typów, co mogło wpłynąć na wynik.

## Jak powtórzyć próbę

W PowerShellu, w katalogu projektu z zainstalowanymi zależnościami, uruchom poniższe polecenia. Test jest włączany osobno, żeby zwykły zestaw testów nie trwał o kilka minut dłużej.

```powershell
$env:PRZYSTAN_SOAK_ROUNDS = '12'
try {
  npm.cmd test -- tests/multiplayer-soak.test.ts --reporter=verbose
} finally {
  Remove-Item Env:PRZYSTAN_SOAK_ROUNDS -ErrorAction SilentlyContinue
}
```

Skrypt zakłada tymczasową kampanię z mapą Krypty i własny serwer na 127.0.0.1. Po zakończeniu usuwa swój katalog testowy. Liczbę rund można zmniejszyć do 2 na krótką próbę. W tym scenariuszu łucznicy mają po 20 strzał.

## Co się dzieje przy stole

1. MG i pięciu graczy łączą się przez Socket.IO. Każda osoba ma dwa połączenia. Symulacja korzysta z tych samych poleceń sieciowych co klient gry.
2. Mira używa Animate Dead z 4. kręgu przed walką. Jej oba połączenia zamykają się przed decyzją MG. Po zatwierdzeniu i powrocie gracz ponawia to samo żądanie. Oczekiwany wynik to jeden zużyty slot i trzy nowe szkielety obok jednego obecnego wcześniej.
3. Do inicjatywy wchodzi pięć postaci, cztery szkielety oraz piętnaście zombie. Gracze akceptują rzuty oczekujące na decyzję, w tym inicjatywę z Lucky.
4. Iskra rzuca Haste na siebie. Czarujący używają Fire Bolt, szkielety strzelają z łuków, wojownik i mnich walczą wręcz. Jedno zombie atakuje mnicha. Pozostałe zombie przechodzą swoje tury bez ataku. Cel drużyny i dwie postacie walczące w zwarciu mają po 2000 PŻ na potrzeby testu.
5. W każdej rundzie inny gracz z rotacji opuszcza oba okna. Pozostałe osoby równocześnie piszą na czacie. Po powrocie skrypt sprawdza widoczność wiadomości MG. Co trzecią rundę Sora rozłącza się też podczas rozpatrywania czaru.
6. Po każdej rundzie wszystkie okna muszą odebrać bieżącą wersję kampanii. Test porównuje kolejkę, turę, rundę, PŻ, sloty, koncentrację i kontrolę przywołań w zakresie kart dostępnych dla danej osoby.
7. Podczas aktywnej walki serwer jest poprawnie zamykany i ponownie uruchamiany z zapisu. Test porównuje stan walki sprzed restartu i po nim, łączy ponownie dwanaście okien i kończy starcie.

## Granice próby

Test obejmuje logikę serwera i synchronizację danych na jednym komputerze. Używa klientów sieciowych bez grafiki. Ponowne połączenie tworzy nowe gniazda z dotychczasowym zaproszeniem. Próba nie mierzy płynności renderowania, awarii zasilania ani wpływu utraty pakietów w LAN lub VPN. Czasy potwierdzeń obejmują działanie serwera i klienta testowego na tej samej maszynie.
