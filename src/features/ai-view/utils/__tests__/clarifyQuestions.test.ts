import { describe, expect, it } from 'vitest';

import {
  composeClarifyAnswers,
  draftClarifyQuestions,
  exerciseClarifyQuestions,
  mergeClarifyIntoDraft,
  requestBefore,
} from '../clarifyQuestions';

const labels = (questions: ReadonlyArray<{ label: string }>) => questions.map((question) => question.label);

// Demo 18.11: pod zestawem „na wzmocnienie mięśni biodra” stał chip „Która strona i od kiedy?” i nikt nie wiedział, o co pyta.
describe('draftClarifyQuestions', () => {
  it('asks about the hip the request named, one thing per question', () => {
    const questions = labels(draftClarifyQuestions({ request: 'zestaw na wzmocnienie mięśni biodra' }));

    expect(questions[0]).toBe('Które biodro?');
    expect(questions).toContain('Czy przy ćwiczeniach pojawia się ból?');
    expect(questions).not.toContain('Od jak dawna trwają dolegliwości?');
    expect(questions.every((question) => !/ i od kiedy/.test(question))).toBe(true);
    expect(questions.length).toBeLessThanOrEqual(4);
  });

  it('names the leg for a thigh muscle and asks what the problem is when the request does not say', () => {
    expect(labels(draftClarifyQuestions({ request: 'zestaw na mięsień czworogłowy' })).slice(0, 3)).toEqual([
      'Która noga?',
      'Jaki jest główny problem?',
      'Skąd się wzięło?',
    ]);
  });

  it('does not ask about what the request or the note already says', () => {
    const questions = labels(
      draftClarifyQuestions({
        request: 'zestaw dla pani Anny, 62 lata, ból lewego kolana od 3 miesięcy po artroskopii',
        note: 'Kolano po artroskopii, faza 2',
      })
    );

    expect(questions.some((question) => /lewe|prawe|strony/.test(question))).toBe(false);
    expect(questions.some((question) => /Skąd/.test(question))).toBe(false);
    expect(questions.some((question) => /dawna/.test(question))).toBe(false);
    expect(questions.some((question) => /główny problem/.test(question))).toBe(false);
    expect(questions.some((question) => /lat/.test(question))).toBe(false);
    expect(questions).toContain('Jaki sprzęt jest pod ręką?');
  });

  it('asks how long it lasts once a complaint is named, and never about a side of the spine', () => {
    const questions = labels(draftClarifyQuestions({ note: 'Ból odcinka lędźwiowego' }));

    expect(questions).toContain('Od jak dawna trwają dolegliwości?');
    expect(questions.some((question) => /lew|praw|stron/.test(question))).toBe(false);
  });

  it('asks for the body area first when none is named', () => {
    expect(draftClarifyQuestions({ request: 'ułóż zestaw dla seniora' })[0].label).toBe(
      'Której okolicy ciała ma dotyczyć zestaw?'
    );
  });

  it('reads the area from an inflected word in the note when the request is a button label', () => {
    expect(draftClarifyQuestions({ request: 'Ułóż zestaw z 3', note: 'stabilizacja barków' })[0].label).toBe(
      'Który bark?'
    );
  });
});

describe('exerciseClarifyQuestions', () => {
  it('skips the goal and the equipment the query already names', () => {
    const questions = labels(exerciseClarifyQuestions('wzmacnianie pośladków z gumą'));

    expect(questions.some((question) => /cel/i.test(question))).toBe(false);
    expect(questions.some((question) => /sprzęt/.test(question))).toBe(false);
    expect(questions).toContain('Poziom zaawansowania pacjenta?');
  });

  it('asks full questions for a bare area', () => {
    expect(labels(exerciseClarifyQuestions('kolano'))).toEqual([
      'Jaki jest cel?',
      'Które kolano?',
      'Jaki sprzęt jest pod ręką?',
      'Poziom zaawansowania pacjenta?',
    ]);
  });
});

