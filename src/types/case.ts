export type Gender = 'male' | 'female' | 'other';

export type AnimalSpecies =
  | 'dog'
  | 'cat'
  | 'bear'
  | 'rabbit'
  | 'fox'
  | 'squirrel'
  | 'duck'
  | 'deer'
  | 'panda'
  | 'penguin';

export interface Person {
  id: string;
  name: string;
  role: string;
  gender: Gender;
  age?: number;
  isClient: boolean;
  isDeceased: boolean;
  deathYear?: string;
  livesInHousehold: boolean;
  species: AnimalSpecies;
  furColor: string;
  shirtColor: string;
  traits: string[];
  notes: string;
  customDialogues?: string[];
  x: number;
  y: number;
}

export type PartnerStatus = 'married' | 'cohabiting' | 'separated' | 'divorced';

export interface FamilyLink {
  id: string;
  type: 'partner' | 'parent-child';
  fromId: string;
  toId: string;
  partnerStatus?: PartnerStatus;
  yearLabel?: string;
}

export type EmotionalRelationType =
  | 'very-close'
  | 'close'
  | 'normal'
  | 'conflict'
  | 'distant'
  | 'cutoff';

export interface EmotionalLink {
  id: string;
  sourceId: string;
  targetId: string;
  type: EmotionalRelationType;
  label?: string;
}

export type EcoCategory =
  | 'welfare'
  | 'medical'
  | 'school'
  | 'work'
  | 'neighbor'
  | 'religion'
  | 'economy'
  | 'legal'
  | 'custom';

export interface EcoSystemNode {
  id: string;
  name: string;
  category: EcoCategory;
  x: number;
  y: number;
  notes: string;
  contact?: string;
}

export type EcoRelationType = 'strong' | 'moderate' | 'weak' | 'stressful' | 'cutoff';
export type EnergyFlow = 'bidirectional' | 'to-family' | 'to-system' | 'none';

export interface EcoLink {
  id: string;
  systemId: string;
  targetType: 'family' | 'person';
  personId?: string;
  relationType: EcoRelationType;
  energyFlow: EnergyFlow;
  label?: string;
}

export interface CaseRecord {
  id: string;
  title: string;
  caseNumber: string;
  workerName: string;
  updatedAt: string;
  summary: string;
  people: Person[];
  familyLinks: FamilyLink[];
  emotionalLinks: EmotionalLink[];
  ecoSystems: EcoSystemNode[];
  ecoLinks: EcoLink[];
}

export type AppViewMode = 'genogram' | 'ecomap' | 'village';
export type VillageTimeOfDay = 'morning' | 'afternoon' | 'sunset' | 'night';
