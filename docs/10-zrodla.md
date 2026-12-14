# Źródła zasad i technologii

## D&D 2014

Pierwszy pakiet odwołuje się do zasad 2014. Linki z oznaczeniem Legacy lub Basic Rules 2014 są w tym projekcie celowe. Reguły 2024 mogą służyć późniejszemu osobnemu pakietowi.

- [Sleep 2014](https://www.dndbeyond.com/spells/2254-sleep) — dane i mechanika puli HP użyte w przykładzie kreatora.
- [Zaklęcia Basic Rules 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spells) — Eldritch Blast, Haste i punkty odniesienia dla zaklęć reakcyjnych.
- [Spellcasting 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spellcasting) — koncentracja, czas rzucania i struktura używania zaklęć.
- [Combat 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/combat) — tury, reakcje i ruch po trudnym terenie.
- [Rogue 2014](https://www.dndbeyond.com/classes/12-rogue) — warunki i limit Sneak Attack.
- [Wizard 2014](https://www.dndbeyond.com/classes/8-wizard) — Arcane Recovery i wybór odzyskiwanych slotów.
- [Karta Hex 2014](https://www.dndbeyond.com/spells/2317-hex) — odnośnik z oficjalnego artykułu o warlocku; pełny tekst może wymagać dostępu do podręcznika. Przy implementacji wyjątków sprawdzić tę wersję.
- [Warlock 201 i modyfikowanie Eldritch Blasta](https://www.dndbeyond.com/posts/1487-warlock-201-the-best-spells-for-warlocks) — oficjalny artykuł opisujący pięć Invocations. Przy implementacji granicznych przypadków należy sprawdzić dokładny tekst właściwej zdolności.
- [Oficjalne omówienie Silvery Barbs](https://www.dndbeyond.com/posts/1371-silvery-barbs-snatch-a-victory-from-the-jaws-of) — moment reakcji po udanym rzucie. Obecność dodatku w kampanii wymaga wyboru zawartości przez grupę.
- [SRD i jego wersje](https://www.dndbeyond.com/srd) — oficjalne miejsce pobierania SRD; dla zasad 2014 punktem wyjścia jest SRD 5.1.

Dokumentacja przedstawia własny projekt aplikacji i krótkie przykłady mechanik. Nie stanowi kompletnej biblioteki zasad ani importu podręczników.

## Połączenie i technologie

- [Typy połączeń Tailscale](https://tailscale.com/docs/reference/connection-types) — połączenia bezpośrednie i przez pośrednika. Wybór VPN pozostaje otwarty.
- [WebSocket API](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API) — komunikacja przeglądarki i potrzeba kontroli kolejek po stronie aplikacji.
- [Socket.IO](https://socket.io/docs/v4/) — wybrana biblioteka zdarzeń i ponownego łączenia.
- [Gwarancje dostarczania Socket.IO](https://socket.io/docs/v4/delivery-guarantees) — kontrola potwierdzeń i spójności pozostaje częścią aplikacji.
- [Cykl wydań Node.js](https://nodejs.org/en/about/previous-releases) — wybór wspieranego wydania LTS w momencie implementacji.

Źródła sprawdzono przy przygotowaniu notatek 25 listopada 2026. Parametry wydajności z dokumentu prototypu są celami projektowymi. Nie pochodzą z pomiarów gotowej aplikacji.

Aktualne odnośniki dotyczące React, PixiJS, generatora rzutów, zapisu i narzędzi map znajdują się także bezpośrednio w dokumentach [Wybór technologii](11-wybor-technologii.md) oraz [Import i tworzenie map](12-import-i-tworzenie-map.md).