describe('requestBefore', () => {
  const messages = [
    { role: 'user' as const, text: 'zestaw na kolano dla Jana' },
    { role: 'assistant' as const, spec: { component: 'Sent' } },
    { role: 'user' as const, text: 'zestaw na wzmocnienie mięśni biodra' },
    { role: 'assistant' as const, spec: { component: 'SetDraft' } },
    { role: 'user' as const, text: 'Strona ciała: lewe' },
    { role: 'assistant' as const, spec: { component: 'SetDraft' } },
  ];

  it('joins what the therapist wrote since the last finished flow, so an answered question is not asked again', () => {
    const request = requestBefore(messages, 5);

    expect(request).toBe('zestaw na wzmocnienie mięśni biodra\nStrona ciała: lewe');
    expect(labels(draftClarifyQuestions({ request })).some((question) => /biodro/.test(question))).toBe(false);
  });

  it('is undefined before the first message', () => {
    expect(requestBefore(messages, 0)).toBeUndefined();
  });
});

// Decyzja właściciela 18.11: chip pokazuje pytanie z kontekstu, a klik wstawia krótki temat (mechanika z T-0036).
describe('question and topic pairs', () => {
  it('pairs every question with the short topic a tap puts in the message field', () => {
    expect(
      draftClarifyQuestions({ request: 'zestaw na ból biodra' }).map(({ label, topic }) => ({ label, topic }))
    ).toEqual([
      { label: 'Które biodro?', topic: 'Strona ciała' },
      { label: 'Skąd się wzięło?', topic: 'Przyczyna' },
      { label: 'Od jak dawna trwają dolegliwości?', topic: 'Czas trwania' },
      { label: 'Poziom zaawansowania pacjenta?', topic: 'Poziom zaawansowania' },
    ]);
    expect(draftClarifyQuestions({ request: 'zestaw na mięsień czworogłowy' })[1]).toMatchObject({
      label: 'Jaki jest główny problem?',
      topic: 'Główny objaw',
    });
    expect(exerciseClarifyQuestions('kolano').map((question) => question.topic)).toEqual([
      'Cel ćwiczeń',
      'Strona ciała',
      'Dostępny sprzęt',
      'Poziom zaawansowania',
    ]);
  });

  it.each([
    ['Strona ciała: prawa', 'Strona ciała'],
    ['Przyczyna: nie wiadomo', 'Przyczyna'],
    ['Czas trwania: pół roku', 'Czas trwania'],
    ['Poziom zaawansowania: raczej słaby', 'Poziom zaawansowania'],
  ])('takes „%s” for the answer, whatever its words', (answer, topic) => {
    const before = draftClarifyQuestions({ request: 'zestaw na ból biodra' }).map((question) => question.topic);
    const after = draftClarifyQuestions({ request: `zestaw na ból biodra\n${answer}` }).map(
      (question) => question.topic
    );

    expect(before).toContain(topic);
    expect(after).not.toContain(topic);
  });

  it('does not read the words of a topic as facts about the patient', () => {
    // „Ból przy ćwiczeniach: nie” to odpowiedź, nie zgłoszony ból: o czas trwania dolegliwości nadal nie pytamy.
    const topics = draftClarifyQuestions({
      request: 'zestaw na wzmocnienie mięśni biodra\nBól przy ćwiczeniach: nie',
    }).map((question) => question.topic);

    expect(topics).not.toContain('Ból przy ćwiczeniach');
    expect(topics).not.toContain('Czas trwania');
    expect(topics).toContain('Strona ciała');
  });

  it('works the same under exercise results', () => {
    const topics = exerciseClarifyQuestions('kolano', 'ćwiczenia na kolano\nDostępny sprzęt: brak').map(
      (question) => question.topic
    );
    expect(topics).not.toContain('Dostępny sprzęt');
    expect(topics).toContain('Ból i ograniczenia');
  });
});

