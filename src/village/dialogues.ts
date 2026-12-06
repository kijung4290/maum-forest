import {
  CaseRecord,
  EcoCategory,
  EcoRelationType,
  EmotionalLink,
  EmotionalRelationType,
  Person,
} from '../types/case';

export const EMOTIONAL_DIALOGUES: Record<EmotionalRelationType, string[]> = {
  'very-close': [
    '항상 곁에 있어줘서 정말 든든해 ♥',
    '힘들 때 제일 먼저 생각나는 사람이야 ♥',
    '우리 오늘도 같이 산책하자!',
    '무슨 일 있으면 꼭 나한테 말해줘!',
    '함께 있어서 마음이 참 놓여 😊',
  ],
  close: [
    '안녕! 오늘 기분은 좀 어때? ♪',
    '따뜻한 차 한 잔 같이 마실까?',
    '덕분에 오늘도 큰 힘이 나!',
    '잘 지내고 있어서 정말 다행이야!',
    '필요한 거 있으면 언제든 도와줄게 🌿',
  ],
  normal: [
    '요즘 별일 없이 잘 지내고 있지?',
    '식사는 꼭 챙겨 먹고 다녀요!',
    '잠깐 지나가다 반가워서 인사해요!',
    '주말에 시간 되면 안부 전화하자 🌿',
  ],
  conflict: [
    '아, 또 그 이야기야...! ⚡',
    '서로 입장만 다르니 대화가 안 통하네...',
    '지금은 조금 거리가 필요해... 💧',
    '마음이 자꾸 답답하고 지쳐... ⚡',
    '약속한 건 좀 지켜줬으면 좋겠어...',
  ],
  distant: [
    '요즘 어떻게 지내는지 궁금하네...',
    '연락해야 하는데 선뜻 손이 안 가네...',
    '멀리서 안부만 조용히 챙기고 있어...',
    '오랜만에 얼굴 보니 조금 어색하네...',
  ],
  cutoff: [
    '(시선을 피하며 걸음을 돌림)...',
    '지금은 마주치기가 너무 어려워...',
    '아직 마음의 준비가 안 됐어...',
  ],
};

export const ECO_VISIT_DIALOGUES: Record<EcoCategory, { positive: string[]; stressful: string[] }> = {
  welfare: {
    positive: [
      '복지관에서 이야기 나누니 한결 편해졌어 🌿',
      '든든한 돌봄 지원을 받았어요!',
      '프로그램 덕분에 웃을 일이 늘었어 ♪',
    ],
    stressful: ['상담 내용이 조금 버겁네... 💧', '서류 준비가 복잡해서 막막해...'],
  },
  medical: {
    positive: ['진료받고 건강 챙겨서 다행이야 🏥', '치료받고 몸이 한결 가벼워졌어!'],
    stressful: ['병원비가 자꾸 걱정되네... 💧', '치료가 길어져서 많이 지쳐요...'],
  },
  school: {
    positive: ['학교에서 친구들과 즐거웠어! 🏫', '선생님이 잘한다고 칭찬해 주셨어 ✨'],
    stressful: ['학교 생활이 조금 버거워... 💧', '과제랑 친구 관계가 힘들어...'],
  },
  work: {
    positive: ['오늘 일과도 보람찼어! 💼', '열심히 일해서 가족에게 보탬이 돼야지 ✨'],
    stressful: ['일이 너무 고되고 몸이 지쳐... ⚡', '직장 스트레스가 크네...'],
  },
  neighbor: {
    positive: ['이웃분이 따뜻하게 챙겨주셨어 🏡', '반가운 말벗이 되어주셔서 감사해요 ♥'],
    stressful: ['이웃과 작은 마찰이 있어서 신경 쓰여... 💧'],
  },
  religion: {
    positive: ['마음이 차분하고 평온해졌어 🕊️', '좋은 분들과 어울리니 힘이 나네!'],
    stressful: ['모임에 나가기가 아직 조금 어색해...'],
  },
  economy: {
    positive: ['필요한 복지 급여를 안내받았어 🏦', '생활비 부담이 조금 덜어졌어요!'],
    stressful: ['경제적 걱정이 쉽게 안 풀리네... 💧'],
  },
  legal: {
    positive: ['안전하게 상담과 도움을 받았어요 ⚖️', '법률 안내로 해결 방향이 잡혔어!'],
    stressful: ['채무와 생활비 압박이 너무 무거워... ⚡', '해결할 길이 막막해서 답답해... 💧'],
  },
  custom: {
    positive: ['든든한 도움을 받고 돌아가요 ✨'],
    stressful: ['여기서 에너지가 많이 소모돼... 💧'],
  },
};

