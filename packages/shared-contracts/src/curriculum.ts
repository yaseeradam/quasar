import type { AchievementDefinition, CosmeticItem, TrackId, TypingGameMode, VehicleId } from './types.js';

export interface TypingPrompt {
  id: string;
  title: string;
  mode: TypingGameMode;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  targetWpm: number;
  text: string;
  focusTip: string;
}

export const TYPING_PROMPTS: TypingPrompt[] = [
  {
    id: 'home-row-1',
    title: 'Home Row Warmup',
    mode: 'guided_practice',
    difficulty: 'beginner',
    targetWpm: 15,
    text: 'asdf jkl; sad lad ask dad fall all flask glass salad',
    focusTip: 'Keep your index fingers resting on the bumps of F and J.',
  },
  {
    id: 'word-race-1',
    title: 'Starlight Word Sprint',
    mode: 'word_race',
    difficulty: 'beginner',
    targetWpm: 20,
    text: 'star moon jump fast blue ship beam glow path race wind glow core',
    focusTip: 'Tap Space cleanly with your thumb between every word.',
  },
  {
    id: 'sentence-galaxy-1',
    title: 'Galaxy Circuit Run',
    mode: 'sentence_race',
    difficulty: 'intermediate',
    targetWpm: 28,
    text: 'The bright star shines across the galaxy circuit as explorers race toward the crystal waterfall.',
    focusTip: 'Keep a steady rhythm — smooth accuracy beats frantic rushing.',
  },
  {
    id: 'sentence-nigeria-1',
    title: 'Discovery Horizon',
    mode: 'sentence_race',
    difficulty: 'intermediate',
    targetWpm: 30,
    text: 'From Abuja to Lagos and Kano, young inventors build smart tools for science, math, and clean energy.',
    focusTip: 'Use the opposite Shift key for capital letters.',
  },
  {
    id: 'accuracy-lab-1',
    title: 'Precision Circuit',
    mode: 'accuracy_challenge',
    difficulty: 'intermediate',
    targetWpm: 25,
    text: 'Every accurate keystroke charges the hover engine; patience and focus unlock every achievement.',
    focusTip: 'Aim for 96% accuracy or higher to trigger the Precision Pilot badge!',
  },
  {
    id: 'paragraph-explorer-1',
    title: 'Academy Championship',
    mode: 'paragraph_race',
    difficulty: 'advanced',
    targetWpm: 38,
    text: 'High above the cosmic clouds, Quasar Academy welcomes students ready to master typing, science, and mathematics. Each portal opens a new challenge where persistence turns practice into lasting skill.',
    focusTip: 'Read two words ahead while your fingers finish the current word.',
  },
];

export interface VehicleDefinition {
  id: VehicleId;
  name: string;
  tagline: string;
  primaryColor: string;
  accentColor: string;
  requiredXp: number;
}

export const VEHICLES: VehicleDefinition[] = [
  {
    id: 'nova_bolt',
    name: 'Nova Bolt',
    tagline: 'Balanced academy hover-racer with stellar cyan thrusters.',
    primaryColor: '#E2E8F0',
    accentColor: '#36D5F2',
    requiredXp: 0,
  },
  {
    id: 'nebula_wing',
    name: 'Nebula Wing',
    tagline: 'Sleek purple aero frame built for crystal valleys.',
    primaryColor: '#8057E5',
    accentColor: '#36D5F2',
    requiredXp: 0,
  },
  {
    id: 'solar_drift',
    name: 'Solar Drift',
    tagline: 'Radiant gold-orange twin-fin interceptor.',
    primaryColor: '#FFB547',
    accentColor: '#36D5F2',
    requiredXp: 0,
  },
];

export interface TrackDefinition {
  id: TrackId;
  name: string;
  description: string;
  skyTop: string;
  skyBottom: string;
  trackGlow: string;
  crystalColor: string;
  difficultyLabel: string;
}

