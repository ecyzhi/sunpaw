// Static game content for the game: suits, hands, card mods, relics,
// enemies and shrine events. Rules that use these live in engine.ts.

/** The four suits of the deck, and Wraith: the curse's cards (see WRAITH), never offered as rewards. */
export type Suit = 'blade' | 'shield' | 'herb' | 'rune' | 'wraith';
export type Mod = 'ember' | 'glass' | 'echo' | 'gilded' | 'iron' | 'thorn' | 'moon' | 'wild' | 'heart';

export const SUITS: { id: Suit; name: string; text: string }[] = [
  { id: 'blade', name: 'Blade', text: 'Deals damage and adds +1 multiplier.' },
  { id: 'shield', name: 'Shield', text: 'Half of its share of the score becomes block.' },
  { id: 'herb', name: 'Herb', text: 'Deals damage and heals 2 HP.' },
  { id: 'rune', name: 'Rune', text: 'A spell: its share of the damage ignores enemy block.' },
];

/** The Lonely Wraith's curse: a set of 1 to 10 that clogs the deck until the next elite or boss. */
export const WRAITH: { id: Suit; name: string; text: string } = {
  id: 'wraith',
  name: 'Wraith',
  text: 'Counts towards poker hands, but its rank adds nothing and its share of the score is lost. Gone when the next elite or boss fight starts.',
};

export type HandName =
  | 'Straight flush'
  | 'Four of a kind'
  | 'Full house'
  | 'Flush'
  | 'Straight'
  | 'Three of a kind'
  | 'Two pair'
  | 'Pair'
  | 'High card';

/** Best first. [name, base, multiplier] */
export const HANDS: [HandName, number, number][] = [
  ['Straight flush', 24, 6],
  ['Four of a kind', 18, 5],
  ['Full house', 14, 4],
  ['Flush', 12, 3],
  ['Straight', 12, 3],
  ['Three of a kind', 9, 3],
  ['Two pair', 7, 2],
  ['Pair', 4, 2],
  ['High card', 2, 1],
];

export const MODS: Record<Mod, { name: string; text: string }> = {
  ember: { name: 'Ember', text: '+6 to the score base when it scores.' },
  glass: { name: 'Bubble', text: 'Doubles the multiplier when it scores. 1 in 4 chance to pop.' },
  echo: { name: 'Echo', text: 'Counts twice in the score: its rank and suit bonus are added twice.' },
  gilded: { name: 'Gilded', text: '+3 gold when it scores.' },
  iron: { name: 'Iron', text: '+5 block at the end of your turn if it is still in your hand.' },
  thorn: { name: 'Thorn', text: 'Gives the enemy 3 bleed when it scores.' },
  moon: { name: 'Moon', text: 'Draw 1 more card when it scores. You can hold at most 10 cards; extra draws are lost.' },
  wild: { name: 'Wild', text: 'Counts as every suit for a flush.' },
  heart: { name: 'Heart', text: '+2 max HP when it scores. Works twice, then wears off.' },
};

export type Rarity = 'common' | 'uncommon' | 'rare';
export interface RelicDef {
  id: string;
  name: string;
  text: string;
  rarity: Rarity;
  icon: string;
  /** The goal (meta.ts) that adds this relic to the pool. Relics without one are always in it. */
  unlock?: string;
  /** Only given by a nap spot king; never in rewards, shops or honey pots. */
  gift?: boolean;
}