export const MEMORIAL_DIALOGUES = [
  '따뜻한 별빛으로 우리 가족 지켜보고 있어 ✨',
  '다들 아프지 말고 건강하게 지내길... 🌙',
  '언제나 마음속에서 함께 걸어가고 있어 ✨',
  '서로 다독이며 힘냈으면 좋겠구나 🌙',
];

export function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shortFirstName(name: string): string {
  const clean = name.trim();
  if (clean.length >= 3 && /^[가-힣]+$/.test(clean)) {
    return clean.slice(1); // 김하늘 -> 하늘
  }
  return clean;
}

function hasBatchim(word: string): boolean {
  if (!word) return false;
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}

function callAffectionate(person: Person): string {
  const first = shortFirstName(person.name);
  return `${first}${hasBatchim(first) ? '아' : '야'}`;
}

function isGrandparentRole(role: string): boolean {
  return /조모|조부|할머니|할아버지/.test(role);
}

function isParentRole(role: string): boolean {
  return /^(모|부|엄마|아빠|어머니|아버지|부친|모친)/.test(role) || /어머니|아버지/.test(role);
}

function isSiblingRole(role: string): boolean {
  return /동생|누나|언니|형|오빠|남매|자매|형제/.test(role);
}

function isChildAge(p: Person): boolean {
  return p.age !== undefined && p.age <= 18;
}

function isSeniorAge(p: Person): boolean {
  return p.age !== undefined && p.age >= 65;
}

function roleCallFor(speaker: Person, target: Person): string {
  const tr = target.role;
  if (/외조모|조모|할머니/.test(tr)) {
    if (isChildAge(speaker)) return '할머니';
    if (isParentRole(speaker.role)) return '어머니';
    return '어르신';
  }
  if (/외조부|조부|할아버지/.test(tr)) {
    return isChildAge(speaker) ? '할아버지' : '아버지';
  }
  if (/^모$|엄마|어머니|모친/.test(tr)) {
    return isChildAge(speaker) ? '엄마' : isGrandparentRole(speaker.role) ? callAffectionate(target) : `${target.name} 씨`;
  }
  if (/^부$|아빠|아버지|부친/.test(tr)) {
    return isChildAge(speaker) ? '아빠' : `${target.name} 씨`;
  }
  if (/남동생|여동생|동생/.test(tr)) return callAffectionate(target);
  if (/장남|차남|아들/.test(tr)) return isSeniorAge(speaker) ? '아들아' : `${target.name} 오빠`;
  if (/장녀|차녀|딸/.test(tr)) return isSeniorAge(speaker) ? '딸아' : callAffectionate(target);
  if (isChildAge(target)) return callAffectionate(target);
  if (isSeniorAge(target) && !isSeniorAge(speaker)) return target.gender === 'male' ? '아버지' : '어머니';
  return `${target.name}(${target.role})`;
}

export interface PairDialogueExchange {
  speakerLine: string;
  listenerLine: string;
}

/**
 * Generates an intuitive two-way conversation tailored to BOTH people's family roles,
 * ages, relationship type, and the specific clinical label on their link!
 */
