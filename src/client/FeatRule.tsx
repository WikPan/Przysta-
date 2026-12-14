import { featRules } from '../shared/feat-rules';
export function FeatRule({
  feat,
}: {
  feat: { name: string; summary: string; automationNote: string };
}) {
  const rule = featRules[feat.name];
  return (
    <div className="feat-rule">
      <strong>{feat.name}</strong>
      <small>
        {feat.name === 'Crusher' ? 'Tasha 2020' : 'D&D 2014'} ·{' '}
        {rule?.requires ?? 'Warunki: sprawdź z DM-em.'}
      </small>
      <ul>
        {(rule?.effects ?? [feat.summary]).map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      <div className="feat-automation">
        <b>W programie</b>
        <p>{feat.automationNote}</p>
      </div>
    </div>
  );
}