export const RELICS: RelicDef[] = [
  { id: 'whetstone', name: 'Scratching Post', text: '+2 multiplier on Pair, Two pair and Full house.', rarity: 'common', icon: 'stone' },
  { id: 'ember-charm', name: 'Sunny Sill', text: 'Blade cards add +3 to the base when they score.', rarity: 'common', icon: 'sun' },
  { id: 'hearth-stone', name: 'Warm Blanket', text: 'Heal 3 HP at the end of each turn.', rarity: 'common', icon: 'hearth' },
  { id: 'tower-plate', name: 'Pillow Fort', text: 'Start each fight with 12 block.', rarity: 'common', icon: 'shield' },
  { id: 'herb-pouch', name: 'Herb Pouch', text: 'Herb cards heal 2 more.', rarity: 'common', icon: 'leaf' },
  { id: 'lucky-coin', name: 'Lucky Bell', text: 'Gain 8 more gold after each fight.', rarity: 'common', icon: 'coin' },
  { id: 'straight-arrow', name: 'Shooting Star', text: '+12 to the base on a Straight.', rarity: 'common', icon: 'arrow' },
  { id: 'twin-fangs', name: 'Twin Mice', text: '+4 multiplier on Two pair.', rarity: 'common', icon: 'fang' },
  { id: 'triple-crown', name: 'Yarn Crown', text: '+3 multiplier on Three of a kind and Four of a kind.', rarity: 'uncommon', icon: 'crown' },
  { id: 'rune-lens', name: 'Sharp Claws', text: 'Blade cards add +2 multiplier instead of +1.', rarity: 'uncommon', icon: 'blade' },
  { id: 'old-map', name: 'Mouse Map', text: '+1 discard each turn.', rarity: 'uncommon', icon: 'map' },
  { id: 'colour-banner', name: 'Rainbow Ribbon', text: 'Flushes score ×1.5.', rarity: 'uncommon', icon: 'flag' },
  { id: 'glow-moss', name: 'Firefly Jar', text: 'High card scores ×3.', rarity: 'uncommon', icon: 'moss' },
  { id: 'bone-dice', name: 'Morning Stretch', text: 'The first hand you play each turn gets +3 multiplier.', rarity: 'uncommon', icon: 'dice' },
  { id: 'thorn-bracer', name: 'Spiky Collar', text: 'When an enemy hit gets through your block, it takes 4 damage.', rarity: 'uncommon', icon: 'thorn' },
  { id: 'iron-will', name: 'Hibernate', text: 'Keep half your block at the start of each turn.', rarity: 'uncommon', icon: 'anvil' },
  { id: 'merchant-seal', name: 'Peddler’s Coupon', text: 'Peddler prices are 25% lower.', rarity: 'uncommon', icon: 'seal' },
  { id: 'hunter-mark', name: 'Pounce', text: 'The first hand of each fight scores ×2.', rarity: 'rare', icon: 'target' },
  { id: 'lantern-oil', name: 'Big Paws', text: 'Hold 9 cards instead of 8.', rarity: 'rare', icon: 'drop' },
  { id: 'war-drum', name: 'Zoomies', text: '+1 hand to play each turn.', rarity: 'rare', icon: 'drum' },
  // Unlocked by goals (see meta.ts).
  { id: 'honey-jar', name: 'Honey Jar', text: 'Heal 5 HP after each fight.', rarity: 'common', icon: 'jar', unlock: 'elite' },
  { id: 'night-light', name: 'Night Light', text: 'Rune cards add +4 to the base when they score.', rarity: 'common', icon: 'bulb', unlock: 'king' },
  { id: 'piggy-bank', name: 'Piggy Bank', text: '+1 multiplier for every 50 gold you hold (up to +5).', rarity: 'uncommon', icon: 'piggy', unlock: 'gold' },
  { id: 'quick-paws', name: 'Quick Paws', text: '+1 hand to play on the first turn of each fight.', rarity: 'uncommon', icon: 'bolt', unlock: 'quick' },
  { id: 'clover', name: 'Four-leaf Clover', text: 'Four of a kind scores ×2.', rarity: 'rare', icon: 'clover', unlock: 'four' },
  // Second batch.
  { id: 'tin-lid', name: 'Tin Can Lid', text: 'Shield cards add +3 to the base when they score.', rarity: 'common', icon: 'lid' },
  { id: 'rubber-duck', name: 'Rubber Duck', text: '+8 to the base on Pair and Three of a kind.', rarity: 'common', icon: 'duck' },
  { id: 'acorn-cap', name: 'Acorn Helmet', text: 'Gain 5 block at the start of each turn.', rarity: 'common', icon: 'acorn' },
  { id: 'cozy-scarf', name: 'Cozy Scarf', text: '+10 max HP when you take it.', rarity: 'common', icon: 'scarf' },
  { id: 'slingshot', name: 'Pebble Slingshot', text: 'Hit the enemy for 12 at the start of each of your turns.', rarity: 'common', icon: 'sling' },
  { id: 'bubble-wand', name: 'Bubble Wand', text: 'Bubble cards never pop.', rarity: 'uncommon', icon: 'wand' },
  { id: 'earmuffs', name: 'Earmuffs', text: 'Weak, frail and dim from enemies last 1 turn less.', rarity: 'uncommon', icon: 'muffs' },
  { id: 'paper-boat', name: 'Paper Boat', text: 'Rune cards add +1 multiplier when they score.', rarity: 'uncommon', icon: 'boat' },
  { id: 'bee-friend', name: 'Bee Friend', text: 'Enemies start each fight with 5 bleed. Thorn cards give 5 bleed instead of 3.', rarity: 'uncommon', icon: 'bee' },
  { id: 'last-cookie', name: 'Last Cookie', text: 'The last hand you play each turn scores ×1.5.', rarity: 'rare', icon: 'cookie' },
  { id: 'captain-hat', name: 'Captain’s Hat', text: 'Every hand after the first each turn gets +3 multiplier.', rarity: 'uncommon', icon: 'hat', unlock: 'captain' },
  { id: 'honeycomb', name: 'Honeycomb', text: '+2 multiplier when all five cards you play score.', rarity: 'uncommon', icon: 'comb', unlock: 'hornet' },
  { id: 'patchwork', name: 'Patchwork Quilt', text: '+1 multiplier for each different suit among the scoring cards.', rarity: 'uncommon', icon: 'quilt', unlock: 'naturalist' },
  { id: 'bear-hug', name: 'Bear Hug', text: 'When you end your turn, deal damage equal to half your block.', rarity: 'rare', icon: 'hug', unlock: 'naturalist' },
  // Gifts from the nap spot kings (KINGS below).
  { id: 'quill-crown', name: 'Quill Crown', text: 'Each Thorn card that scores also gives bleed equal to 5% of the hand’s Blade damage.', rarity: 'rare', icon: 'thorn', gift: true },
  { id: 'scale-mail', name: 'Scale Mail', text: 'Each Iron card in your hand when you end your turn also makes enemy hits 5% weaker (up to 25%). Pierce ignores it.', rarity: 'rare', icon: 'shield', gift: true },
];