export function getPairDialogue(
  speaker: Person,
  listener: Person,
  link: EmotionalLink
): PairDialogueExchange {
  const sCall = roleCallFor(speaker, listener);
  const lCall = roleCallFor(listener, speaker);
  const lbl = (link.label || '').trim();
  const rel = link.type;

  // 1. Very-close / Close tailored exchanges
  if (rel === 'very-close' || rel === 'close') {
    // Grandparent <-> Child
    if (
      (isGrandparentRole(speaker.role) && isChildAge(listener)) ||
      (isChildAge(speaker) && isGrandparentRole(listener.role))
    ) {
      const gmaIsSpeaker = isGrandparentRole(speaker.role);
      const childCall = gmaIsSpeaker ? callAffectionate(listener) : callAffectionate(speaker);
      const pairs: Array<[string, string]> = [
        [`${childCall}, 오늘도 밥 잘 챙겨 먹었니? ♥`, `할머니 무릎 아프신데 무리하지 마세요 ♥`],
        [`우리 ${childCall} 덕분에 할머니가 힘이 나네 😊`, `할머니랑 같이 있어서 제일 든든해요!`],
        [`${childCall}, 학교에서 힘든 일은 없었어?`, `할머니! 오늘 그린 그림 보여드릴게요 ♪`],
        [`내가 오래오래 건강해서 ${childCall} 지켜줄게 ♥`, `저도 빨리 커서 할머니 도와드릴게요!`],
      ];
      const [gLine, cLine] = pickRandom(pairs);
      return gmaIsSpeaker
        ? { speakerLine: gLine, listenerLine: cLine }
        : { speakerLine: cLine, listenerLine: gLine };
    }

    // Siblings
    if (isSiblingRole(speaker.role) || isSiblingRole(listener.role)) {
      const pairs: Array<[string, string]> = [
        [`${sCall}, 숙제 다 끝나면 같이 놀자 ♪`, `응! ${lCall}랑 노는 게 제일 재밌어 ♥`],
        [`${sCall}, 맛있는 간식 나눠 먹자!`, `고마워 ${lCall}! 우리 사이좋게 지내자 😊`],
        [`${sCall}, 힘들 때 나한테 바로 말해줘`, `응, ${lCall}가 옆에 있어서 든든해 ♪`],
      ];
      const [a, b] = pickRandom(pairs);
      return { speakerLine: a, listenerLine: b };
    }

    // Grandparent <-> Mother/Father (돌봄 협력)
    if (
      (isGrandparentRole(speaker.role) && isParentRole(listener.role)) ||
      (isParentRole(speaker.role) && isGrandparentRole(listener.role))
    ) {
      const parentIsSpeaker = isParentRole(speaker.role);
      const pairs: Array<[string, string]> = [
        [`어머니, 아이들 돌봐주셔서 늘 감사하고 죄송해요`, `네가 일하느라 고생이 많지, 건강만 잘 챙겨라 ♥`],
        [`이번 주말에 아이들 보러 꼭 들를게요 🌿`, `그래, 오면 따뜻한 밥 같이 먹자꾸나 😊`],
        [`생활비 보탬 되시라고 조금 보내드렸어요`, `항상 마음 써줘서 고맙다, 무리하지 마라 ♥`],
      ];
      const [pLine, gLine] = pickRandom(pairs);
      return parentIsSpeaker
        ? { speakerLine: pLine, listenerLine: gLine }
        : { speakerLine: gLine, listenerLine: pLine };
    }

    // Elderly parent <-> Adult child (안부 전화 등)
    if (
      (isSeniorAge(speaker) && !isChildAge(listener)) ||
      (isSeniorAge(listener) && !isChildAge(speaker))
    ) {
      const seniorIsSpeaker = isSeniorAge(speaker);
      const childCall = seniorIsSpeaker ? roleCallFor(speaker, listener) : roleCallFor(listener, speaker);
      const seniorCall = seniorIsSpeaker ? roleCallFor(listener, speaker) : roleCallFor(speaker, listener);
      const pairs: Array<[string, string]> = [
        [`${childCall}, 바쁠 텐데 안부 챙겨줘서 고맙구나 ♥`, `${seniorCall}, 식사랑 약 꼭 잘 챙겨 드세요!`],
        [`네 목소리 들으니 집이 환해지는 것 같아 😊`, `${seniorCall}, 이번 주말에 또 전화드릴게요 ♪`],
        [`복지관 선생님도 잘 챙겨주셔서 걱정 마라`, `다행이에요 ${seniorCall}, 아프신 데 있으면 꼭 말씀하세요 ♥`],
      ];
      const [sLine, cLine] = pickRandom(pairs);
      return seniorIsSpeaker
        ? { speakerLine: sLine, listenerLine: cLine }
        : { speakerLine: cLine, listenerLine: sLine };
    }

    // Generic close with explicit relationship label!
    const labelSuffix = lbl ? ` (${lbl})` : '';
    const genericClose: PairDialogueExchange[] = [
      {
        speakerLine: `${sCall}, 항상 곁에 있어줘서 든든해 ♥${labelSuffix}`,
        listenerLine: `${lCall}도 늘 힘이 돼줘서 고마워 😊`,
      },
      {
        speakerLine: `${sCall}, 오늘 기분 어때? 같이 차 마실까 ♪`,
        listenerLine: `좋아! ${lCall}랑 이야기하면 마음이 편해져 ♥`,
      },
      {
        speakerLine: `${sCall}, 힘든 일 있으면 혼자 참지 말고 말해줘!`,
        listenerLine: `응, ${lCall} 덕분에 오늘도 용기가 나 🌿`,
      },
    ];
    return pickRandom(genericClose);
  }

  // 2. Conflict / Tension tailored exchanges
  if (rel === 'conflict') {
    const labelMention = lbl ? `${lbl} 문제로 ` : '';
    const conflictPairs: PairDialogueExchange[] = [
      {
        speakerLine: `${sCall}, ${labelMention}또 똑같은 얘기잖아요...! ⚡`,
        listenerLine: `${lCall} 쪽에서 약속을 안 지키니까 그렇죠... ⚡`,
      },
      {
        speakerLine: `서로 입장만 다르니 대화가 안 통하네... 💧`,
        listenerLine: `${lbl || '이 문제'} 해결될 때까지는 편하기 어려워요... ⚡`,
      },
      {
        speakerLine: `아이들 생각해서라도 진지하게 얘기해요! ⚡`,
        listenerLine: `지금은 서로 감정이 격해져서 힘들어요... 💧`,
      },
      {
        speakerLine: `${sCall}, 이번엔 제발 책임 있게 행동해 주세요 ⚡`,
        listenerLine: `나도 나름 사정이 있다고 했잖아요...! ⚡`,
      },
    ];
    return pickRandom(conflictPairs);
  }

  // 3. Cutoff tailored exchanges
  if (rel === 'cutoff') {
    const cutoffPairs: PairDialogueExchange[] = [
      {
        speakerLine: `(${listener.role} 쪽을 피하며) 지금은 얼굴 보기 힘들어...`,
        listenerLine: `(${speaker.role}와 시선을 피함 · ${lbl || '단절'})...`,
      },
      {
        speakerLine: `마음의 상처가 커서 아직 다가서기 어려워...`,
        listenerLine: `서로 거리를 두는 게 편할 것 같아...`,
      },
      {
        speakerLine: `${lbl ? `[${lbl}] ` : ''}지금은 대화를 나누기 어려워요...`,
        listenerLine: `(조용히 반대편으로 돌아섬)...`,
      },
    ];
    return pickRandom(cutoffPairs);
  }

  // 4. Distant tailored exchanges
  if (rel === 'distant') {
    const distantPairs: PairDialogueExchange[] = [
      {
        speakerLine: `${sCall}, 오랜만이야... 잘 지내고 있지? (${lbl || '소원'})`,
        listenerLine: `응... 연락이 뜸해서 조금 어색하네...`,
      },
      {
        speakerLine: `먼저 연락하고 싶었는데 선뜻 용기가 안 났어...`,
        listenerLine: `${lCall}도 바쁠까 봐 쉽게 말을 못 걸었어...`,
      },
      {
        speakerLine: `멀리서나마 ${sCall} 잘 지내길 바라고 있어...`,
        listenerLine: `그래, 가끔이라도 안부 전하며 지내자...`,
      },
    ];
    return pickRandom(distantPairs);
  }

  // 5. Normal tailored exchanges (e.g., 주말 통화)
  const normalPairs: PairDialogueExchange[] = [
    {
      speakerLine: `${sCall}, 요즘 잘 지내? ${lbl ? `${lbl} 꼭 챙길게 🌿` : '식사 잘 챙겨!'}`,
      listenerLine: `응 ${lCall}! 일하느라 바쁠 텐데 건강 잘 챙겨요 😊`,
    },
    {
      speakerLine: `${sCall}, 주말에 시간 맞춰서 통화하자 ♪`,
      listenerLine: `좋아요 ${lCall}, 목소리 들으면 반가울 거예요 🌿`,
    },
    {
      speakerLine: `${sCall}, 별일 없이 평온하게 지내고 있지?`,
      listenerLine: `네, ${lCall}도 무리하지 말고 잘 지내세요!`,
    },
  ];
  return pickRandom(normalPairs);
}

