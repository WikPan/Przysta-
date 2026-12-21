# Przedmioty — kontynuacja z laptopa

Baza: origin/main `dc886e4`, osobna gałąź `codex/item-engine`. Poprzedni katalog Game zawiera niezapisane prace nad featami; nie należy kopiować na niego tej wersji ani wykonywać resetu. Zestawienie braków: `demo/kuznia-srd.md`.

## Dodano

Dziewięć wariantów Ioun. Premia do biegłości jest blokiem ogólnym, dostępnym w kuźni i używanym przez wspólną funkcję proficiency: obejmuje testy, expertise, wyszkolone save, ataki i DC. Cechy wykorzystują istniejący blok scoreAdd z limitem. Magazyn zaklęć obsługuje pojemności 3 i 5, zachowuje parametry rzucającego i sprawdza przepełnienie przed wydaniem slotu. Kuźnia, ekwipunek i podgląd drużyny pokazują rzeczywistą pojemność.

Wyposażenie kamienia oznacza orbitowanie. Koszt akcji, przechwycenie i obrażenia samego kamienia nie są automatyzowane. Nie oznaczamy całej rodziny Ioun jako gotowej.

## Następne pasywne mechaniki

- Gotowe: ochrona przed Magic Missile (Brooch of Shielding).
- Gotowe: Periapt of Wound Closure — stabilizacja i podwojenie leczenia kośćmi wytrzymałości.
- Ring of Free Action: ograniczenia ruchu i magia powodująca restrained/paralyzed.
- Ring of Mind Shielding: ochrona umysłu; elementy fabularne wymagają decyzji MG.
- Ioun Awareness, Sustenance, Regeneration: potrzebują odpowiednio modelu zaskoczenia, potrzeb oraz zegara świata.
- Gotowe dla bonusów i cech katalogowych: aktywne kopie o tym samym magicItemId nie sumują swoich korzyści. Działa pierwsza aktywna kopia. Różne przedmioty (np. płaszcz ochrony i Ioun Protection) nadal łączą premie. Klątwy zachowują własny cykl życia; aktywne zdolności i pule użyć pozostają niezależne.

Dane zasad: https://5e.d20srd.org/srd/magicItems/magicItemsAToZ.htm#iounStone

## Weryfikacja etapu

448/448 testów logiki i serwera, w tym 57 scenariuszy item-rules. Sprawdzono rzeczywiste statystyki, expertise, przepełnienie magazynu bez wydania slotu, zapis kampanii i odtworzenie katalogu z bloków. Kontrola typów przechodzi. Nie wykonano jeszcze testu wizualnego kuźni po tej zmianie.

## Kolejny etap pasywnych ochron

Brooch of Shielding i Periapt of Wound Closure są dostępne w katalogu. Trzy flagi cech (magicMissileImmunity, stabilizeDying, doubleHitDieHealing) mają własne etykiety, tagi i bloki w kuźni; działają także w nowym własnym przedmiocie bez identyfikatora katalogu. Leczenie kośćmi wytrzymałości wykorzystuje teraz efektywną Kondycję, wraz z premiami ekwipunku. Stabilizacja zachodzi tylko na początku tury i nie wskrzesza zmarłych.

Testy: 455/455 testów logiki i serwera, w tym 64 scenariusze item-rules. Osobny scenariusz przeglądarkowy: tests/browser/passive-items.spec.ts.

Test kuźni w Chrome przeszedł: utworzenie własnego amuletu z trzema nowymi blokami, zapis do kompendium, przeładowanie strony i ponowne odczytanie wpisu. Build produkcyjny i kontrola typów przechodzą.
