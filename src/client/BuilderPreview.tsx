import {Media} from './Media';
import { abilityScore } from '../shared/character-extras';
import { designFor } from '../shared/designs';
import { FeatRule } from './FeatRule';
import { Inspect } from './Inspect';
import { UserRound, Sparkles, Shield, CheckCircle2 } from 'lucide-react';
import type { Character } from '../shared/characters';
import { abilities, abilityNames, modifier, skills, blankCharacter } from '../shared/characters';
import type { Progression } from '../shared/progression-schema';
import { races, classes, feats } from '../shared/rule-packs';
import { generatedFeatures } from '../shared/character-build';
import { classMilestones } from '../shared/class-milestones';
export function BuilderPreview({
  name,
  portrait,
  plan,
  scores,
  errors,
}: {
  name: string;
  portrait: string;
  plan: Progression;
  scores: Character['abilities'];
  errors: string[];
}) {
  const race = races.find((r) => r.id === plan.raceId),
    subrace = race?.subraces.find((r) => r.id === plan.subraceId),
    level = plan.classes.reduce((n, c) => n + c.level, 0);
  const preview = blankCharacter('preview', 'local', 'Podgląd');
  preview.progression = structuredClone(plan);
  preview.abilities = scores;
  generatedFeatures(preview);
  const features = plan.classes.flatMap((c) =>
    (classMilestones[c.classId] ?? []).slice(0, c.level).flatMap((text, i) =>
      text
        .split(';')
        .filter((t) => t.trim() && t.trim() !== '—')
        .map((t) => ({
          name: t.trim(),
          level: i + 1,
          className: classes.find((v) => v.id === c.classId)?.name,
        })),
    ),
  );
  return (
    <aside className="builder-preview" aria-label="Podgląd tworzonej postaci">
      <small className="preview-eyebrow">TWOJA KARTA · PODGLĄD NA ŻYWO</small>
      <header>
        <span className="preview-portrait">
          {portrait ? <Media src={portrait} alt="Portret postaci" /> : <UserRound size={34} />}
        </span>
        <div>
          <h3>{name.trim() || 'Twój bohater'}</h3>
          <p>
            {designFor(plan, 'race', plan.raceId)?.name ?? race?.name}
            {subrace ? ` · ${subrace.name}` : ''}
          </p>
          <b>
            Poziom {level} · PB +{Math.ceil(level / 4) + 1}
          </b>
        </div>
      </header>
      <div className="preview-classes">
        {plan.classes.map((c) => (
          <span key={c.classId}>
            {classes.find((v) => v.id === c.classId)?.name} {c.level}
            {c.subclassId
              ? ` · ${classes.find((v) => v.id === c.classId)?.subclasses.find((v) => v.id === c.subclassId)?.name ?? c.subclassId}`
              : ''}
          </span>
        ))}
      </div>
      <div className="preview-abilities">
        {abilities.map((key) => (
          <div key={key}>
            <small>{abilityNames[key]}</small>
            <b>{abilityScore(preview, key)}</b>
            <span>
              {modifier(abilityScore(preview, key)) >= 0 ? '+' : ''}
              {modifier(abilityScore(preview, key))}
            </span>
          </div>
        ))}
      </div>
      <section>
        <h4>
          <Shield size={15} /> Pochodzenie
        </h4>
        <div className="preview-feature-list preview-ancestry">
          {preview.features
            .filter((f) => f.source === 'ancestry')
            .map((t) => (
              <Inspect
                key={t.id}
                label={`Cecha rasowa: ${t.name}`}
                className={`ancestry-chip ${/gnome-cunning/.test(t.id) ? 'trait-mind' : /fey/.test(t.id) ? 'trait-fey' : /darkvision/.test(t.id) ? 'trait-senses' : /resistance|resilience|poison/.test(t.id) ? 'trait-resilience' : 'trait-nature'}`}
                content={
                  <>
                    <p>{t.description}</p>
                    {(t.magicResistance ||
                      t.magicSaveAbilities?.length ||
                      t.advantageConditions.length ||
                      t.immuneTags.length ||
                      t.damageResistances?.length) && (
                      <p className="trait-automation">
                        Ochrona i modyfikatory tej cechy są uwzględniane automatycznie przy
                        odpowiednich efektach.
                      </p>
                    )}
                  </>
                }
              >
                {t.name}
              </Inspect>
            ))}
        </div>
      </section>
      <section>
        <h4>
          <Sparkles size={15} /> Cechy klasowe
        </h4>
        <div className="preview-feature-list">
          {preview.features
            .filter(
              (f) =>
                f.source === 'class' && (f.tags?.includes('subclass') || f.tags?.includes('forge')),
            )
            .map((f) => (
              <span key={f.id} title={f.description}>
                {f.name}
                <small>{f.tags?.find((t) => t.startsWith('class-level-'))?.slice(12)}</small>
              </span>
            ))}
          {features.map((f, i) => (
            <span key={i} title={`${f.className} · poziom ${f.level}`}>
              {f.name}
              <small>{f.level}</small>
            </span>
          ))}
        </div>
      </section>
      {!!plan.feats.length && (
        <section>
          <h4>Featy</h4>
          <div className="preview-feature-list">
            {plan.feats.map((id) => {
              const feat = feats.find((f) => f.id === id);
              return feat ? (
                <Inspect key={id} label={feat.name} content={<FeatRule feat={feat} />}>
                  <span>{feat.name}</span>
                </Inspect>
              ) : null;
            })}
          </div>
        </section>
      )}
      <section>
        <h4>Biegłości i wybory</h4>
        <p>
          {(plan.choices.skills ?? [])
            .map((id) => skills[id as keyof typeof skills]?.[0] ?? id)
            .join(' · ') || 'Wybierz umiejętności w kreatorze.'}
        </p>
        {Object.entries(plan.choices)
          .filter(([key, v]) => /language|tool/i.test(key) && v.length)
          .map(([key, v]) => (
            <p key={key}>{v.join(' · ')}</p>
          ))}
      </section>
      <section className="preview-validation">
        <h4>
          <CheckCircle2 size={15} />
          {errors.length ? `Pozostało wyborów: ${errors.length}` : 'Wybory kompletne'}
        </h4>
        {errors.slice(0, 5).map((text, i) => (
          <p key={i}>{text}</p>
        ))}
        {errors.length > 5 && <p>Więcej wskazówek w podsumowaniu.</p>}
        <small>
          To podgląd wyborów. HP, wyposażenie i zasoby zostaną wyliczone przy zapisaniu karty.
        </small>
      </section>
    </aside>
  );
}
