const MIN_BAR_PCT = 2;

const bars = [
  {
    code: "EN→RU",
    words: 2369400,
    left: { en: "English", cs: "angličtina", ru: "английский" },
    right: { en: "Russian", cs: "ruština", ru: "русский" },
    label: {
      en: "~2.4M words",
      cs: "cca 2,4 mil. slov",
      ru: "~2,4 млн слов",
    },
  },
  {
    code: "CS→UK",
    words: 364000,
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
    words: 321000,
    left: { en: "English", cs: "angličtina", ru: "английский" },
    right: { en: "Ukrainian", cs: "ukrajinština", ru: "украинский" },
    label: {
      en: "~320k words",
      cs: "~320 tis. slov",
      ru: "~320 тыс. слов",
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
    words: 53000,
    note: {
      en: "(editing)",
      cs: "(redakce)",
      ru: "(редактирование)",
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
    words: 50000,
    left: { en: "Russian", cs: "ruština", ru: "русский" },
    right: { en: "Czech", cs: "čeština", ru: "чешский" },
    label: {
      en: "up to ~50k words",
      cs: "až ~50 tis. slov",
      ru: "до ~50 тыс. слов",
    },
  },
  {
    code: "EN↔CS",
    words: 50000,
    arrow: "↔",
    left: { en: "English", cs: "angličtina", ru: "английский" },
    right: { en: "Czech", cs: "čeština", ru: "чешский" },
    label: {
      en: "up to ~50k words",
      cs: "až ~50 tis. slov",
      ru: "до ~50 тыс. слов",
    },
  },
];

const maxWords = Math.max(...bars.map((row) => row.words));

export default {
  bars: bars.map((row) => ({
    ...row,
    width: Math.max(MIN_BAR_PCT, Math.round((row.words / maxWords) * 1000) / 10),
  })),
};
