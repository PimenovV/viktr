const nbsp = "\u00a0";

const terms = {
  quote: {
    title: { en: "Quote", cs: "Nabídka", ru: "Расчёт" },
    aliases: {
      en: ["Quote", "quote"],
      cs: ["Nabídka", "nabídka"],
      ru: ["Расчёт", "расчёт"],
    },
    definition: {
      en: "A price and a delivery date for your files, confirmed before work starts.",
      cs: "Cena a\u00a0termín dodání vašich souborů, potvrzené ještě před začátkem práce.",
      ru: "Цена и\u00a0срок сдачи ваших файлов, подтверждённые до начала работы.",
    },
  },
  tm: {
    title: { en: "TM", cs: "TM", ru: "TM" },
    aliases: {
      en: ["translation memory", "Translation memory", "TM"],
      cs: ["překladovou paměť", "překladové paměti", "překladová paměť", "TM"],
      ru: ["памяти переводов", "память переводов", "TM"],
    },
    definition: {
      en: "Translation memory: a database of your previously translated sentences, so repeated text is translated the same way. Repetitions and full matches from your translation memory are charged at a reduced rate.",
      cs: "Překladová paměť: databáze vašich dříve přeložených vět, takže opakovaný text se překládá stejně. Opakování a\u00a0plné shody z\u00a0překladové paměti účtuji sníženou sazbou.",
      ru: "Память переводов: база ранее переведённых фраз, поэтому повторяющийся текст переводится одинаково. Повторы и\u00a0полные совпадения из памяти переводов тарифицируются по сниженной ставке.",
    },
  },
  tb: {
    title: { en: "TB", cs: "TB", ru: "TB" },
    aliases: {
      en: ["termbase", "Termbase", "TB"],
      cs: ["terminologické databáze", "terminologickou databázi", "termbase", "TB"],
      ru: ["терминологическую базу", "терминологической базы", "терминологическая база", "терминобаза", "TB"],
    },
    definition: {
      en: "Termbase: your approved terms in each language, so the same part or process always has the same name.",
      cs: "Terminologická databáze: schválené názvy v\u00a0každém jazyce, aby stejný díl nebo postup měl vždy stejné jméno.",
      ru: "Терминологическая база: утверждённые названия на каждом языке, чтобы одна и\u00a0та же деталь или процесс всегда назывались одинаково.",
    },
  },
  glossary: {
    title: { en: "Glossary", cs: "Glosář", ru: "Глоссарий" },
    aliases: {
      en: ["glossaries", "glossary", "Glossary"],
      cs: ["glosáře", "glosář", "Glosář"],
      ru: ["глоссарии", "глоссарий", "Глоссарий"],
    },
    definition: {
      en: "Approved terms in both languages, agreed with you and used throughout the job.",
      cs: "Schválené termíny v\u00a0obou jazycích, odsouhlasené s\u00a0vámi a\u00a0používané v\u00a0celé zakázce.",
      ru: "Утверждённые термины на обоих языках, согласованные с\u00a0вами и\u00a0используемые во всём заказе.",
    },
  },
  cat: {
    title: { en: "CAT tool", cs: "CAT nástroj", ru: "CAT-инструмент" },
    aliases: {
      en: ["CAT tools", "CAT tool", "Trados Studio", "Phrase", "memoQ", "CAT"],
      cs: ["CAT nástroji", "CAT nástroje", "CAT nástroj", "Trados Studio", "Phrase", "memoQ", "CAT"],
      ru: [
        "CAT-системах",
        "CAT-системе",
        "CAT-система",
        "CAT-систем",
        "CAT-инструменте",
        "CAT-инструмент",
        "Trados Studio",
        "Phrase",
        "memoQ",
        "CAT",
      ],
    },
    definition: {
      en: "Computer-assisted translation software that keeps TM, termbase and file formatting in one place. Not machine translation.",
      cs: "Software pro počítačem podporovaný překlad, který drží TM, terminologickou databázi i\u00a0formátování souboru na jednom místě. Není to strojový překlad.",
      ru: "Программа автоматизированного перевода, в\u00a0которой рядом хранятся TM, терминологическая база и\u00a0форматирование файла. Это не машинный перевод.",
    },
    leads: {
      en: { "Trados Studio": "the CAT tool I use by default." },
      cs: { "Trados Studio": "CAT nástroj, který používám standardně." },
      ru: { "Trados Studio": "CAT-инструмент, которым я пользуюсь по умолчанию." },
    },
  },
  qa: {
    title: { en: "QA", cs: "QA", ru: "QA" },
    aliases: {
      en: ["quality assurance", "QA"],
      cs: ["QA"],
      ru: ["QA-проверки", "QA-проверк", "QA"],
    },
    definition: {
      en: "A list of automated check results (terms, numbers, tags, consistency) and how each was resolved.",
      cs: "Seznam výsledků automatických kontrol (termíny, čísla, tagy, konzistence) a\u00a0jak se každá položka vyřešila.",
      ru: "Список результатов автоматических проверок (термины, числа, теги, единообразие) и\u00a0как была снята каждая из них.",
    },
  },
  sop: {
    title: { en: "SOP", cs: "SOP", ru: "SOP" },
    aliases: {
      en: ["standard operating procedures", "standard operating procedure", "SOPs", "SOP"],
      cs: ["standardních operačních postupech", "standardní operační postupy", "SOP"],
      ru: ["стандартных операционных процедурах", "стандартные операционные процедуры", "SOP"],
    },
    definition: {
      en: "Standard operating procedure: a step-by-step instruction for a repeated task on the shop floor or in a plant.",
      cs: "Standardní operační postup: krok za krokem, jak opakovaně provést úkol ve výrobě nebo v\u00a0provozu.",
      ru: "Стандартная операционная процедура: пошаговая инструкция для повторяющейся задачи в\u00a0цехе или на производстве.",
    },
  },
  ppe: {
    title: { en: "PPE", cs: "OOPP", ru: "СИЗ" },
    aliases: {
      en: ["personal protective equipment", "PPE"],
      cs: ["osobní ochranné pracovní prostředky", "OOPP", "PPE"],
      ru: ["средства индивидуальной защиты", "СИЗ"],
    },
    definition: {
      en: "Personal protective equipment: helmets, gloves, goggles and other gear named in safety instructions.",
      cs: "Osobní ochranné pracovní prostředky: přilby, rukavice, brýle a další výstroj uvedená v\u00a0bezpečnostních pokynech.",
      ru: "Средства индивидуальной защиты: каски, перчатки, очки и другая экипировка из инструкций по технике безопасности.",
    },
  },
  bom: {
    title: { en: "BOM", cs: "Kusovník", ru: "BOM" },
    aliases: {
      en: ["parts lists (BOMs)", "bill of materials", "BOMs", "BOM"],
      cs: ["kusovníky", "kusovník", "BOM"],
      ru: ["ведомости материалов (BOM)", "ведомости материалов", "ведомость материалов", "BOM"],
    },
    definition: {
      en: "Bill of materials: a parts list for an assembly, with names, numbers and quantities that must stay consistent.",
      cs: "Kusovník: seznam dílů sestavy s názvy, čísly a množstvím, které musejí zůstat jednotné.",
      ru: "Ведомость материалов (BOM): перечень деталей сборки с названиями, номерами и количеством, которые должны оставаться едиными.",
    },
  },
  lqa: {
    title: { en: "LQA", cs: "LQA", ru: "LQA" },
    aliases: {
      en: ["LQA (linguistic quality assessment)", "Linguistic quality assessment", "linguistic quality assessment", "LQA"],
      cs: ["LQA (hodnocení kvality překladu)", "jazykové hodnocení kvality", "Jazykové hodnocení kvality", "LQA"],
      ru: ["LQA (оценка качества перевода)", "Лингвистическая оценка качества", "лингвистическая оценка качества", "LQA"],
    },
    definition: {
      en: "Linguistic quality assessment: a second linguist reviews a sample and scores errors by type and severity.",
      cs: "Jazykové hodnocení kvality: druhý lingvista zkontroluje vzorek a\u00a0ohodnotí chyby podle typu a\u00a0závažnosti.",
      ru: "Лингвистическая оценка качества: второй лингвист проверяет выборку и\u00a0оценивает ошибки по типу и\u00a0серьёзности.",
    },
  },
  "dqf-mqm": {
    title: { en: "DQF-MQM", cs: "DQF-MQM", ru: "DQF-MQM" },
    aliases: {
      en: ["DQF-MQM"],
      cs: ["DQF-MQM"],
      ru: ["DQF-MQM"],
    },
    definition: {
      en: "An industry-standard scheme for classifying and scoring translation errors.",
      cs: "Oborový standard, podle kterého se třídí a\u00a0bodují chyby v\u00a0překladu.",
      ru: "Отраслевой стандарт классификации и\u00a0оценки ошибок перевода.",
    },
  },
  tags: {
    title: { en: "Tags", cs: "Tagy", ru: "Теги" },
    aliases: {
      en: ["tags", "Tags"],
      cs: ["tagy", "Tagy"],
      ru: ["теги", "тегов", "Теги"],
    },
    definition: {
      en: "Hidden formatting markers in the file (bold, links, fields) that must stay in place so the layout works.",
      cs: "Skryté značky formátování v\u00a0souboru (tučné písmo, odkazy, pole), které musí zůstat na místě, aby sazba fungovala.",
      ru: "Скрытые маркеры форматирования в\u00a0файле (полужирный, ссылки, поля), которые нужно сохранить, чтобы вёрстка не сломалась.",
    },
  },
  locale: {
    title: { en: "Locale", cs: "Locale", ru: "Locale" },
    aliases: {
      en: ["localisation", "localization", "locale", "Locale"],
      cs: ["locale", "lokalizaci", "lokalizace"],
      ru: ["локализации", "локализация", "locale"],
    },
    definition: {
      en: "Adapting dates, numbers, units and other conventions so the document reads as if written for that country.",
      cs: "Úprava dat, čísel, jednotek a\u00a0dalších zvyklostí, aby dokument působil, jako by byl psaný pro danou zemi.",
      ru: "Приведение дат, чисел, единиц и\u00a0других норм к\u00a0привычкам страны, для которой предназначен документ.",
    },
  },
  "style-guide": {
    title: { en: "Style guide", cs: "Stylová příručka", ru: "Руководство по стилю" },
    aliases: {
      en: ["style guides", "style guide"],
      cs: ["stylové příručky", "stylovou příručku", "stylová příručka"],
      ru: ["руководства по стилю", "руководств по стилю", "руководство по стилю"],
    },
    definition: {
      en: "Your rules for tone, spelling and wording, so the translation matches how you already write.",
      cs: "Vaše pravidla tónu, pravopisu a\u00a0formulací, aby překlad seděl k\u00a0textům, které už používáte.",
      ru: "Ваши правила тона, орфографии и\u00a0формулировок, чтобы перевод совпадал с\u00a0тем, как вы уже пишете.",
    },
  },
  mtpe: {
    title: { en: "MTPE", cs: "MTPE", ru: "MTPE" },
    aliases: {
      en: ["post-editing", "postediting", "MTPE"],
      cs: ["post-editing", "postediting", "MTPE"],
      ru: ["постредактирование", "MTPE"],
    },
    definition: {
      en: "Post-editing: a translator corrects machine-translated text so it is accurate and readable. Not the same as translating from scratch.",
      cs: "Post-editing: překladatel opraví strojový překlad, aby byl přesný a\u00a0čitelný. Není to totéž jako překlad od nuly.",
      ru: "Постредактирование: переводчик правит машинный перевод, чтобы текст был точным и\u00a0читаемым. Это не перевод с\u00a0нуля.",
    },
  },
  proofreading: {
    title: { en: "Proofreading", cs: "Korektura", ru: "Вычитка" },
    aliases: {
      en: ["proofreading", "proofread"],
      cs: ["korekturu", "korektura"],
      ru: ["вычитку", "вычитка"],
    },
    definition: {
      en: "Reading the translation against the source to catch mistakes before automated checks and delivery.",
      cs: "Čtení překladu proti zdroji, aby se chyby zachytily ještě před automatickými kontrolami a\u00a0odevzdáním.",
      ru: "Сверка перевода с\u00a0оригиналом, чтобы ошибки нашлись до автоматических проверок и\u00a0сдачи.",
    },
  },
  review: {
    title: { en: "Review", cs: "Revize", ru: "Редактура" },
    aliases: {
      en: ["second review", "Review notes"],
      cs: ["Poznámky z\u00a0revize", "druhá revize"],
      ru: ["Замечания редактора"],
    },
    definition: {
      en: "A second look at the translation, usually by another linguist, to catch what the first pass missed.",
      cs: "Druhý pohled na překlad, obvykle jiným lingvistou, aby se zachytilo, co uniklo v\u00a0prvním kole.",
      ru: "Повторный просмотр перевода, обычно другим лингвистом, чтобы поймать то, что упустил первый проход.",
    },
  },
  "peer-review": {
    title: { en: "Peer review", cs: "Revize druhým lingvistou", ru: "Редактура вторым лингвистом" },
    aliases: {
      en: ["Peer review", "peer review", "second linguist"],
      cs: ["Revize druhým lingvistou", "Druhý lingvista"],
      ru: ["Редактура вторым лингвистом", "Второй лингвист"],
    },
    definition: {
      en: "A second qualified translator checks the translation against the source and suggests corrections.",
      cs: "Druhý kvalifikovaný překladatel zkontroluje překlad proti zdroji a\u00a0navrhne opravy.",
      ru: "Второй квалифицированный переводчик сверяет перевод с\u00a0оригиналом и\u00a0предлагает правки.",
    },
  },
  dtp: {
    title: { en: "DTP / layout check", cs: "Kontrola sazby", ru: "Проверка вёрстки" },
    aliases: {
      en: ["layout check", "Final format", "DTP", "layout"],
      cs: ["Finální formát", "sazba", "rozvržení", "DTP"],
      ru: ["Итоговый формат", "вёрстку", "вёрстки", "вёрстка", "DTP"],
    },
    definition: {
      en: "Exporting the translation into the original file and checking that the page still looks right: fonts, line breaks, dates and units.",
      cs: "Export překladu do původního souboru a\u00a0kontrola, že stránka vypadá správně: písma, zalomení, data a\u00a0jednotky.",
      ru: "Экспорт перевода в\u00a0исходный файл и\u00a0проверка, что страница выглядит правильно: шрифты, переносы, даты и\u00a0единицы.",
    },
  },
  bilingual: {
    title: { en: "Bilingual file", cs: "Bilingální soubor", ru: "Двуязычный файл" },
    aliases: {
      en: ["bilingual file", "Bilingual file", "bilingual"],
      cs: ["bilingálního souboru", "bilingální soubor", "Bilingální soubor", "Dvojjazyčné"],
      ru: ["двуязычный файл", "Двуязычный файл", "Двуязычные"],
    },
    definition: {
      en: "Source and translation side by side, segment by segment (e.g. SDLXLIFF/XLIFF), for review or import into your tools.",
      cs: `Zdroj a${nbsp}překlad vedle sebe, segment po segmentu (např. SDLXLIFF/XLIFF), k${nbsp}revizi nebo importu do vašich nástrojů.`,
      ru: `Оригинал и${nbsp}перевод рядом, сегмент за сегментом (например SDLXLIFF/XLIFF), для проверки или импорта в${nbsp}ваши инструменты.`,
    },
  },
  "review-lqa": {
    auto: false,
    title: { en: "Review notes or LQA score", cs: "Poznámky z\u00a0revize nebo skóre LQA", ru: "Замечания редактора или оценка LQA" },
    aliases: { en: [], cs: [], ru: [] },
    definition: {
      en: "Reviewer’s corrections and comments, or a scored LQA report with error categories (DQF-MQM).",
      cs: "Opravy a\u00a0komentáře recenzenta, nebo bodovaná zpráva LQA s\u00a0kategoriemi chyb (DQF-MQM).",
      ru: "Правки и\u00a0комментарии редактора или балльный отчёт LQA с\u00a0категориями ошибок (DQF-MQM).",
    },
  },
  "formatted-files": {
    auto: false,
    title: { en: "Formatted final files", cs: "Hotové formátované soubory", ru: "Готовые свёрстанные файлы" },
    aliases: { en: [], cs: [], ru: [] },
    definition: {
      en: "The translation in the original format (Word, Excel, PowerPoint, PDF, IDML and others). IDML is handled as text only.",
      cs: "Překlad v\u00a0původním formátu (Word, Excel, PowerPoint, PDF, IDML a\u00a0další). IDML zpracovávám jen jako text.",
      ru: "Перевод в\u00a0исходном формате (Word, Excel, PowerPoint, PDF, IDML и\u00a0др.). IDML обрабатываю только как текст.",
    },
  },
  "files-tm": {
    auto: false,
    title: { en: "Final files + updated TM", cs: "Finální soubory + aktualizovaná TM", ru: "Итоговые файлы + обновлённая TM" },
    aliases: { en: [], cs: [], ru: [] },
    definition: {
      en: "Your finished files plus the translation memory updated with this job, for consistency and lower cost next time.",
      cs: "Hotové soubory plus překladová paměť aktualizovaná o\u00a0tuto zakázku, pro jednotnost a\u00a0nižší cenu příště.",
      ru: "Готовые файлы плюс память переводов, обновлённая этим заказом, для единообразия и\u00a0меньшей цены в\u00a0следующий раз.",
    },
  },
  "corrected-pack": {
    auto: false,
    title: { en: "Corrected files, TM and TB", cs: "Opravené soubory, TM a\u00a0TB", ru: "Исправленные файлы, TM и\u00a0TB" },
    aliases: { en: [], cs: [], ru: [] },
    definition: {
      en: "After your feedback: updated bilingual file, final files, translation memory and termbase, all in sync.",
      cs: "Po vaší zpětné vazbě: aktualizovaný bilingální soubor, finální soubory, překladová paměť a\u00a0terminologická databáze, vše v\u00a0souladu.",
      ru: "После вашей обратной связи: обновлённые двуязычный файл, итоговые файлы, память переводов и\u00a0терминологическая база, всё согласовано.",
    },
  },
  docx: {
    auto: false,
    title: { en: "DOCX", cs: "DOCX", ru: "DOCX" },
    aliases: { en: ["DOCX"], cs: ["DOCX"], ru: ["DOCX"] },
    definition: {
      en: "Microsoft Word document: manuals, procedures, reports. Formatting and tracked changes are kept.",
      cs: "Dokument Microsoft Word: manuály, postupy, zprávy. Formátování i sledované změny zůstanou.",
      ru: "Документ Microsoft Word: руководства, процедуры, отчёты. Форматирование и исправления сохраняются.",
    },
  },
  xlsx: {
    auto: false,
    title: { en: "XLSX", cs: "XLSX", ru: "XLSX" },
    aliases: { en: ["XLSX"], cs: ["XLSX"], ru: ["XLSX"] },
    definition: {
      en: "Microsoft Excel workbook: part lists, specifications, interface text. Only the text cells are translated; formulas stay intact.",
      cs: "Sešit Microsoft Excel: kusovníky, specifikace, texty rozhraní. Překládají se jen textové buňky; vzorce zůstanou.",
      ru: "Книга Microsoft Excel: спецификации, перечни деталей, строки интерфейса. Переводятся только текстовые ячейки; формулы не трогаются.",
    },
  },
  pptx: {
    auto: false,
    title: { en: "PPTX", cs: "PPTX", ru: "PPTX" },
    aliases: { en: ["PPTX"], cs: ["PPTX"], ru: ["PPTX"] },
    definition: {
      en: "Microsoft PowerPoint presentation: training and sales slides, translated with layout and notes.",
      cs: "Prezentace Microsoft PowerPoint: školení a prodejní prezentace; překládá se i rozvržení a poznámky.",
      ru: "Презентация Microsoft PowerPoint: учебные и коммерческие презентации; переводятся и слайды, и заметки докладчика.",
    },
  },
  pdf: {
    auto: false,
    title: { en: "PDF", cs: "PDF", ru: "PDF" },
    aliases: { en: ["PDF"], cs: ["PDF"], ru: ["PDF"] },
    definition: {
      en: "Portable document. Editable PDFs are converted for the CAT tool; scanned PDFs need text recognition (OCR) first. If you can, send the source file instead.",
      cs: "Přenosný dokument. Upravitelné PDF se pro CAT nástroj převedou; naskenované PDF nejdřív potřebují rozpoznání textu (OCR), ideálně pošlete zdrojový soubor.",
      ru: "Переносимый документ. Редактируемые PDF конвертируются для CAT-инструмента; сканы сначала нужно распознать (OCR), лучше прислать исходный файл.",
    },
  },
  xml: {
    auto: false,
    title: { en: "XML", cs: "XML", ru: "XML" },
    aliases: { en: ["XML"], cs: ["XML"], ru: ["XML"] },
    definition: {
      en: "Structured data from software or documentation systems (e.g. DITA). Only the text is translated; tags and structure stay valid.",
      cs: "Strukturovaná data ze softwaru nebo dokumentačních systémů (např. DITA). Překládá se jen text; tagy a struktura zůstanou platné.",
      ru: "Структурированные данные из ПО или систем документации (например DITA). Переводится только текст; теги и структура остаются корректными.",
    },
  },
  xliff: {
    auto: false,
    title: { en: "XLIFF", cs: "XLIFF", ru: "XLIFF" },
    aliases: { en: ["XLIFF", "SDLXLIFF", "MQXLIFF"], cs: ["XLIFF", "SDLXLIFF", "MQXLIFF"], ru: ["XLIFF", "SDLXLIFF", "MQXLIFF"] },
    definition: {
      en: "Standard bilingual exchange format for translation tools (also SDLXLIFF, MQXLIFF). Ready to import back into your system.",
      cs: "Standardní dvojjazyčný výměnný formát pro překladové nástroje (také SDLXLIFF, MQXLIFF). Připravený k importu zpět do vašeho systému.",
      ru: "Стандартный двуязычный формат обмена для переводческих инструментов (также SDLXLIFF, MQXLIFF). Его можно сразу импортировать обратно в вашу систему.",
    },
  },
  html: {
    auto: false,
    title: { en: "HTML", cs: "HTML", ru: "HTML" },
    aliases: { en: ["HTML"], cs: ["HTML"], ru: ["HTML"] },
    definition: {
      en: "Web pages and help files. Text is translated, code and links are kept.",
      cs: "Webové stránky a nápověda. Text se přeloží, kód a odkazy zůstanou.",
      ru: "Веб-страницы и файлы справки. Текст переводится, код и ссылки сохраняются.",
    },
  },
  csv: {
    auto: false,
    title: { en: "CSV", cs: "CSV", ru: "CSV" },
    aliases: { en: ["CSV"], cs: ["CSV"], ru: ["CSV"] },
    definition: {
      en: "Plain table with comma-separated values, often software strings or data exports. Encoding and column structure are preserved.",
      cs: "Prostá tabulka s hodnotami oddělenými čárkou, často texty softwaru nebo datové exporty. Kódování i struktura sloupců zůstanou.",
      ru: "Простая таблица со значениями через запятую, часто строки ПО или выгрузки данных. Кодировка и структура столбцов сохраняются.",
    },
  },
};

export default terms;
