// Feature labels indexed by class level. Descriptions and situational rulings stay with the GM.
const tracks: Record<string, { level: number; name: string }[]> = {};
function group(levels: number[], rows: Record<string, string>) {
  for (const [id, names] of Object.entries(rows))
    tracks[id] = names
      .split('|')
      .flatMap((tier, n) => tier.split(';').map((name) => ({ name, level: levels[n] })));
}
group([3, 6, 10, 14], {
  berserker: 'Frenzy|Mindless Rage|Intimidating Presence|Retaliation',
  'totem-warrior':
    'Spirit Seeker;Totem Spirit|Aspect of the Beast|Spirit Walker|Totemic Attunement',
});
group([3, 6, 14], {
  lore: 'Bonus Proficiencies;Cutting Words|Additional Magical Secrets|Peerless Skill',
  valor: 'Bonus Proficiencies;Combat Inspiration|Extra Attack|Battle Magic',
});
group([1, 2, 6, 8, 17], {
  knowledge:
    'Blessings of Knowledge|Knowledge of the Ages|Read Thoughts|Potent Spellcasting|Visions of the Past',
  life: 'Bonus Proficiency;Disciple of Life|Preserve Life|Blessed Healer|Divine Strike|Supreme Healing',
  light:
    'Bonus Cantrip;Warding Flare|Radiance of the Dawn|Improved Flare|Potent Spellcasting|Corona of Light',
  nature:
    'Acolyte of Nature;Bonus Proficiency|Charm Animals and Plants|Dampen Elements|Divine Strike|Master of Nature',
  tempest:
    'Bonus Proficiencies;Wrath of the Storm|Destructive Wrath|Thunderbolt Strike|Divine Strike|Stormborn',
  trickery:
    'Blessing of the Trickster|Invoke Duplicity|Cloak of Shadows|Divine Strike|Improved Duplicity',
  war: 'Bonus Proficiencies;War Priest|Guided Strike|War God’s Blessing|Divine Strike|Avatar of Battle',
});
group([2, 6, 10, 14], {
  land: 'Bonus Cantrip;Natural Recovery|Land’s Stride|Nature’s Ward|Nature’s Sanctuary',
  moon: 'Combat Wild Shape;Circle Forms|Primal Strike|Elemental Wild Shape|Thousand Forms',
  abjuration: 'Abjuration Savant;Arcane Ward|Projected Ward|Improved Abjuration|Spell Resistance',
  conjuration:
    'Conjuration Savant;Minor Conjuration|Benign Transposition|Focused Conjuration|Durable Summons',
  divination: 'Divination Savant;Portent|Expert Divination|The Third Eye|Greater Portent',
  enchantment:
    'Enchantment Savant;Hypnotic Gaze|Instinctive Charm|Split Enchantment|Alter Memories',
  evocation: 'Evocation Savant;Sculpt Spells|Potent Cantrip|Empowered Evocation|Overchannel',
  illusion:
    'Illusion Savant;Improved Minor Illusion|Malleable Illusions|Illusory Self|Illusory Reality',
  necromancy: 'Necromancy Savant;Grim Harvest|Undead Thralls|Inured to Undeath|Command Undead',
  transmutation:
    'Transmutation Savant;Minor Alchemy|Transmuter’s Stone|Shapechanger|Master Transmuter',
});
tracks.land.push({ level: 3, name: 'Circle Spells' });
group([3, 7, 10, 15, 18], {
  champion:
    'Improved Critical|Remarkable Athlete|Additional Fighting Style|Superior Critical|Survivor',
  'battle-master':
    'Combat Superiority;Student of War|Know Your Enemy|Improved Combat Superiority|Relentless|Improved Combat Superiority',
  'eldritch-knight':
    'Spellcasting;Weapon Bond|War Magic|Eldritch Strike|Arcane Charge|Improved War Magic',
});
group([3, 6, 11, 17], {
  'open-hand': 'Open Hand Technique|Wholeness of Body|Tranquility|Quivering Palm',
  shadow: 'Shadow Arts|Shadow Step|Cloak of Shadows|Opportunist',
  'four-elements':
    'Disciple of the Elements|Elemental Discipline|Elemental Discipline|Elemental Discipline',
});
group([3, 7, 15, 20], {
  devotion: 'Sacred Weapon;Turn the Unholy|Aura of Devotion|Purity of Spirit|Holy Nimbus',
  ancients: 'Nature’s Wrath;Turn the Faithless|Aura of Warding|Undying Sentinel|Elder Champion',
  vengeance: 'Abjure Enemy;Vow of Enmity|Relentless Avenger|Soul of Vengeance|Avenging Angel',
});
group([3, 7, 11, 15], {
  hunter: 'Hunter’s Prey|Defensive Tactics|Multiattack|Superior Hunter’s Defense',
  'beast-master': 'Ranger’s Companion|Exceptional Training|Bestial Fury|Share Spells',
});
group([3, 9, 13, 17], {
  thief: 'Fast Hands;Second-Story Work|Supreme Sneak|Use Magic Device|Thief’s Reflexes',
  assassin: 'Bonus Proficiencies;Assassinate|Infiltration Expertise|Impostor|Death Strike',
  'arcane-trickster':
    'Spellcasting;Mage Hand Legerdemain|Magical Ambush|Versatile Trickster|Spell Thief',
});
group([1, 6, 14, 18], {
  'draconic-bloodline':
    'Dragon Ancestor;Draconic Resilience|Elemental Affinity|Dragon Wings|Draconic Presence',
  'wild-magic': 'Wild Magic Surge;Tides of Chaos|Bend Luck|Controlled Chaos|Spell Bombardment',
});
group([1, 6, 10, 14], {
  archfey: 'Fey Presence|Misty Escape|Beguiling Defenses|Dark Delirium',
  fiend: 'Dark One’s Blessing|Dark One’s Own Luck|Fiendish Resilience|Hurl Through Hell',
  'great-old-one': 'Awakened Mind|Entropic Ward|Thought Shield|Create Thrall',
});
export const subclassFeatures = (id: string) => (Object.hasOwn(tracks, id) ? tracks[id] : []);