/** How many cards a nap spot king enhances. */
export const KING_CARDS = 5;

export type KingId = 'porcupine-king' | 'pangolin-king';
/** Helpful kings who may be napping at a nap spot, each at most once per run. The id is also their sprite. */
export const KINGS: { id: KingId; name: string; text: string; mod: Mod; relic: string; thanks: string }[] = [
  { id: 'porcupine-king', name: 'Porcupine King', text: 'A porcupine in a tiny crown is dozing in the corner. He offers to share his quills.', mod: 'thorn', relic: 'quill-crown', thanks: 'He plucks a few quills and pins them on. Mind your paws:' },
  { id: 'pangolin-king', name: 'Pangolin King', text: 'A pangolin in a tiny crown is curled up in the corner. He offers to share his scales.', mod: 'iron', relic: 'scale-mail', thanks: 'He polishes some scales and stitches them on. Clink:' },
];
export const kingById = (id: string) => KINGS.find((k) => k.id === id)!;

export const relicById = (id: string) => RELICS.find((r) => r.id === id)!;

/** One enemy move. Every field is optional; a move can do several things. */
export interface Intent {
  atk?: number;
  hits?: number;
  blk?: number;
  str?: number;
  weak?: number;
  dim?: number;
  heal?: number;
  /** Extra damage that ignores your block. */
  pierce?: number;
  /** Removes the block you have left after its first hit (all of it if the move has no attack). */
  shred?: number;
  /** Your Shields give 25% less block for this many turns. */
  frail?: number;
  /** Takes this much of your gold. You get it all back when the enemy is beaten. */
  steal?: number;
  /** Grows spikes: you take this much more damage every time you play a hand, for the rest of the fight. */
  spikes?: number;
  /** Heals the enemy for the damage that gets through your block. */
  leech?: boolean;
}

export type ChapterId = 'city' | 'sewer' | 'sea' | 'island' | 'mangrove';
export type EnemyTier = 'easy' | 'normal' | 'elite' | 'boss';
export interface EnemyDef {
  id: string;
  name: string;
  hp: number;
  tier: EnemyTier;
  text: string;
  moves: Intent[];
  /** The chapter it lives in (CHAPTERS). None: the sewer. */
  chapter?: ChapterId;
  /** Earliest floor it can appear on (fights and elites). */
  from?: number;
  /** Only met in a curious spot: as tough as its tier, but never rolled for a fight or elite room. */
  event?: boolean;
}

