import type { Entry, TranslationKey } from './en.ts';

/** Тексти тут — оригінальні: англійська була перекладом з української, не навпаки. */
export const uk: Record<TranslationKey, Entry> = {
  // --- Загальне ---
  'app.name': 'synth.veiag',
  'app.loading': 'Завантаження…',
  'common.cancel': 'Скасувати',
  'common.delete': 'Видалити',
  'common.reset': 'Скинути',

  // --- Банери верхнього рівня ---
  'banner.midiUnsupported':
    'Web MIDI підтримують лише Chrome і Edge. Тут можна дивитись і слухати трек, але підключити клавіатуру не вийде.',
  'banner.midiDenied':
    'Браузер не дав доступ до MIDI. Дозволь його в налаштуваннях сайту.',

  // --- Бібліотека ---
  'library.search': 'Пошук',
  'library.addMidi': 'Додати .mid',
  'library.dropZone': 'Перетягни сюди .mid файли',
  'library.emptyTitle': 'Нічого не знайдено',
  'library.emptyLibrary': 'Бібліотека порожня — додай перший .mid файл.',
  'library.emptyQuery': 'Спробуй інший запит або скинь пошук.',
  'library.demoBadge': 'демо',
  'library.deleteTitle': 'Видалити трек?',
  'library.deleteDescription':
    '«{title}» зникне з бібліотеки разом із розділенням рук, збереженими секціями та історією проходів. Файл доведеться завантажити заново.',
  'library.deleteAria': 'Видалити {title}',
  'library.export': 'Експорт бібліотеки',
  'library.import': 'Імпорт',

  // --- Плеєр: шапка ---
  'player.library': 'Бібліотека',
  'player.untitled': 'Без назви',
  'player.modePractice': 'Практика',
  'player.modePlay': 'Гра',
  'player.samples': 'Семпли {percent}%',
  'player.midiNotConnected': 'MIDI не підключено',
  'player.shortcuts': 'Гарячі клавіші',
  'player.staff': 'Нотний стан',
  'staff.loading': 'Завантаження нотації…',

  // --- Легенда на полотні ---
  'legend.hide': 'Сховати підказку (можна повернути в Налаштуваннях)',
  'legend.hideAria': 'Сховати підказку',
  'legend.rightHand': 'Права рука',
  'legend.leftHand': 'Ліва рука',
  'legend.backing': 'Грає програма (пасивна рука)',
  'legend.unsure': 'Рука під питанням — клікни, щоб змінити',
  'legend.hidden': 'Вимкнена (середня кнопка миші)',
  'legend.waiting': 'Зараз чекаю на цю ноту',
  'legend.folded': 'Перенесена в іншу октаву',
  'legend.missed': 'Промах — нота проїхала',
  'legend.noMidi': 'MIDI не підключено — промахи не рахуються',

  // --- Транспорт ---
  'transport.play': 'Грати',
  'transport.pause': 'Пауза',
  'transport.space': 'Пробіл',
  'transport.toStart': 'На початок',
  'transport.toStartTooltip': 'На початок (Home)',
  'transport.speed': 'Швидкість',
  'transport.noLoop': 'Лупа немає',
  'transport.loopLabel': 'Такти {from}–{to} · прохід {pass}',
  'transport.loopDisabledSuffix': ' (вимкнено)',
  'transport.metronome': 'Метроном',
  'transport.accuracy': 'Точність {percent}%',
  'transport.accuracyPracticeTooltip':
    'Акорди, взяті з першої спроби. Клікни — буде історія',
  'transport.accuracyPlayTooltip':
    'Ноти, які ти встиг зіграти. Клікни — буде історія',
  'transport.pedal': 'Педаль',
  'transport.waiting': 'Чекаю ноту',
  'transport.tracks': 'Доріжки',
  'transport.hands': 'Руки',
  'transport.settings': 'Налаштування',
  'hands.both': 'Обидві',
  'hands.right': 'Права',
  'hands.left': 'Ліва',

  // --- Панель (оболонка) ---
  'panel.close': 'Закрити панель',

  // --- Панель «Руки» ---
  'handsPanel.title': 'Руки',
  'handsPanel.hint':
    'Клік по ноті на полотні перекидає її в іншу руку, середня кнопка — вимикає ноту зовсім. Пунктир — алгоритм не впевнений, варто перевірити.',
  'handsPanel.statLeft': 'Ліва',
  'handsPanel.statRight': 'Права',
  'handsPanel.statUnsure': 'Під питанням',
  'handsPanel.nextUnsure': 'До наступного сумнівного місця',
  'handsPanel.hiddenCount': 'Вимкнено нот: {count}',
  'handsPanel.showAll': 'Повернути всі',
  'handsPanel.inLoop': 'У межах лупа',
  'handsPanel.inBar': 'У поточному такті',
  'handsPanel.allLeft': 'Усе в ліву',
  'handsPanel.allRight': 'Усе в праву',
  'handsPanel.swap': 'Помінятись руками',
  'handsPanel.auto': 'Скинути до авто',
  'handsPanel.tracksHintBefore': 'Якщо доріжка у файлі і є рука — задай це в ',
  'handsPanel.tracksHintLink': '«Доріжки»',
  'handsPanel.tracksHintAfter': ': там вибір точніший за будь-який алгоритм.',
  'handsPanel.resetTitle': 'Скинути всі оверрайди?',
  'handsPanel.resetDescription':
    'Усі ручні виправлення рук у цьому треку зникнуть, і руки перерахуються алгоритмом. Скасувати це не вийде.',
  'handsPanel.resetConfirm': 'Скинути',
  'handsPanel.resetButton': 'Скинути всі оверрайди треку',

  // --- Панель «Луп» ---
  'loop.title': 'Луп',
  'loop.hintDrag':
    'Найшвидше — протягнути по таймлайну, як виділяють текст. Або ',
  'loop.hintSetBar': ' — залупити поточний такт, ',
  'loop.hintExpand': ' — розширити.',
  'loop.barFrom': 'Такт від',
  'loop.barTo': 'до',
  'loop.apply': 'Залупити',
  'loop.enable': 'Увімкнути',
  'loop.disable': 'Вимкнути',
  'loop.clear': 'Зняти луп',
  'loop.behavior': 'Поведінка',
  'loop.autoSpeedUp': 'Прискорювати на 5% після чистих проходів',
  'loop.cleanPasses': 'Чистих проходів до прискорення',
  'loop.pause': 'Пауза між проходами',
  'loop.sections': 'Секції',
  'loop.sectionName': 'Назва секції',
  'loop.saveSection': 'Зберегти секцію',
  'loop.defaultSectionName': 'Такти {from}–{to}',
  'loop.empty': 'Поки порожньо.',
  'loop.deleteSectionTitle': 'Видалити секцію?',
  'loop.deleteSectionDescription':
    '«{name}» зникне зі списку. Межі лупа й темп доведеться задати заново.',
  'loop.deleteSectionAria': 'Видалити секцію {name}',
  'loop.sectionBest': 'Твій найкращий прохід по цій секції',

  // --- Панель «Прогрес» ---
  'progress.title': 'Прогрес',
  'progress.current': 'Поточна спроба',
  'progress.statClean': 'Чисто',
  'progress.statStumbled': 'З помилкою',
  'progress.statWrong': 'Зайві',
  'progress.statHit': 'Зіграно',
  'progress.statMissed': 'Пропущено',
  'progress.hintPractice':
    'У режимі практики нота не може проїхати повз — тому оцінка це частка акордів, узятих з першої спроби й без зайвих клавіш.',
  'progress.hintPlay':
    'У режимі «Гра» трек не чекає, тож оцінка — частка нот, які ти встиг зіграти вчасно.',
  'progress.noMidi':
    'Проходи записуються лише з під’єднаною MIDI-клавіатурою: дивитись, як трек грає сам, — не спроба.',
  'progress.history': 'Історія',
  'progress.empty':
    'Проходів ще не було. Прохід записується, коли луп замикає коло, коли закінчився трек або коли ти ставиш паузу після гри.',
  'progress.bestOf': {
    one: 'найкращий із {count} проходу',
    few: 'найкращий із {count} проходів',
    many: 'найкращий із {count} проходів',
    other: 'найкращий із {count} проходів',
  },
  'progress.passTooltip': '{percent}% · такти {from}–{to} · {speed}%',
  'progress.problems': 'Проблемні місця',
  'progress.problemsHint':
    'Такти, де ти помилявся найчастіше за останні проходи. Клікни — поставиться луп.',
  'progress.bar': 'Такт {bar}',
  'progress.clear': 'Очистити історію цього треку',
  'progress.clearTitle': 'Очистити історію?',
  'progress.clearDescription':
    'Усі записані проходи по цьому треку зникнуть разом із картою проблемних місць. Це не можна скасувати.',

  // --- Підсумок проходу ---
  'pass.title': 'Спроба · такти {from}–{to}',
  'pass.titleLoop': 'Коло · такти {from}–{to}',
  'pass.dismiss': 'Сховати підсумок',
  'pass.record': 'рекорд',
  'pass.summaryPractice': '{clean} з {total} акордів чисто · {wrong} зайвих нот',
  'pass.summaryPlay': '{hit} з {total} нот · {wrong} зайвих',
  'pass.loopWorst': {
    one: 'Залупити такт {bar} — {count} помилка',
    few: 'Залупити такт {bar} — {count} помилки',
    many: 'Залупити такт {bar} — {count} помилок',
    other: 'Залупити такт {bar} — {count} помилок',
  },

  // --- Панель «Доріжки» ---
  'tracks.title': 'Доріжки файлу',
  'tracks.rolePlay': 'Граю',
  'tracks.roleLeft': 'Ліва',
  'tracks.roleRight': 'Права',
  'tracks.roleBacking': 'Фон',
  'tracks.roleOff': 'Вимк.',
  'tracks.hint':
    '«Граю» — партія, яку відпрацьовуєш (руки визначить алгоритм). «Ліва»/«Права» — коли доріжка і є рука. «Фон» — звучить, але грати не треба. Натисни ▶, щоб послухати доріжку окремо.',
  'tracks.noneSelected':
    'Жодної доріжки не вибрано для гри — на полотні буде порожньо.',
  'tracks.stop': 'Зупинити',
  'tracks.preview': 'Послухати цю доріжку окремо',
  'tracks.noteCount': {
    one: '{count} нота',
    few: '{count} ноти',
    many: '{count} нот',
    other: '{count} ноти',
  },
  'tracks.channel': 'кан. {channel}',
  'tracks.drums': 'Ударні — фортепіанний семплер їх не відтворює',
  'tracks.emptyTracks': {
    one: 'Ще {count} порожня доріжка — прихована.',
    few: 'Ще {count} порожні доріжки — приховані.',
    many: 'Ще {count} порожніх доріжок — приховані.',
    other: 'Ще {count} порожньої доріжки — приховані.',
  },
  'tracks.trackName': 'Доріжка {index}',

  // --- Ролі доріжок (використовуються і поза React) ---
  'role.off': 'Вимкнено',
  'role.backing': 'Фон',
  'role.auto': 'Граю (авто)',
  'role.left': 'Ліва рука',
  'role.right': 'Права рука',

  // --- Діапазон клавіатури ---
  'range.keyboardTitle': 'Клавіатура на екрані',
  'range.song': 'Під трек',
  'range.device': 'Мій інструмент',
  'range.full': 'Усі 88',
  'range.calibrateFirst': 'Спершу відкалібруй діапазон',
  'range.hintSong':
    'Показує лише октави, задіяні в треку. Клавіші ширші, але діапазон стрибає від треку до треку.',
  'range.hintDevice': 'Твій інструмент: {range}',
  'range.hintFull': 'Повний рояль A0–C8, 88 клавіш. Діапазон однаковий завжди.',
  'range.recalibrate': 'Відкалібрувати заново',
  'range.calibrate': 'Відкалібрувати під мою клавіатуру',
  'range.pressLowest': 'Натисни найнижчу клавішу на своєму інструменті',
  'range.pressHighest': 'Тепер найвищу',
  'range.lowest': 'Найнижча: {note}',
  'range.noDeviceWarning':
    'MIDI-пристрій не вибрано — калібрування не побачить натискань.',
  'range.forget': 'Забути діапазон інструмента',
  'range.describe': '{range} · {keys} ({white})',
  'range.keyCount': {
    one: '{count} клавіша',
    few: '{count} клавіші',
    many: '{count} клавіш',
    other: '{count} клавіші',
  },
  'range.whiteCount': '{count} білих',
  'range.outTitle': 'Ноти поза діапазоном',
  'range.allFits': 'Уся партія влазить у твій інструмент.',
  'range.outCount': {
    one: '{count} нота партії не влазить у твій діапазон.',
    few: '{count} ноти партії не влазять у твій діапазон.',
    many: '{count} нот партії не влазить у твій діапазон.',
    other: '{count} ноти партії не влазить у твій діапазон.',
  },
  'range.outBacking': 'Грає програма',
  'range.outFold': 'Перенести в октаву',
  'range.outKeep': 'Лишити як є',
  'range.hintBacking':
    'Такі ноти звучать, але грати їх не треба — музика лишається цілою.',
  'range.hintFold':
    'Ноти переносяться на октаву вгору чи вниз: граєш усе сам, тональність та сама, змінюється регістр.',
  'range.hintKeep':
    'Ноти лишаються як у файлі. Чекати на них програма все одно не буде — інакше це глухий кут.',
  'range.keepWarning':
    'При клавіатурі «Мій інструмент» цих нот не буде видно взагалі — для них немає клавіші на екрані.',
  'range.notApplied': 'Діапазон ще не застосовано — перевідкрий трек.',

  // --- Налаштування ---
  'settings.title': 'Налаштування',
  'settings.language': 'Мова',
  'settings.midiDevice': 'MIDI-пристрій',
  'settings.midiWarning':
    'Web MIDI працює лише в Chrome / Edge. У Firefox і Safari підключити клавіатуру не вийде.',
  'settings.noDevice': '— не вибрано —',
  'settings.inputLatency': 'Компенсація затримки вводу',
  'settings.outputLatency': 'Вихідна затримка звукової карти: {value} мс',
  'settings.sound': 'Звук',
  'settings.trackVolume': 'Трек',
  'settings.userVolume': 'Твоя гра',
  'settings.metronomeVolume': 'Метроном',
  'settings.soundActiveHands': 'Озвучувати й ті руки, які граєш сам',
  'settings.metronomeSection': 'Метроном і відлік',
  'settings.metronomeOff': 'Без звуку',
  'settings.metronomeCountin': 'Тільки відлік',
  'settings.metronomeAlways': 'Завжди',
  'settings.countIn': 'Відлік перед стартом',
  'settings.countIn0': 'вимкнено',
  'settings.countIn1': '1 такт',
  'settings.countIn2': '2 такти',
  'settings.countInHint':
    '«Вимкнено» — відтворення стартує одразу. «Без звуку» глушить і метроном, і відлік, лишаючи тільки цифри на полотні.',
  'settings.appearance': 'Вигляд',
  'settings.lookAhead': 'Видно наперед',
  'settings.direction': 'Напрямок',
  'settings.directionDown': 'згори вниз',
  'settings.directionUp': 'знизу вгору',
  'settings.noteLabels': 'Назви нот на блоках',
  'settings.noteLabelsOff': 'вимкнено',
  'settings.noteLabelsLetters': 'тільки букви',
  'settings.noteLabelsOctave': 'букви з октавою',
  'settings.showChords': 'Назви акордів над лінією удару',
  'settings.showLegend': 'Підказка про кольори на полотні',
  'settings.showStaff': 'Нотний стан над полотном',
  'settings.showStaffHint':
    'Тривалості квантуються в шістнадцяті, тож нотація живо зіграного MIDI — наближення до того, як це записано, а не копія.',
  'settings.practice': 'Практика',
  'settings.chordHoldAll': 'Акорд весь разом',
  'settings.chordGrace': 'Можна арпеджо',
  'settings.chordHoldAllHint':
    'Усі ноти акорду мають бути затиснуті одночасно. Повторна нота вимагає відпустити клавішу й натиснути заново.',
  'settings.chordGraceHint':
    'Ноти акорду зараховуються, якщо взяті протягом 150 мс, навіть якщо перша вже відпущена.',
  'settings.octaveTolerance': 'Зараховувати ноту в іншій октаві',
  'settings.scrubAudio': 'Звук під час перемотки',

  // --- Одиниці ---
  'unit.ms': '{value} мс',
  'unit.sec': '{value} с',
  'unit.percent': '{value}%',

  // --- Гарячі клавіші ---
  'shortcuts.title': 'Гарячі клавіші',
  'shortcuts.description':
    'Руки на клавіатурі піаніно, не на мишці — тому більшість дій має клавішу. У полях вводу вони не спрацьовують.',
  'shortcuts.groupPlayback': 'Відтворення',
  'shortcuts.groupTempo': 'Темп і руки',
  'shortcuts.groupLoop': 'Луп',
  'shortcuts.groupOther': 'Інше',
  'shortcuts.playPause': 'Грати / пауза',
  'shortcuts.toStart': 'На початок',
  'shortcuts.barBack': 'На такт назад',
  'shortcuts.barForward': 'На такт уперед',
  'shortcuts.undoSeek': 'Скасувати перехід',
  'shortcuts.slower': 'Повільніше на 5%',
  'shortcuts.faster': 'Швидше на 5%',
  'shortcuts.bothHands': 'Обидві руки',
  'shortcuts.rightHand': 'Права рука',
  'shortcuts.leftHand': 'Ліва рука',
  'shortcuts.markA': 'Позначка A',
  'shortcuts.markB': 'Позначка B',
  'shortcuts.toggleLoop': 'Увімкнути / вимкнути луп',
  'shortcuts.loopBar': 'Залупити поточний такт',
  'shortcuts.shrinkLoop': 'Звузити луп',
  'shortcuts.expandLoop': 'Розширити луп',
  'shortcuts.metronome': 'Метроном',
  'shortcuts.staff': 'Нотний стан',
  'shortcuts.closePanel': 'Закрити панель',
  'shortcuts.thisHelp': 'Ця довідка',

  // --- Статуси ---
  'status.readFailed': 'Не вдалося прочитати файл треку',
  'status.midiOnly': 'Підтримуються тільки .mid / .midi',
  'status.parseFailed': 'Не вдалося розпарсити {name}',

  // --- Полотно ---
  'canvas.status': 'такт {bar}/{total} · {bpm} BPM · {percent}%',

  // --- MIDI ---
  'midi.unnamedDevice': 'MIDI пристрій',
};
