import { describe, it, expect } from 'vitest'
import {
  normalizeShowJudgeDisplayName,
  parseShowJudgeNameParts,
  showJudgeMergeKey,
  showJudgeMergeKeyFromRaw,
} from '../lib/show-judge-name'

describe('show judge name deduplication', () => {
  describe('normalizeShowJudgeDisplayName', () => {
    it('removes country suffixes in parentheses', () => {
      expect(normalizeShowJudgeDisplayName('Васильев Олег (Россия)')).toBe('васильев олег')
      expect(normalizeShowJudgeDisplayName('Васильев Олег (russia)')).toBe('васильев олег')
      expect(normalizeShowJudgeDisplayName('Васильев Олег (RF)')).toBe('васильев олег')
      expect(normalizeShowJudgeDisplayName('Васильев Олег (РКФ)')).toBe('васильев олег')
    })

    it('strips country after dash', () => {
      expect(normalizeShowJudgeDisplayName('Dusan Paunovic - Serbia')).toBe('dusan paunovic')
      expect(normalizeShowJudgeDisplayName('Zaur Agabeyli - Azerbaydzhan')).toBe('zaur agabeyli')
    })

    it('replaces commas and semicolons with spaces', () => {
      expect(normalizeShowJudgeDisplayName('Белкин, Алексей')).toBe('белкин алексей')
      expect(normalizeShowJudgeDisplayName('Белкин;Алексей')).toBe('белкин алексей')
    })

    it('collapses multiple spaces and maps ё→е', () => {
      expect(normalizeShowJudgeDisplayName('ЗАХАРОВА  ГАЛИНА   ПЕТРОВНА')).toBe('захарова галина петровна')
      expect(normalizeShowJudgeDisplayName('КРЕМНЁВ МИХАИЛ')).toBe('кремнев михаил')
      expect(normalizeShowJudgeDisplayName('ПОТЁМКИНА ЕЛЕНА')).toBe('потемкина елена')
    })

    it('handles glued surname+name (Гаврилова Яна -> ГавриловаЯна)', () => {
      expect(normalizeShowJudgeDisplayName('ГАВРИЛОВАЯНА АДОЛЬФОВНА')).toBe('гаврилова яна адольфовна')
    })

    it('normalizes case', () => {
      expect(normalizeShowJudgeDisplayName('ЗАХАРОВА ГАЛИНА ПЕТРОВНА')).toBe('захарова галина петровна')
    })

    it('handles initials with dots', () => {
      expect(normalizeShowJudgeDisplayName('ЗАХАРОВА Г.П.')).toBe('захарова г п')
    })

    it('fixes Latin C in Cyrillic name (КИЧ CВЕТЛАНА)', () => {
      expect(normalizeShowJudgeDisplayName('КИЧ CВЕТЛАНА НИКОЛАЕВНА')).toBe('кич светлана николаевна')
    })

    it('drops doubled surname', () => {
      expect(normalizeShowJudgeDisplayName('ВАСИЛЕНКО ТАТЬЯНА ВАСИЛЕНКО')).toBe('василенко татьяна')
      expect(normalizeShowJudgeDisplayName('ШИЯН ВЛАДИМИР ШИЯН')).toBe('шиян владимир')
    })

    it('fixes known typos', () => {
      expect(normalizeShowJudgeDisplayName('БЕЛКИ АЛЕКСЕЙ СЕРГЕЕВИЧ')).toBe('белкин алексей сергеевич')
      expect(normalizeShowJudgeDisplayName('Покровскя Ю.В.')).toBe('покровская ю в')
    })

    it('canonicalizes Latin given-name spellings', () => {
      expect(normalizeShowJudgeDisplayName('Tatiana GRIGORENKO')).toBe('tatyana grigorenko')
      expect(normalizeShowJudgeDisplayName('Dmitrii TROFIMOV')).toBe('dmitry trofimov')
      expect(normalizeShowJudgeDisplayName('Dmitriy TROFIMOV')).toBe('dmitry trofimov')
    })

    it('fixes OCR word wraps and spaces', () => {
      expect(normalizeShowJudgeDisplayName('мищенк о елена владим ировна')).toBe('мищенко елена владимировна')
      expect(normalizeShowJudgeDisplayName('чайковс кая флёра рашидо вна')).toBe('чайковская флера рашидовна')
      expect(normalizeShowJudgeDisplayName('мордвино-ва татьяна александ-ровна')).toBe('мордвинова татьяна александровна')
      expect(normalizeShowJudgeDisplayName('гаврило ва яна адольф овна')).toBe('гаврилова яна адольфовна')
    })

    it('strips administrative notes and decision prefixes', () => {
      expect(normalizeShowJudgeDisplayName('ivan ristović (изменено по решению вк от 02.11.2024 в. 16)')).toBe('ivan ristović')
      expect(normalizeShowJudgeDisplayName('19.01.22 вопрос 23) тесленко ольга анатольевна')).toBe('тесленко ольга анатольевна')
      expect(normalizeShowJudgeDisplayName('Реваз Хомасуридзе / Revaz Khomasuridze')).toBe('реваз хомасуридзе')
    })
  })

  describe('parseShowJudgeNameParts', () => {
    it('parses full name', () => {
      const result = parseShowJudgeNameParts('захарова галина петровна')
      expect(result).toEqual({
        last: 'захарова',
        first: 'галина',
        middle: 'петровна',
        firstInitial: 'г',
        middleInitial: 'п',
      })
    })

    it('parses name with initials', () => {
      const result = parseShowJudgeNameParts('захарова г п')
      expect(result).toEqual({
        last: 'захарова',
        first: 'г',
        middle: 'п',
        firstInitial: 'г',
        middleInitial: 'п',
      })
    })

    it('parses name without patronymic', () => {
      const result = parseShowJudgeNameParts('белкин алексей')
      expect(result).toEqual({
        last: 'белкин',
        first: 'алексей',
        middle: '',
        firstInitial: 'а',
        middleInitial: '',
      })
    })

    it('handles single word (just surname)', () => {
      const result = parseShowJudgeNameParts('иванов')
      expect(result).toEqual({
        last: 'иванов',
        first: '',
        middle: '',
        firstInitial: '',
        middleInitial: '',
      })
    })

    it('parses Russian [Given] [Patronymic] [Last] and [Given] [Last] orders', () => {
      const p1 = parseShowJudgeNameParts('екатерина васильевна сенашенко')
      expect(p1.last).toBe('сенашенко')
      expect(p1.first).toBe('екатерина')
      expect(p1.middle).toBe('васильевна')

      const p2 = parseShowJudgeNameParts('алексей белкин')
      expect(p2.last).toBe('белкин')
      expect(p2.first).toBe('алексей')

      const p3 = parseShowJudgeNameParts('lychkovskaya natalya')
      expect(p3.last).toBe('lychkovskaya')
      expect(p3.first).toBe('natalya')
    })
  })

  describe('showJudgeMergeKey', () => {
    it('creates merge key from full name', () => {
      const parts = parseShowJudgeNameParts('захарова галина петровна')
      expect(showJudgeMergeKey(parts)).toBe('захарова|г|п')
    })

    it('creates merge key from initials', () => {
      const parts = parseShowJudgeNameParts('захарова г п')
      expect(showJudgeMergeKey(parts)).toBe('захарова|г|п')
    })

    it('creates merge key without patronymic', () => {
      const parts = parseShowJudgeNameParts('белкин алексей')
      expect(showJudgeMergeKey(parts)).toBe('белкин|а|*')
    })
  })

  describe('deduplication scenarios', () => {
    it('merges different forms of Захарова', () => {
      const forms = ['ЗАХАРОВА ГАЛИНА ПЕТРОВНА', 'ЗАХАРОВА ГАЛИНА', 'Захарова Г.П.']
      const keys = forms.map((form) => showJudgeMergeKeyFromRaw(form))
      expect(keys[0]).toBe('захарова|г|п')
      expect(keys[1]).toBe('захарова|г|*')
      expect(keys[2]).toBe('захарова|г|п')
    })

    it('merges Гаврилова Яна and ГавриловаЯна', () => {
      const forms = ['ГАВРИЛОВА ЯНА АДОЛЬФОВНА', 'ГАВРИЛОВАЯНА АДОЛЬФОВНА']
      const keys = forms.map((form) => showJudgeMergeKeyFromRaw(form))
      expect(keys.every((key) => key === keys[0])).toBe(true)
      expect(keys[0]).toBe('гаврилова|я|а')
    })

    it('merges Белкин full and comma form', () => {
      const forms = ['БЕЛКИН АЛЕКСЕЙ СЕРГЕЕВИЧ', 'Белкин, Алексей']
      const keys = forms.map((form) => showJudgeMergeKeyFromRaw(form))
      expect(keys[0]).toBe('белкин|а|с')
      expect(keys[1]).toBe('белкин|а|*')
    })

    it('merges ё/е and typo variants to same key', () => {
      expect(showJudgeMergeKeyFromRaw('КРЕМНЕВ МИХАИЛ ЮРЬЕВИЧ')).toBe(
        showJudgeMergeKeyFromRaw('КРЕМНЁВ МИХАИЛ ЮРЬЕВИЧ'),
      )
      expect(showJudgeMergeKeyFromRaw('БЕЛКИ АЛЕКСЕЙ СЕРГЕЕВИЧ')).toBe(
        showJudgeMergeKeyFromRaw('БЕЛКИН АЛЕКСЕЙ СЕРГЕЕВИЧ'),
      )
      expect(showJudgeMergeKeyFromRaw('КИЧ CВЕТЛАНА НИКОЛАЕВНА')).toBe(
        showJudgeMergeKeyFromRaw('КИЧ СВЕТЛАНА НИКОЛАЕВНА'),
      )
    })

    it('merges Latin spelling variants', () => {
      expect(showJudgeMergeKeyFromRaw('Tatiana GRIGORENKO')).toBe(
        showJudgeMergeKeyFromRaw('Tatyana Grigorenko'),
      )
      expect(showJudgeMergeKeyFromRaw('Dmitrii TROFIMOV')).toBe(
        showJudgeMergeKeyFromRaw('Dmitry TROFIMOV'),
      )
      expect(showJudgeMergeKeyFromRaw('Dusan Paunovic - Serbia')).toBe(
        showJudgeMergeKeyFromRaw('Dusan Paunovic'),
      )
      // разные фамилии на Yulia — не сливать
      expect(showJudgeMergeKeyFromRaw('Yulia OVSYANNIKOVA')).not.toBe(
        showJudgeMergeKeyFromRaw('Yulia Olkova - Kazahstan'),
      )
      expect(showJudgeMergeKeyFromRaw('Natalia Sedykh')).not.toBe(
        showJudgeMergeKeyFromRaw('Nikolay Sedykh'),
      )
    })

    it('normalizes Latin name variants regardless of word order', () => {
      expect(showJudgeMergeKeyFromRaw('Alexey BELKIN')).toBe('belkin|alexey|*')
      expect(showJudgeMergeKeyFromRaw('Belkin Alexey')).toBe('belkin|alexey|*')

      expect(showJudgeMergeKeyFromRaw('Natalia Lychkovskaya')).toBe('lychkovskaya|natalya|*')
      expect(showJudgeMergeKeyFromRaw('Lychkovskaya Natalya')).toBe('lychkovskaya|natalya|*')

      expect(showJudgeMergeKeyFromRaw('Екатерина Васильевна Сенашенко')).toBe(
        showJudgeMergeKeyFromRaw('Сенашенко Екатерина Васильевна'),
      )
      expect(showJudgeMergeKeyFromRaw('Сергеевич Белкин Алексей')).toBe(
        showJudgeMergeKeyFromRaw('Белкин Алексей Сергеевич'),
      )
      expect(showJudgeMergeKeyFromRaw('Васильевна Сенашенко Екатерина')).toBe(
        showJudgeMergeKeyFromRaw('Сенашенко Екатерина Васильевна'),
      )
      expect(showJudgeMergeKeyFromRaw('Адольфовна Гаврилова Яна')).toBe(
        showJudgeMergeKeyFromRaw('Гаврилова Яна Адольфовна'),
      )
      expect(showJudgeMergeKeyFromRaw('Борисович Седых Николай')).toBe(
        showJudgeMergeKeyFromRaw('Седых Николай Борисович'),
      )
    })

    it('cleans leaked breed names and warning markers', () => {
      expect(showJudgeMergeKeyFromRaw('Американская акита Дудко Д')).toBe('дудко|д|*')
      expect(showJudgeMergeKeyFromRaw('Доберман Дудко Д')).toBe('дудко|д|*')
      expect(showJudgeMergeKeyFromRaw('Леонбергер Дудко Д')).toBe('дудко|д|*')
      expect(showJudgeMergeKeyFromRaw('Яна Гаврилова Внимание!!!')).toBe('гаврилова|я|*')
    })

    it('does not merge clearly different people', () => {
      expect(showJudgeMergeKeyFromRaw('Madina TEMIROVA')).not.toBe(
        showJudgeMergeKeyFromRaw('Marina TIKHOMIROVA'),
      )
      expect(showJudgeMergeKeyFromRaw('Nikola SMOLIC')).not.toBe(
        showJudgeMergeKeyFromRaw('Nikolay Sedykh'),
      )
    })
    it('handles inverted patronymic when given name or surname endings match', () => {
      expect(showJudgeMergeKeyFromRaw('Рашидовна Чайковская Флера')).toBe(
        showJudgeMergeKeyFromRaw('Чайковская Флера Рашидовна'),
      )
      expect(showJudgeMergeKeyFromRaw('Львовна Швец Ирина')).toBe(
        showJudgeMergeKeyFromRaw('Швец Ирина Львовна'),
      )
      expect(showJudgeMergeKeyFromRaw('Викторовна Галиаскарова Лариса')).toBe(
        showJudgeMergeKeyFromRaw('Галиаскарова Лариса Викторовна'),
      )
    })

    it('merges Given Last and Last Given in Latin names', () => {
      expect(showJudgeMergeKeyFromRaw('Juliya Olkova')).toBe(
        showJudgeMergeKeyFromRaw('Olkova Juliya'),
      )
      expect(showJudgeMergeKeyFromRaw('Sonia Kelveri-Philippou')).toBe(
        showJudgeMergeKeyFromRaw('Kelveri-Philippou Sonia'),
      )
      expect(showJudgeMergeKeyFromRaw('Nemanja Jovanovic')).toBe(
        showJudgeMergeKeyFromRaw('Jovanovic Nemanja'),
      )
    })

    it('cleans soft hyphens and trailing hyphen spaces', () => {
      expect(normalizeShowJudgeDisplayName('Крюкова Елена Валенти-новна')).toBe('крюкова елена валентиновна')
      expect(normalizeShowJudgeDisplayName('Agafonova- Tripoli Elena')).toBe('agafonova-tripoli elena')
      expect(normalizeShowJudgeDisplayName('– Жеребцова Алла Анатольевна 12 12 2021')).toBe('жеребцова алла анатольевна')
    })

    it('drops pure breed names and strips breed prefixes from judge names', () => {
      // Pure breeds and varieties -> empty string (dropped)
      expect(normalizeShowJudgeDisplayName('Миниатюрная Гладкошерстная')).toBe('')
      expect(normalizeShowJudgeDisplayName('Бишон Фризе')).toBe('')
      expect(normalizeShowJudgeDisplayName('Немецкая Овчарка')).toBe('')
      expect(normalizeShowJudgeDisplayName('Русский Черный Терьер')).toBe('')
      expect(normalizeShowJudgeDisplayName('Австралийская Овчарка')).toBe('')
      expect(normalizeShowJudgeDisplayName('Афганская Борзая')).toBe('')
      expect(normalizeShowJudgeDisplayName('Бельгийская Овчарка ЛПП')).toBe('')

      // Breed prefix attached to real judge -> clean judge name
      expect(normalizeShowJudgeDisplayName('Сибирский Хаски Патрина Марина')).toBe('патрина марина')
      expect(normalizeShowJudgeDisplayName('Бельгийский Гриффон Kazlauskaite R')).toBe('kazlauskaite r')
      expect(normalizeShowJudgeDisplayName('Французский Бульдог Wang Zhiwei Aidy')).toBe('wang zhiwei aidy')
      expect(normalizeShowJudgeDisplayName('Вест Хайленд Вайт Терьер Кузнецов Александр')).toBe('кузнецов александр')
    })

    it('cleans unclosed country parentheses and drops PDF tattoo/admin garbage', () => {
      expect(normalizeShowJudgeDisplayName('Fedorov Valentin(belarus')).toBe('fedorov valentin')
      expect(normalizeShowJudgeDisplayName('moravia 5130250')).toBe('')
      expect(normalizeShowJudgeDisplayName('еnе 5638 б оп')).toBe('')
      expect(normalizeShowJudgeDisplayName('рnа 3918 б оп')).toBe('')
      expect(normalizeShowJudgeDisplayName('юрьевич (измене но по решению вк от в')).toBe('')
    })
  })
})