export const ENEMIES: EnemyDef[] = [
  { id: 'bog-wight', name: 'Grumpy Toad', hp: 350, tier: 'easy', text: 'Puffs up big and hard to hurt.', moves: [{ atk: 26 }, { blk: 45, atk: 16 }, { atk: 39 }] },
  { id: 'lantern-moth', name: 'Dusty Moth', hp: 260, tier: 'easy', text: 'Flutters dust in your eyes. Dims your next hand.', moves: [{ dim: 1, atk: 13 }, { atk: 23 }, { atk: 23 }] },
  { id: 'cave-bats', name: 'Bat Trio', hp: 220, tier: 'easy', text: 'Three tiny bats, many tiny nibbles.', moves: [{ atk: 8, hits: 3 }, { weak: 2 }, { atk: 8, hits: 4 }] },
  { id: 'ash-hound', name: 'Yappy Pup', hp: 300, tier: 'easy', text: 'Gets more excited the longer it barks.', moves: [{ atk: 10, hits: 2 }, { str: 2, atk: 13 }, { shred: 1, atk: 9, hits: 2 }] },
  { id: 'mire-troll', name: 'Snapping Turtle', hp: 540, tier: 'normal', text: 'Slow, heavy, and hides in its shell.', moves: [{ atk: 36 }, { blk: 60, heal: 30 }, { atk: 30, pierce: 10 }] },
  { id: 'rust-sentinel', name: 'Hedgehog Guard', hp: 460, tier: 'normal', text: 'Curls into a spiky ball and will not let you pass.', moves: [{ blk: 66 }, { atk: 31, str: 1 }, { atk: 12, hits: 2, pierce: 8 }] },
  { id: 'spore-witch', name: 'Sneezy Skunk', hp: 380, tier: 'normal', text: 'One whiff and your paws feel weak.', moves: [{ weak: 2, atk: 16 }, { frail: 2, atk: 24 }, { heal: 42, blk: 30 }] },
  { id: 'barrow-ogre', name: 'Big Badger', hp: 830, tier: 'elite', text: 'Elite. Hits hard and gets grumpier.', moves: [{ atk: 36 }, { blk: 72, str: 2 }, { shred: 1, atk: 15, hits: 2 }] },
  { id: 'mirror-wraith', name: 'Magpie Thief', hp: 700, tier: 'elite', text: 'Elite. Dazzles you, then pecks many times.', moves: [{ weak: 2, atk: 23 }, { atk: 10, hits: 3, pierce: 10 }, { blk: 60, dim: 1 }] },
  // Second batch (art from ComfyUI, made into stickers by scripts/felt-sticker.py).
  { id: 'puddle-frog', name: 'Puddle Frog', hp: 280, tier: 'easy', text: 'Splashes about, then belly-flops.', moves: [{ atk: 11, hits: 2 }, { blk: 30, weak: 1 }, { atk: 27 }] },
  { id: 'sunset-moth', name: 'Sunset Moth', hp: 240, tier: 'easy', text: 'Glows orange and nibbles while you squint.', moves: [{ dim: 1, atk: 10 }, { atk: 9, hits: 2 }, { heal: 30, blk: 20 }] },
  { id: 'sneaky-pup', name: 'Sneaky Pup', hp: 270, tier: 'easy', text: 'Nabs your gold and runs. Beat it to get the gold back.', moves: [{ steal: 12, atk: 12 }, { atk: 8, hits: 3 }, { steal: 12, blk: 24 }] },
  { id: 'prickly-hog', name: 'Prickly Hedgehog', hp: 480, tier: 'normal', text: 'Its spikes keep growing. Every hand you play pricks your paws.', moves: [{ spikes: 3, blk: 40 }, { atk: 28 }, { atk: 13, hits: 2 }] },
  { id: 'mossy-skunk', name: 'Mossy Skunk', hp: 400, tier: 'normal', text: 'Smells like a damp sock. Makes you weak and frail.', moves: [{ frail: 2, weak: 1, atk: 14 }, { atk: 10, hits: 3 }, { blk: 40, heal: 30 }] },
  { id: 'night-bats', name: 'Vampire Bats', hp: 340, tier: 'normal', text: 'Every nibble that gets through heals them. Block keeps them hungry.', moves: [{ atk: 7, hits: 4, leech: true }, { weak: 2, blk: 24 }, { atk: 8, hits: 4, leech: true }] },
  { id: 'old-tortoise', name: 'Grandpa Tortoise', hp: 620, tier: 'normal', from: 7, text: 'Older, slower, crankier. Only lives deep in the pipes.', moves: [{ blk: 50, str: 1 }, { atk: 18, hits: 2 }, { shred: 1, atk: 16, hits: 2 }] },
  { id: 'crow-bandit', name: 'Crow Bandit', hp: 800, tier: 'elite', text: 'Elite. Steals gold, grows sharp feathers and pecks through your block.', moves: [{ steal: 20, atk: 18 }, { atk: 9, hits: 4 }, { blk: 50, spikes: 4 }, { steal: 20, pierce: 14 }] },
  { id: 'honey-badger', name: 'Honey Badger', hp: 800, tier: 'elite', from: 7, text: 'Elite. Fearless, and every bite that lands patches it up.', moves: [{ atk: 24, leech: true }, { str: 2, blk: 50 }, { atk: 12, hits: 3 }, { shred: 1, atk: 18, hits: 2 }] },
  { id: 'toad-queen', name: 'Toad Queen', hp: 700, tier: 'elite', text: 'Elite. Sits on her lily throne and grows warts that sting.', moves: [{ blk: 60, heal: 30 }, { atk: 15, hits: 2, weak: 1 }, { atk: 38, spikes: 2 }] },
  { id: 'sewer-wraith', name: 'Lonely Wraith', hp: 720, tier: 'elite', event: true, text: 'As tough as an elite. It only wants to be scary, and it is very good at it.', moves: [{ dim: 1, atk: 22 }, { atk: 11, hits: 3 }, { blk: 55, frail: 2 }, { weak: 1, atk: 16, pierce: 10 }] },
  { id: 'hollow-king', name: 'The Rat King', hp: 1560, tier: 'boss', text: 'Boss. He stole the town’s honey and hid it at the bottom of the sewers.', moves: [{ atk: 36, blk: 42 }, { atk: 16, hits: 3, frail: 1 }, { str: 1, blk: 90 }, { shred: 1, atk: 22, pierce: 10 }, { weak: 2, dim: 1, atk: 14, pierce: 10 }] },
  // The Stolen Honey: forest and city.
  { id: 'rat-scout', name: 'Rat Scout', hp: 250, tier: 'easy', chapter: 'city', text: 'Spots you a mile off and points out your weak side.', moves: [{ weak: 1, atk: 14 }, { atk: 24 }, { atk: 11, hits: 2 }] },
  { id: 'acorn-squirrel', name: 'Acorn Squirrel', hp: 240, tier: 'easy', chapter: 'city', text: 'Throws acorns first and asks questions later.', moves: [{ atk: 8, hits: 3 }, { str: 1, blk: 20 }, { atk: 9, hits: 3 }] },
  { id: 'alley-pigeon', name: 'Alley Pigeon', hp: 320, tier: 'easy', chapter: 'city', text: 'Puffs up, struts about and pecks at your pockets.', moves: [{ blk: 36, atk: 14 }, { steal: 10, atk: 15 }, { atk: 34 }] },
  { id: 'stray-kitten', name: 'Stray Kitten', hp: 270, tier: 'easy', chapter: 'city', text: 'Adorable, until the claws come out.', moves: [{ atk: 10, hits: 2 }, { shred: 1, atk: 11, hits: 2 }, { atk: 25 }] },
  { id: 'rat-drummer', name: 'Rat Drummer', hp: 420, tier: 'normal', chapter: 'city', text: 'Every drum roll makes it march a little harder.', moves: [{ str: 2, blk: 40 }, { atk: 13, hits: 2 }, { atk: 28 }] },
  { id: 'sly-fox', name: 'Sly Fox', hp: 400, tier: 'normal', chapter: 'city', text: 'Smiles, bows and leaves with your coins. Beat it to get them back.', moves: [{ steal: 15, atk: 20 }, { frail: 2, atk: 22 }, { atk: 12, hits: 2, pierce: 5 }] },
  { id: 'night-owl', name: 'Night Owl', hp: 440, tier: 'normal', chapter: 'city', text: 'Its big eyes make everything else look dark.', moves: [{ dim: 1, atk: 20 }, { atk: 30 }, { blk: 50, weak: 1 }] },
  { id: 'alley-cat', name: 'Alley Cat', hp: 700, tier: 'elite', chapter: 'city', text: 'Elite. Runs this street, and wants you to know it.', moves: [{ atk: 13, hits: 2, weak: 1 }, { str: 1, blk: 50 }, { shred: 1, atk: 10, hits: 3 }] },
  { id: 'wild-boar', name: 'Wild Boar', hp: 800, tier: 'elite', chapter: 'city', text: 'Elite. Lowers its head, then comes at you all at once.', moves: [{ blk: 70, str: 1 }, { atk: 36 }, { atk: 15, hits: 2, pierce: 6 }] },
  { id: 'rat-captain', name: 'Rat Captain', hp: 1540, tier: 'boss', chapter: 'city', text: 'Boss. He leads the rat army, and the honey raid was his idea.', moves: [{ atk: 18, hits: 2, blk: 30 }, { str: 1, blk: 80 }, { atk: 13, hits: 3 }, { steal: 20, atk: 26, weak: 1 }, { shred: 1, atk: 24, pierce: 10 }] },
  // The Plank at Sea: river and ocean.
  { id: 'nipper-crab', name: 'Nipper Crab', hp: 290, tier: 'easy', chapter: 'sea', text: 'Snip, snap, hide behind the claws.', moves: [{ atk: 11, hits: 2 }, { blk: 40, atk: 12 }, { atk: 12, hits: 2 }] },
  { id: 'jelly-twins', name: 'Jelly Twins', hp: 230, tier: 'easy', chapter: 'sea', text: 'They only want a hug. It tingles.', moves: [{ weak: 1, atk: 8, hits: 2 }, { spikes: 1, atk: 14 }, { atk: 11, hits: 2 }] },
  { id: 'cheeky-gull', name: 'Cheeky Gull', hp: 250, tier: 'easy', chapter: 'sea', text: 'Anything shiny is lunch. Beat it to get your gold back.', moves: [{ steal: 12, atk: 13 }, { atk: 24 }, { atk: 8, hits: 3 }] },
  { id: 'puffer-fish', name: 'Puffer Fish', hp: 310, tier: 'easy', chapter: 'sea', text: 'The crosser it gets, the pricklier it is.', moves: [{ blk: 32, spikes: 1 }, { atk: 27 }, { atk: 12, hits: 2 }] },
  { id: 'sword-fish', name: 'Swordfish', hp: 400, tier: 'normal', chapter: 'sea', text: 'Its nose goes straight past your block.', moves: [{ atk: 22, pierce: 10 }, { atk: 14, hits: 2 }, { str: 1, pierce: 16 }] },
  { id: 'hermit-crab', name: 'Hermit Crab', hp: 500, tier: 'normal', chapter: 'sea', text: 'Very shy, very stubborn, and its house comes too.', moves: [{ blk: 70 }, { atk: 30, blk: 20 }, { atk: 34, heal: 20 }] },
  { id: 'moray-eel', name: 'Moray Eel', hp: 420, tier: 'normal', chapter: 'sea', text: 'Bites, holds on and feels much better for it.', moves: [{ atk: 24, leech: true }, { frail: 2, blk: 30 }, { atk: 13, hits: 2, leech: true }] },
  { id: 'pirate-pelican', name: 'Pirate Pelican', hp: 780, tier: 'elite', chapter: 'sea', text: 'Elite. Your gold goes in the bag. Win to get it back.', moves: [{ steal: 25, atk: 20 }, { atk: 12, hits: 3 }, { blk: 60, str: 1 }, { shred: 1, atk: 34 }] },
  { id: 'hammer-shark', name: 'Hammerhead', hp: 800, tier: 'elite', chapter: 'sea', text: 'Elite. Smells honey from miles away and swings its whole head at you.', moves: [{ atk: 38 }, { shred: 1, atk: 16, hits: 2 }, { blk: 50, str: 2 }] },
  { id: 'old-kraken', name: 'Old Kraken', hp: 1620, tier: 'boss', chapter: 'sea', text: 'Boss. Eight arms, one crown and no patience for visitors.', moves: [{ atk: 10, hits: 4 }, { dim: 1, blk: 80 }, { atk: 40, frail: 1 }, { str: 1, atk: 9, hits: 4 }, { weak: 2, atk: 16, pierce: 12 }] },
  // The Lantern Island: jungle and ruins.
  { id: 'hornet-guards', name: 'Hornet Guards', hp: 240, tier: 'easy', chapter: 'island', text: 'Three little spears, all pointing at you.', moves: [{ atk: 8, hits: 3 }, { pierce: 6, atk: 12 }, { atk: 9, hits: 3 }] },
  { id: 'chameleon', name: 'Chameleon', hp: 280, tier: 'easy', chapter: 'island', text: 'Now you see it, now you only feel the tongue.', moves: [{ dim: 1, blk: 26 }, { atk: 28 }, { atk: 26, weak: 1 }] },
  { id: 'glow-beetle', name: 'Glow Beetle', hp: 300, tier: 'easy', chapter: 'island', text: 'Its tummy lights up before it bumps you.', moves: [{ dim: 1, atk: 14 }, { str: 1, heal: 20 }, { atk: 14, hits: 2 }] },
  { id: 'loud-parrot', name: 'Loud Parrot', hp: 250, tier: 'easy', chapter: 'island', text: 'So loud that your paws go wobbly.', moves: [{ frail: 1, weak: 1, atk: 10 }, { atk: 24 }, { atk: 11, hits: 2 }] },
  { id: 'snap-flower', name: 'Snap Flower', hp: 390, tier: 'normal', chapter: 'island', text: 'A flower with teeth. It grows back what it loses.', moves: [{ atk: 28, leech: true }, { heal: 40, blk: 26 }, { shred: 1, atk: 15, hits: 2 }] },
  { id: 'stone-idol', name: 'Stone Idol', hp: 530, tier: 'normal', chapter: 'island', text: 'It has been grumpy for a thousand years.', moves: [{ blk: 70, str: 1 }, { atk: 30 }, { atk: 26, frail: 1 }] },
  { id: 'jungle-boa', name: 'Jungle Boa', hp: 430, tier: 'normal', chapter: 'island', text: 'Each squeeze is a little tighter than the last.', moves: [{ atk: 12, hits: 2, str: 1 }, { weak: 2, blk: 36 }, { atk: 30 }] },
  { id: 'moss-golem', name: 'Moss Golem', hp: 920, tier: 'elite', chapter: 'island', text: 'Elite. Slow, heavy and covered in flowers. The moss patches it up.', moves: [{ atk: 38 }, { blk: 60, heal: 40 }, { atk: 30, frail: 2 }, { str: 2, blk: 40 }] },
  { id: 'masked-panther', name: 'Masked Panther', hp: 720, tier: 'elite', chapter: 'island', text: 'Elite. You never hear it. You only see the mask.', moves: [{ dim: 1, atk: 24 }, { atk: 11, hits: 3, pierce: 10 }, { blk: 50, weak: 2 }] },
  { id: 'hornet-queen', name: 'Hornet Queen', hp: 1620, tier: 'boss', chapter: 'island', text: 'Boss. She keeps the only map that shows the way home.', moves: [{ atk: 12, hits: 3, pierce: 6 }, { spikes: 1, blk: 70 }, { atk: 38, weak: 1 }, { str: 1, heal: 60 }, { shred: 1, atk: 17, hits: 2 }] },
  // The Way Home: mangrove.
  { id: 'mudskipper', name: 'Mudskipper', hp: 260, tier: 'easy', chapter: 'mangrove', text: 'Hops, flops and flicks mud in your eyes.', moves: [{ dim: 1, atk: 12 }, { atk: 11, hits: 2 }, { atk: 26 }] },
  { id: 'fiddler-crab', name: 'Fiddler Crab', hp: 290, tier: 'easy', chapter: 'mangrove', text: 'One claw is for waving. The other one is not.', moves: [{ blk: 34 }, { atk: 36 }, { atk: 24, blk: 14 }] },
  { id: 'mosquito-trio', name: 'Mosquito Trio', hp: 220, tier: 'easy', chapter: 'mangrove', text: 'Every sip that gets past your block heals them.', moves: [{ atk: 7, hits: 3, leech: true }, { weak: 1, atk: 12 }, { atk: 8, hits: 3, leech: true }] },
  { id: 'snatchy-monkey', name: 'Snatchy Monkey', hp: 270, tier: 'easy', chapter: 'mangrove', text: 'That jar on its back looks familiar. Beat it to get your gold back.', moves: [{ steal: 14, atk: 12 }, { atk: 9, hits: 3 }, { steal: 10, atk: 20 }] },
  { id: 'river-otter', name: 'River Otter', hp: 430, tier: 'normal', chapter: 'mangrove', text: 'Keeps its best pebble for bonking bears.', moves: [{ atk: 32 }, { blk: 44, heal: 24 }, { atk: 13, hits: 2, weak: 1 }] },
  { id: 'grey-heron', name: 'Grey Heron', hp: 400, tier: 'normal', chapter: 'mangrove', text: 'Waits, and waits, and then strikes past your block.', moves: [{ blk: 40, str: 1 }, { atk: 24, pierce: 14 }, { atk: 30 }] },
  { id: 'archer-fish', name: 'Archer Fish', hp: 380, tier: 'normal', chapter: 'mangrove', text: 'Never misses, and always aims for the nose.', moves: [{ dim: 1, atk: 9, hits: 3 }, { frail: 2, atk: 18 }, { atk: 14, hits: 2, pierce: 4 }] },
  { id: 'monitor-lizard', name: 'Monitor Lizard', hp: 880, tier: 'elite', chapter: 'mangrove', text: 'Elite. Swings its tail as if it owns the river.', moves: [{ atk: 36 }, { str: 1, blk: 56 }, { atk: 17, hits: 2, frail: 1 }] },
  { id: 'monkey-chief', name: 'Monkey Chief', hp: 800, tier: 'elite', chapter: 'mangrove', text: 'Elite. His nose knows where the honey is.', moves: [{ steal: 20, atk: 22 }, { str: 1, blk: 66 }, { atk: 13, hits: 3 }, { weak: 2, atk: 28 }] },
  { id: 'mudjaw', name: 'Old Mudjaw', hp: 1780, tier: 'boss', chapter: 'mangrove', text: 'Boss. He looks like a log until he opens one yellow eye. Nobody passes.', moves: [{ blk: 70, heal: 40 }, { atk: 42 }, { shred: 1, atk: 20, hits: 2 }, { str: 1, atk: 24, frail: 1 }, { atk: 15, hits: 3, pierce: 8 }] },
];