/**
 * Generates a personal greeting when clicking a character or gathering them,
 * using their custom dialogues first or a smart relationship-aware summary line.
 */
export function getPersonalGreeting(person: Person, caseData: CaseRecord): string {
  if (person.isDeceased) {
    if (person.customDialogues && person.customDialogues.length > 0) {
      return pickRandom(person.customDialogues);
    }
    return pickRandom(MEMORIAL_DIALOGUES);
  }

  const pool: string[] = [];
  if (person.customDialogues && person.customDialogues.length > 0) {
    pool.push(...person.customDialogues.filter((d) => d.trim().length > 0));
  }

  // Also synthesize intuitive lines from their actual emotional links
  const myLinks = caseData.emotionalLinks.filter(
    (l) => l.sourceId === person.id || l.targetId === person.id
  );
  for (const link of myLinks) {
    const otherId = link.sourceId === person.id ? link.targetId : link.sourceId;
    const other = caseData.people.find((p) => p.id === otherId);
    if (!other) continue;
    const call = roleCallFor(person, other);
    if (link.type === 'very-close' || link.type === 'close') {
      pool.push(`${call}랑 ${link.label || '가깝게 지내서'} 참 든든해 ♥`);
    } else if (link.type === 'conflict') {
      pool.push(`${other.name}(${other.role})와 ${link.label || '갈등'} 때문에 마음이 복잡해... ⚡`);
    } else if (link.type === 'distant') {
      pool.push(`${other.name}(${other.role})와 요즘 ${link.label || '연락이 뜸해'} 아쉬워...`);
    } else if (link.type === 'cutoff') {
      pool.push(`${other.name}(${other.role})와는 ${link.label || '교류가 끊긴'} 상태야...`);
    }
  }

  if (pool.length === 0) {
    pool.push(`안녕! 나는 ${person.role} ${person.name}이야 😊`);
  }

  return pickRandom(pool);
}

/**
 * Returns a contextual line when visiting an EcoSystem building (uses actual institution name!)
 */
export function getEcoVisitLine(
  category: EcoCategory,
  relType: EcoRelationType,
  systemName?: string
): string {
  const bank = ECO_VISIT_DIALOGUES[category] || ECO_VISIT_DIALOGUES.custom;
  if (systemName) {
    if (relType === 'stressful' || relType === 'cutoff') {
      return pickRandom([
        `${systemName} 때문에 마음이 무거워... 💧`,
        ...bank.stressful,
      ]);
    }
    return pickRandom([
      `${systemName}에서 든든한 도움을 받았어! 🌿`,
      `${systemName} 덕분에 한결 힘이 나요 ♪`,
      ...bank.positive,
    ]);
  }
  if (relType === 'stressful' || relType === 'cutoff') {
    return pickRandom(bank.stressful);
  }
  return pickRandom(bank.positive);
}
