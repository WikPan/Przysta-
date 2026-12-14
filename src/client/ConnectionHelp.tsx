import type { ConnectionProblem } from '../shared/connection-diagnostics';
import { WifiOff } from 'lucide-react';
export function ConnectionHelp({
  problem,
  compact = false,
}: {
  problem: ConnectionProblem | null;
  compact?: boolean;
}) {
  if (!problem) return null;
  return (
    <details className={`connection-help ${compact ? 'compact' : ''}`} open={!compact}>
      <summary>
        <WifiOff size={14} />
        {problem.title}
      </summary>
      <p>{problem.message}</p>
      <ol>
        {problem.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </details>
  );
}