export const enemyById = (id: string) => ENEMIES.find((e) => e.id === id)!;

/** The story, in order. Each chapter is one map with its own enemies, boss and fight scene (art/fight/<id>-wide.webp and -tall.webp). */
export interface ChapterDef {
  id: ChapterId;
  name: string;
  /** Where it is, in a few words. */
  place: string;
  boss: string;
  /** Shown when picking the chapter and above its map. */
  text: string;
  /** Title and text of the end screen when its boss is beaten. */
  wonTitle: string;
  won: string;
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'city',
    name: 'The Stolen Honey',
    place: 'Forest and city',
    boss: 'rat-captain',
    text: 'Beru wakes to an empty honey jar and a trail of sticky paw prints. The rat army took it all! The trail leads out of the forest and into the big city.',
    wonTitle: 'The Rat Captain retreats',
    won: 'The Rat Captain drops his sword and dives down a drain. Honey drips lead after him, down into the dark. Beru takes a deep breath and follows.',
  },
  {
    id: 'sewer',
    name: 'The Rat King’s Sewer',
    place: 'Sewer',
    boss: 'hollow-king',
    text: 'The honey trail drips down a drain. Somewhere at the bottom of these pipes, the Rat King sits on a pile of stolen jars.',
    wonTitle: 'The Rat King runs off',
    won: 'The Rat King drops his crown and scurries off. Beru has just picked up the last full jar when the pipes burst, and the flood sweeps them both out to sea.',
  },
  {
    id: 'sea',
    name: 'The Plank at Sea',
    place: 'River and ocean',
    boss: 'old-kraken',
    text: 'Beru wakes on a floating plank, hugging the last jar. There is no forest in sight, only waves, and everyone out here likes honey.',
    wonTitle: 'The Old Kraken sinks away',
    won: 'The Old Kraken grumbles and slips back under the waves. A little lost boat bobs up beside the plank. Beru climbs in and sails towards a glow on the horizon.',
  },
  {
    id: 'island',
    name: 'The Lantern Island',
    place: 'Jungle and ruins',
    boss: 'hornet-queen',
    text: 'The boat lands on an island of glowing flowers. The bees here know the way to Beru’s forest, but a jealous queen guards their map.',
    wonTitle: 'The Hornet Queen gives in',
    won: 'The Hornet Queen huffs and hands over the map. The bees cheer, and point Beru’s little boat towards the misty mangroves and home.',
  },
  {
    id: 'mangrove',
    name: 'The Way Home',
    place: 'Mangrove',
    boss: 'mudjaw',
    text: 'The roots twist like a maze and the tide hides every path. Home is just past the last bend, but the log across the river has opened one yellow eye.',
    wonTitle: 'Home at last',
    won: 'Old Mudjaw was only hungry, and a little lonely. Beru shares the last jar, and Mudjaw carries him all the way home. In spring a new pot of honey waits at Beru’s door, with tiny rat paw prints on the lid.',
  },
];

