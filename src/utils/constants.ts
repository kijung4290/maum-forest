import {
  AnimalSpecies,
  EcoCategory,
  EcoRelationType,
  EmotionalRelationType,
  PartnerStatus,
} from '../types/case';

export const ANIMAL_SPECIES_META: Record<
  AnimalSpecies,
  { label: string; emoji: string; defaultFur: string; accent: string }
> = {
  dog: { label: '강아지', emoji: '🐶', defaultFur: '#E9C48C', accent: '#C68E53' },
  cat: { label: '고양이', emoji: '🐱', defaultFur: '#F4D4A7', accent: '#E69F73' },
  bear: { label: '곰', emoji: '🐻', defaultFur: '#B98359', accent: '#8F5D3B' },
  rabbit: { label: '토끼', emoji: '🐰', defaultFur: '#FFF3E8', accent: '#F7B4C4' },
  fox: { label: '여우', emoji: '🦊', defaultFur: '#EC9157', accent: '#FFF4E6' },
  squirrel: { label: '다람쥐', emoji: '🐿️', defaultFur: '#D3915B', accent: '#F3D2B3' },
  duck: { label: '오리', emoji: '🦆', defaultFur: '#FCE277', accent: '#F29A38' },
  deer: { label: '사슴', emoji: '🦌', defaultFur: '#D7A376', accent: '#F8E3CE' },
  panda: { label: '판다', emoji: '🐼', defaultFur: '#F8F8F6', accent: '#3D3A37' },
  penguin: { label: '펭귄', emoji: '🐧', defaultFur: '#7DA8C9', accent: '#F6F8FA' },
};

export const SHIRT_PALETTE = [
  '#68B984',
  '#F28B82',
  '#74B9E7',
  '#F7C948',
  '#B695E8',
  '#F59E6C',
  '#76C7C0',
  '#E88DB4',
  '#94A86B',
  '#8C9BAE',
];

export const PARTNER_STATUS_META: Record<PartnerStatus, { label: string; symbol: string }> = {
  married: { label: '결혼', symbol: '───' },
  cohabiting: { label: '동거/사실혼', symbol: '- - -' },
  separated: { label: '별거', symbol: '─ / ─' },
  divorced: { label: '이혼', symbol: '─ // ─' },
};

export const EMOTIONAL_RELATION_META: Record<
  EmotionalRelationType,
  { label: string; shortLabel: string; color: string; description: string; badgeBg: string }
> = {
  'very-close': {
    label: '매우 친밀 / 융합',
    shortLabel: '매우 친밀',
    color: '#1E9E5A',
    description: '깊은 정서적 유대와 높은 밀착도 (삼중선)',
    badgeBg: '#E3F8EC',
  },
  close: {
    label: '친밀 / 지지적',
    shortLabel: '친밀',
    color: '#34B368',
    description: '따뜻하고 안정적인 지지 관계 (이중선)',
    badgeBg: '#E9FBF0',
  },
  normal: {
    label: '보통 / 안정',
    shortLabel: '보통',
    color: '#5C768D',
    description: '일상적이고 무난한 교류 (실선)',
    badgeBg: '#EEF3F7',
  },
  conflict: {
    label: '갈등 / 긴장',
    shortLabel: '갈등',
    color: '#E04F45',
    description: '잦은 다툼, 긴장, 정서적 스트레스 (지그재그선)',
    badgeBg: '#FDECEB',
  },
  distant: {
    label: '소원 / 원거리',
    shortLabel: '소원',
    color: '#8D847A',
    description: '연락이 뜸하고 정서적 거리가 있음 (점선)',
    badgeBg: '#F2EFEA',
  },
  cutoff: {
    label: '단절',
    shortLabel: '단절',
    color: '#6C4B4B',
    description: '교류가 완전히 끊어진 상태 (끊김 기호)',
    badgeBg: '#F3EAEA',
  },
};

export const ECO_CATEGORY_META: Record<
  EcoCategory,
  { label: string; emoji: string; color: string; roofColor: string; buildingName: string }
> = {
  welfare: {
    label: '복지관·사례관리',
    emoji: '🌿',
    color: '#48A96B',
    roofColor: '#48A96B',
    buildingName: '마을 복지관',
  },
  medical: {
    label: '의료·보건',
    emoji: '🏥',
    color: '#E36B6B',
    roofColor: '#E36B6B',
    buildingName: '마을 진료소',
  },
  school: {
    label: '학교·교육',
    emoji: '🏫',
    color: '#E8A838',
    roofColor: '#E8A838',
    buildingName: '작은 학교',
  },
  work: {
    label: '직장·일자리',
    emoji: '💼',
    color: '#5A8CC8',
    roofColor: '#5A8CC8',
    buildingName: '마을 공방',
  },
  neighbor: {
    label: '이웃·친구',
    emoji: '🏡',
    color: '#8E73C8',
    roofColor: '#987CD2',
    buildingName: '이웃 쉼터',
  },
  religion: {
    label: '종교·모임',
    emoji: '🕊️',
    color: '#56A9B0',
    roofColor: '#56A9B0',
    buildingName: '마을 정자',
  },
  economy: {
    label: '경제·공적급여',
    emoji: '🏦',
    color: '#C78A3B',
    roofColor: '#C78A3B',
    buildingName: '마을 우체국',
  },
  legal: {
    label: '사법·보호기관',
    emoji: '⚖️',
    color: '#6E7F91',
    roofColor: '#6E7F91',
    buildingName: '안전 파출소',
  },
  custom: {
    label: '기타 외부체계',
    emoji: '✨',
    color: '#8D8070',
    roofColor: '#9C8D7B',
    buildingName: '마을 공간',
  },
};

export const ECO_RELATION_META: Record<
  EcoRelationType,
  { label: string; color: string; description: string }
> = {
  strong: { label: '강한 지지·긴밀', color: '#2E9E5B', description: '굵은 실선' },
  moderate: { label: '보통·안정 교류', color: '#5A7890', description: '일반 실선' },
  weak: { label: '약함·소원함', color: '#948B80', description: '점선' },
  stressful: { label: '긴장·갈등·스트레스', color: '#DF4E45', description: '지그재그선' },
  cutoff: { label: '단절·미연계', color: '#755353', description: '끊김선' },
};

export const ENERGY_FLOW_META: Record<
  'bidirectional' | 'to-family' | 'to-system' | 'none',
  { label: string; arrow: string }
> = {
  bidirectional: { label: '상호 교류', arrow: '↔' },
  'to-family': { label: '자원 유입 (기관→가족)', arrow: '←' },
  'to-system': { label: '에너지 소모/투입 (가족→기관)', arrow: '→' },
  none: { label: '흐름 없음', arrow: '—' },
};
