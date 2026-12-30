import { domainPower } from '../shared/domain-powers';
import { Flame, Diamond, Moon } from 'lucide-react';
import type { Character } from '../shared/characters';
import { classLevel } from '../shared/rule-packs';
import './class-meter.css';
export function ClassMeter({ c, id }: { c: Character; id: string }) {
  const pact = id === 'pact',
    ki = id === 'ki',
    f = domainPower(c, 'superiorityDice')?.rank ?? classLevel(c, 'fighter');
  const r = pact ? c.pactSlots : c.resources.find((r) => r.id === id);
  if (!r?.max) return null;
  const title = pact
    ? 'Sloty paktu · ' + ['', 'I', 'II', 'III', 'IV', 'V'][c.pactSlots.level]
    : ki
      ? 'Ki'
      : 'Manewry · k' + (f >= 18 ? 12 : f >= 10 ? 10 : 8);
  const desc = title + ' · ' + r.remaining + '/' + r.max + ' · odnowa po krótkim odpoczynku';
  return (
    <span className={'class-meter meter-' + id} role="img" aria-label={desc} title={desc}>
      <small>
        {pact && <Moon size={13} />} {title}
      </small>
      <i aria-hidden="true">
        {Array.from({ length: Math.min(r.max, 20) }, (_, j) => (
          <em key={j} className={j < r.remaining ? 'charged' : ''}>
            {pact ? null : ki ? <Flame size={13} /> : <Diamond size={13} />}
          </em>
        ))}
      </i>
      <strong>
        {r.remaining}/{r.max}
      </strong>
    </span>
  );
}
