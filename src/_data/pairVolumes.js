const MIN_BAR_PCT = 2;

const bars = [
  {
    code: "EN→RU",
    words: 3000000,
    left: { en: "English", cs: "angličtina", ru: "английский" },
    right: { en: "Russian", cs: "ruština", ru: "русский" },
    label: {
      en: "~3M words",
      cs: "~3 mil. slov",
      ru: "~3 млн слов",
    },
  },
  {
    code: "CS→UK",
    words: 360000,
    left: { en: "Czech", cs: "čeština", ru: "чешский" },
    right: { en: "Ukrainian", cs: "ukrajinština", ru: "украинский" },
    label: {
      en: "~360k words",
      cs: "~360 tis. slov",
      ru: "~360 тыс. слов",
    },
  },
  {
    code: "EN→UK",
    words: 300000,
    left: { en: "English", cs: "angličtina", ru: "английский" },
    right: { en: "Ukrainian", cs: "ukrajinština", ru: "украинский" },
    label: {
      en: "~300k words",
      cs: "~300 tis. slov",
      ru: "~300 тыс. слов",
    },
  },
  {
    code: "CS→RU",
    words: 50000,
    left: { en: "Czech", cs: "čeština", ru: "чешский" },
    right: { en: "Russian", cs: "ruština", ru: "русский" },
    label: {
      en: "~50k words",
      cs: "~50 tis. slov",
      ru: "~50 тыс. слов",
    },
  },
  {
    code: "DE→RU/UK",
    words: 50000,
    note: {
      en: "(editing)",
      cs: "(redakce)",
      ru: "(редактура)",
    },
    left: { en: "German", cs: "němčina", ru: "немецкий" },
    right: {
      en: "Russian / Ukrainian",
      cs: "ruština / ukrajinština",
      ru: "русский / украинский",
    },
    label: {
      en: "~50k words",
      cs: "~50 tis. slov",
      ru: "~50 тыс. слов",
    },
  },
  {
    code: "RU→CS",
    words: 0,
    onRequest: true,
    left: { en: "Russian", cs: "ruština", ru: "русский" },
    right: { en: "Czech", cs: "čeština", ru: "чешский" },
    label: {
      en: "On request",
      cs: "Na vyžádání",
      ru: "По запросу",
    },
  },
  {
    code: "EN↔CS",
    words: 0,
    onRequest: true,
    arrow: "↔",
    left: { en: "English", cs: "angličtina", ru: "английский" },
    right: { en: "Czech", cs: "čeština", ru: "чешский" },
    label: {
      en: "On request",
      cs: "Na vyžádání",
      ru: "По запросу",
    },
  },
];

const maxWords = Math.max(...bars.map((row) => row.words), 1);

export default {
  bars: bars.map((row) => ({
    ...row,
    width: row.onRequest || row.words <= 0
      ? 0
      : Math.max(MIN_BAR_PCT, Math.round((row.words / maxWords) * 1000) / 10),
  })),
};