export const chapterById = (id: ChapterId) => CHAPTERS.find((c) => c.id === id)!;

/** Starting backpacks: the deck, relic and gold a run begins with. */
export interface BackpackDef {
  id: string;
  name: string;
  text: string;
  /** The goal (meta.ts) that unlocks it. */
  unlock?: string;
}

export const BACKPACKS: BackpackDef[] = [
  { id: 'classic', name: 'School bag', text: '40 cards (1 to 10 in each suit), a random common relic and 60 gold.' },
  { id: 'picnic', name: 'Picnic basket', text: 'The 40 cards, 3 of them with a random enhancement. A random common relic and 20 gold.', unlock: 'win' },
  { id: 'tidy', name: 'Tidy pouch', text: 'Only the 3s to 10s: 32 cards. No relic, 30 gold and 10 less max HP.', unlock: 'deep' },
  { id: 'shiny', name: 'Shiny satchel', text: 'The 40 cards, a random common relic and a random uncommon one, but no gold.', unlock: 'spice3' },
  { id: 'sailor', name: 'Sailor’s sack', text: 'The 40 cards, 5 of them Moon. A random common relic and 20 gold.', unlock: 'kraken' },
  { id: 'trunk', name: 'Mudjaw’s trunk', text: 'The 40 cards, a random rare relic and 30 gold, but 15 less max HP.', unlock: 'mudjaw' },
];

/**
 * Spice levels: a difficulty ladder unlocked one step at a time by beating a
 * chapter's boss. Each level adds its rule on top of every level below it.
 */
export const SPICE: { name: string; text: string }[] = [
  { name: 'Mild', text: 'The world as it is.' },
  { name: 'Grumpy pests', text: 'Enemies have 10% more HP.' },
  { name: 'Light purse', text: 'Fights give 25% less gold.' },
  { name: 'Bossy elites', text: 'Elites have 20% more HP and +2 strength.' },
  { name: 'Sore paws', text: 'Start with 10 less max HP.' },
  { name: 'Short naps', text: 'Napping heals 20% of max HP instead of 30%.' },
  { name: 'Greedy peddler', text: 'The peddler’s prices are 20% higher.' },
  { name: 'Sharp teeth', text: 'Every enemy has +1 strength.' },
  { name: 'Slim pickings', text: 'Card rewards offer 2 cards instead of 3.' },
  { name: 'Royal guard', text: 'Bosses have 25% more HP.' },
  { name: 'Tired paws', text: '1 fewer discard each turn.' },
];
export const MAX_SPICE = SPICE.length - 1;