export const TRACKS: TrackDefinition[] = [
  {
    id: 'galaxy_circuit',
    name: 'Galaxy Circuit',
    description: 'Glowing neon speedway suspended over purple crystal cliffs and cyan waterfalls.',
    skyTop: '#0B1020',
    skyBottom: '#1F1B4D',
    trackGlow: '#36D5F2',
    crystalColor: '#8057E5',
    difficultyLabel: 'Standard Circuit',
  },
  {
    id: 'crystal_valley',
    name: 'Crystal Valley',
    description: 'High-altitude amethyst canyon lit by emerald aurora beams.',
    skyTop: '#091526',
    skyBottom: '#19324A',
    trackGlow: '#43C98B',
    crystalColor: '#36D5F2',
    difficultyLabel: 'Precision Run',
  },
  {
    id: 'neon_bridge',
    name: 'Neon Bridge',
    description: 'Golden-violet orbital skybridge connecting the floating academy spires.',
    skyTop: '#110D28',
    skyBottom: '#2B184B',
    trackGlow: '#FFB547',
    crystalColor: '#F16C85',
    difficultyLabel: 'Championship',
  },
];

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first_race',
    name: 'First Ignition',
    description: 'Complete your very first Typing Speedway race.',
    icon: 'rocket',
    xpBonus: 50,
    coinBonus: 25,
  },
  {
    id: 'precision_pilot',
    name: 'Precision Pilot',
    description: 'Finish a session with 96% accuracy or higher.',
    icon: 'target',
    xpBonus: 60,
    coinBonus: 30,
  },
  {
    id: 'speed_breaker_30',
    name: 'Warp Speed 30',
    description: 'Reach 30 WPM or higher with at least 90% accuracy.',
    icon: 'zap',
    xpBonus: 80,
    coinBonus: 40,
  },
  {
    id: 'podium_champion',
    name: 'Galaxy Champion',
    description: 'Win 1st Place on a Typing Speedway circuit.',
    icon: 'trophy',
    xpBonus: 75,
    coinBonus: 45,
  },
  {
    id: 'practice_dedicated',
    name: 'Steady Hands',
    description: 'Complete a Guided Practice session.',
    icon: 'book',
    xpBonus: 40,
    coinBonus: 20,
  },
];

export const COSMETIC_ITEMS: CosmeticItem[] = [
  {
    id: 'cyber_visor',
    category: 'headgear',
    name: 'Cyber Visor',
    description: 'Holographic Stellar Cyan scanner visor.',
    unlockRequirementLabel: 'Free Starter Gear',
    requiredXp: 0,
    costCoins: 0,
    previewColor: '#36D5F2',
  },
  {
    id: 'explorer_cap',
    category: 'headgear',
    name: 'Explorer Cap',
    description: 'Official Quasar Academy purple-and-white cap.',
    unlockRequirementLabel: 'Earned at 100 XP',
    requiredXp: 100,
    costCoins: 0,
    previewColor: '#8057E5',
  },
  {
    id: 'star_crown',
    category: 'headgear',
    name: 'Stellar Crest',
    description: 'Golden orbit crest for top academy typists.',
    unlockRequirementLabel: 'Earned at 300 XP',
    requiredXp: 300,
    costCoins: 0,
    previewColor: '#FFB547',
  },
  {
    id: 'scout_pack',
    category: 'backpack',
    name: 'Scout Pack',
    description: 'Standard academy explorer energy pack.',
    unlockRequirementLabel: 'Free Starter Gear',
    requiredXp: 0,
    costCoins: 0,
    previewColor: '#36D5F2',
  },
  {
    id: 'star_jetpack',
    category: 'backpack',
    name: 'Star Jetpack',
    description: 'Twin-thruster hover pack earned through missions.',
    unlockRequirementLabel: 'Earned at 150 XP',
    requiredXp: 150,
    costCoins: 0,
    previewColor: '#FFB547',
  },
  {
    id: 'holo_wings',
    category: 'backpack',
    name: 'Holo Wings',
    description: 'Glowing Stellar Cyan holographic wing projectors.',
    unlockRequirementLabel: 'Earned at 400 XP',
    requiredXp: 400,
    costCoins: 0,
    previewColor: '#36D5F2',
  },
];
