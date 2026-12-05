import { EcoCategory, EcoRelationType, EmotionalRelationType } from '../types/case';

export const EMOTIONAL_DIALOGUES: Record<EmotionalRelationType, string[]> = {
  'very-close': [
    '항상 곁에 있어줘서 든든해 ♥',
    '우리 오늘도 같이 산책하자!',
    '무슨 일 있으면 꼭 말해줘!',
    '함께 있어서 마음이 놓여 😊',
  ],
  close: [
    '안녕! 오늘 기분 어때? ♪',
    '따뜻한 차 한 잔 같이 할까?',
    '덕분에 오늘도 힘이 나!',
    '잘 지내고 있어서 다행이야!',
  ],
  normal: [
    '오늘 마을 바람이 참 좋네~',
    '식사는 챙겨 드셨어요?',
    '잠깐 지나가다 인사해요!',
    '평온한 하루네요 🌿',
  ],
  conflict: [
    '아, 또 그 이야기야...! ⚡',
    '서로 생각이 너무 달라...',
    '조금 거리가 필요해... 💧',
    '마음이 자꾸 답답해져...',
  ],
  distant: [
    '잘 지내고 있으려나...',
    '연락하기가 쉽지 않네...',
    '멀리서 안부만 궁금해...',
  ],
  cutoff: [
    '(시선을 피함)...',
    '지금은 마주치기 어려워...',
  ],
};

export const ECO_VISIT_DIALOGUES: Record<EcoCategory, { positive: string[]; stressful: string[] }> = {
  welfare: {
    positive: ['복지관에서 이야기 나누니 편해졌어 🌿', '든든한 지원을 받았어요!', '프로그램이 참 즐거워요 ♪'],
    stressful: ['상담 내용이 조금 버겁네... 💧', '서류 준비가 복잡해...'],
  },
  medical: {
    positive: ['진료받고 건강 챙겼어요 🏥', '몸이 한결 가벼워진 느낌!'],
    stressful: ['병원비가 걱정되네... 💧', '치료가 길어져서 지쳐요...'],
  },
  school: {
    positive: ['학교에서 친구들과 즐거웠어! 🏫', '선생님이 칭찬해 주셨어 ✨'],
    stressful: ['학교 생활이 조금 힘들어... 💧', '과제가 너무 많아...'],
  },
  work: {
    positive: ['오늘 일과도 보람찼어! 💼', '열심히 일해서 뿌듯해 ✨'],
    stressful: ['일이 너무 고되고 지쳐... ⚡', '직장 스트레스가 커...'],
  },
  neighbor: {
    positive: ['이웃분이 따뜻하게 챙겨주셨어 🏡', '반가운 말벗이 되어주셔서 감사해요 ♥'],
    stressful: ['이웃과 작은 마찰이 있었어... 💧'],
  },
  religion: {
    positive: ['마음이 차분하고 평온해졌어 🕊️', '좋은 분들과 교류했어요!'],
    stressful: ['모임에 나가기가 아직 어색해...'],
  },
  economy: {
    positive: ['필요한 복지 급여를 안내받았어 🏦', '생활에 큰 보탬이 되었어요!'],
    stressful: ['경제적 걱정이 쉽게 안 풀리네... 💧'],
  },
  legal: {
    positive: ['안전하게 도움을 받았어요 ⚖️', '법률 상담으로 방향이 잡혔어!'],
    stressful: ['빚과 법률 문제가 너무 부담돼... ⚡', '해결할 길이 막막해... 💧'],
  },
  custom: {
    positive: ['든든한 도움을 받고 돌아가요 ✨'],
    stressful: ['여기서 에너지가 많이 소모돼... 💧'],
  },
};

export const MEMORIAL_DIALOGUES = [
  '따뜻한 별빛으로 지켜보고 있어 ✨',
  '우리 가족 모두 건강하길...',
  '언제나 마음속에 함께해 🌙',
];

export function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function getEcoVisitLine(category: EcoCategory, relType: EcoRelationType): string {
  const bank = ECO_VISIT_DIALOGUES[category] || ECO_VISIT_DIALOGUES.custom;
  if (relType === 'stressful' || relType === 'cutoff') {
    return pickRandom(bank.stressful);
  }
  return pickRandom(bank.positive);
}