// 25.11: odpowiedzi są do kliknięcia, a do wiadomości trafiają gotowe linie „Temat: odpowiedź”.
describe('ready answers', () => {
  it('gives every question its answers, the side matching the body part', () => {
    const questions = exerciseClarifyQuestions('kolano');

    expect(questions.every((question) => question.options.length >= 2)).toBe(true);
    expect(questions.find((question) => question.topic === 'Cel ćwiczeń')?.options).toEqual(
      expect.arrayContaining(['siła', 'rozciąganie', 'stabilizacja'])
    );
    expect(questions.find((question) => question.topic === 'Strona ciała')?.options).toEqual(['lewe', 'prawe', 'oba']);
    expect(exerciseClarifyQuestions('stopa').find((question) => question.topic === 'Strona ciała')?.options).toEqual([
      'lewa',
      'prawa',
      'obie',
    ]);
  });

  it('composes one line per answered question in question order and skips the rest', () => {
    const questions = exerciseClarifyQuestions('kolano');

    expect(
      composeClarifyAnswers(questions, {
        'Poziom zaawansowania': ['początkujący'],
        'Cel ćwiczeń': ['stabilizacja', 'siła'],
        'Dostępny sprzęt': [],
      })
    ).toBe('Cel ćwiczeń: siła, stabilizacja\nPoziom zaawansowania: początkujący');
  });

  it('does not ask again about what the composed answers settle', () => {
    const questions = exerciseClarifyQuestions('kolano');
    const answers = composeClarifyAnswers(questions, { 'Strona ciała': ['prawe'], 'Cel ćwiczeń': ['siła'] });

    const topics = exerciseClarifyQuestions('kolano', answers).map((question) => question.topic);
    expect(topics).not.toContain('Strona ciała');
    expect(topics).not.toContain('Cel ćwiczeń');
  });

  it('merges inline custom notes and preserves free text across repeated toggles without sending (SPEC-076 pkt 1 & 9)', () => {
    const questions = exerciseClarifyQuestions('kolano');
    const block = composeClarifyAnswers(
      questions,
      { 'Dostępny sprzęt': ['mata'] },
      { 'Dostępny sprzęt': 'krzesło' },
      'rano bywa sztywność'
    );
    expect(block).toBe('Dostępny sprzęt: mata, krzesło\nDoprecyzowanie: rano bywa sztywność');

    const firstMerge = mergeClarifyIntoDraft(
      'Moja notatka wstępna\nDostępny sprzęt: guma',
      block,
      questions.map((q) => q.topic)
    );
    expect(firstMerge).toBe(
      'Moja notatka wstępna\nDostępny sprzęt: mata, krzesło\nDoprecyzowanie: rano bywa sztywność'
    );

    const secondMerge = mergeClarifyIntoDraft(
      firstMerge,
      'Cel ćwiczeń: mobilność\nDostępny sprzęt: mata, krzesło',
      questions.map((q) => q.topic)
    );
    expect(secondMerge).toBe('Moja notatka wstępna\nCel ćwiczeń: mobilność\nDostępny sprzęt: mata, krzesło');
  });

  it('does not re-ask duration, cause or side for natural weekday/activity phrasing or model knownFacts (SPEC-076)', () => {
    const naturalPrompt =
      'Nowa pacjentaka - we wtorek dozna uczuia bólu przy figurze przy mostku (wcześniej ją lekko bolało). Teraz odczówa ból ok 5 cm na lewo od k®egosłupa na wysokości pępka. Jak stoi to może trochę boleć - jak się wygnie do tyłu to odczuwa ból.';
    const topicsFromRegex = draftClarifyQuestions({
      request: naturalPrompt,
      note: 'Ból lędźwi po lewej stronie',
    }).map((question) => question.topic);

    expect(topicsFromRegex).not.toContain('Czas trwania');
    expect(topicsFromRegex).not.toContain('Przyczyna');
    expect(topicsFromRegex).not.toContain('Strona ciała');

    const topicsWithKnownFacts = draftClarifyQuestions({
      request: 'ból pleców',
      note: 'Ból lędźwi',
      knownFacts: ['duration', 'cause', 'equipment', 'level'],
    }).map((question) => question.topic);

    expect(topicsWithKnownFacts).not.toContain('Czas trwania');
    expect(topicsWithKnownFacts).not.toContain('Przyczyna');
    expect(topicsWithKnownFacts).not.toContain('Dostępny sprzęt');
    expect(topicsWithKnownFacts).not.toContain('Poziom zaawansowania');
  });

  it('does not ask „Która ręka?” on neck exercises containing „z dłońmi na karku” while still asking for wrist/hand pain', () => {
    const neckQuestions = labels(
      draftClarifyQuestions({
        request: 'zestaw na szyję i kark',
        note: 'Rozciąganie odcinka szyjnego (Wyprost szyi z dłońmi na karku)',
      })
    );
    expect(neckQuestions).not.toContain('Która ręka?');

    const handQuestions = labels(
      draftClarifyQuestions({
        request: 'ćwiczenia na ból dłoni',
        note: 'Ból dłoni',
      })
    );
    expect(handQuestions).toContain('Która ręka?');
  });
});
