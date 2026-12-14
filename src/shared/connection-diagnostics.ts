export const SESSION_PROTOCOL = 1;

export type ConnectionProblem = {
  code: 'invitation' | 'revoked' | 'timeout' | 'address' | 'refused' | 'network' | 'protocol';
  title: string;
  message: string;
  steps: string[];
  terminal: boolean;
};

export function connectionProblem(error: unknown, address: string): ConnectionProblem {
  const reason =
    error instanceof Error
      ? `${error.name} ${error.message} ${(error.cause as { code?: string })?.code ?? ''}`
      : String(error);
  let host = '';
  try {
    host = new URL(address).hostname;
  } catch {
    /* an invalid URL is handled by the invitation form */
  }
  const loopback = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(host);
  const networkSteps = [
    'Sprawdź, czy DM uruchomił stół i wysłał aktualny adres wraz z portem.',
    'Potwierdźcie wspólną sieć LAN lub działające połączenie VPN.',
    'Jeśli adres jest poprawny, sprawdźcie dostęp Przystani przez zaporę na komputerze DM-a.',
    ...(loopback
      ? [
          'Ten link wskazuje localhost, czyli ten komputer. Dla stołu na innym komputerze potrzebny jest adres LAN/VPN gospodarza.',
        ]
      : []),
  ];
  if (/cofn|revok/i.test(reason))
    return {
      code: 'revoked',
      title: 'Dostęp do stołu został cofnięty',
      message: 'DM cofnął zaproszenie. Poproś o nowy link do stołu.',
      steps: [
        'Dotychczasowy link nie przywróci dostępu. DM może przywrócić tę samą tożsamość z nowym zaproszeniem.',
      ],
      terminal: true,
    };
  if (/zaproszenie|invitation|unauthoriz/i.test(reason))
    return {
      code: 'invitation',
      title: 'Zaproszenie jest nieprawidłowe',
      message:
        'Zaproszenie jest nieprawidłowe lub zostało zastąpione. Poproś DM-a o aktualny link.',
      steps: [
        'Wklej cały link, razem z częścią ?join=… .',
        'Każdy gracz używa własnego zaproszenia.',
      ],
      terminal: true,
    };
  if (/protok|protocol|not-przystan|incompatible/i.test(reason))
    return {
      code: 'protocol',
      title: 'Niezgodna wersja połączenia',
      message: 'Pod tym adresem nie ma zgodnego serwera Przystani.',
      steps: [
        'Uruchomcie tę samą wersję aplikacji po obu stronach.',
        'Sprawdź port i aktualny link — może prowadzić do innej usługi.',
      ],
      terminal: true,
    };
  if (/ENOTFOUND|EAI_AGAIN|ERR_NAME_NOT_RESOLVED/i.test(reason))
    return {
      code: 'address',
      title: 'Nie odnaleziono adresu gospodarza',
      message: 'Nie można odnaleźć komputera o podanej nazwie.',
      steps: [
        'Sprawdź pisownię adresu. Poproś DM-a o link z jego adresem IP w LAN/VPN.',
        ...networkSteps,
      ],
      terminal: false,
    };
  if (/ECONNREFUSED|ERR_CONNECTION_REFUSED/i.test(reason))
    return {
      code: 'refused',
      title: 'Połączenie zostało odrzucone',
      message: 'Komputer nie przyjął połączenia na podanym porcie.',
      steps: networkSteps,
      terminal: false,
    };
  if (/timeout|timed.out|AbortError|ETIMEDOUT/i.test(reason))
    return {
      code: 'timeout',
      title: 'Upłynął czas oczekiwania',
      message: 'Gospodarz nie odpowiedział na czas.',
      steps: networkSteps,
      terminal: false,
    };
  return {
    code: 'network',
    title: 'Brak połączenia z gospodarzem',
    message:
      'Nie można połączyć się ze stołem. Przyczyny nie da się ustalić na podstawie samego przerwania połączenia.',
    steps: networkSteps,
    terminal: false,
  };
}

export function formatConnectionProblem(problem: ConnectionProblem) {
  return [problem.message, ...problem.steps].join(' ');
}

export async function inspectHost(
  origin: string,
  fetcher: typeof fetch = fetch,
): Promise<ConnectionProblem | null> {
  try {
    const response = await fetcher(new URL('/api/health', origin), {
      signal: AbortSignal.timeout(4500),
      redirect: 'error',
      cache: 'no-store',
    });
    if (!response.ok) return connectionProblem(Error('not-przystan'), origin);
    const health: unknown = await response.json();
    if (!health || typeof health !== 'object' || (health as { ok?: unknown }).ok !== true)
      return connectionProblem(Error('not-przystan'), origin);
    const info = health as { protocol?: unknown; app?: unknown };
    if (
      (info.app !== undefined && info.app !== 'przystan') ||
      (info.protocol !== undefined && info.protocol !== SESSION_PROTOCOL)
    )
      return connectionProblem(Error('incompatible protocol'), origin);
    return null; // Existing Przystań versions did not expose a protocol field.
  } catch (error) {
    if (error instanceof SyntaxError) return connectionProblem(Error('not-przystan'), origin);
    return connectionProblem(error, origin);
  }
}
