/**
 * Джерело правди для ключів: `uk.ts` типізований по цьому об'єкту, тож
 * забутий переклад — це помилка компіляції, а не порожнє місце в UI.
 *
 * Значення-об'єкт — множина: форму вибирає `Intl.PluralRules` за `count`.
 */
export interface PluralForms {
  one: string;
  few?: string;
  many?: string;
  other: string;
}

export type Entry = string | PluralForms;

export const en = {
  // --- Загальне ---
  'app.name': 'synth.veiag',
  'app.loading': 'Loading…',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.reset': 'Reset',

  // --- Банери верхнього рівня ---
  'banner.midiUnsupported':
    'Web MIDI works only in Chrome and Edge. You can watch and listen to the track here, but you cannot connect a keyboard.',
  'banner.midiDenied':
    'The browser denied MIDI access. Allow it in the site settings.',

  // --- Бібліотека ---
  'library.search': 'Search',
  'library.addMidi': 'Add .mid',
  'library.dropZone': 'Drop .mid files here',
  'library.emptyTitle': 'Nothing found',
  'library.emptyLibrary': 'The library is empty — add your first .mid file.',
  'library.emptyQuery': 'Try a different query or clear the search.',
  'library.demoBadge': 'demo',
  'library.deleteTitle': 'Delete track?',
  'library.deleteDescription':
    '“{title}” will disappear from the library together with its hand split, saved sections and recorded progress. You will have to upload the file again.',
  'library.deleteAria': 'Delete {title}',
  'library.export': 'Export library',
  'library.import': 'Import',

  // --- Плеєр: шапка ---
  'player.library': 'Library',
  'player.untitled': 'Untitled',
  'player.modePractice': 'Practice',
  'player.modePlay': 'Play',
  'player.samples': 'Samples {percent}%',
  'player.midiNotConnected': 'MIDI not connected',
  'player.shortcuts': 'Keyboard shortcuts',
  'player.staff': 'Sheet music',
  'staff.loading': 'Loading sheet music…',

  // --- Легенда на полотні ---
  'legend.hide': 'Hide the legend (you can bring it back in Settings)',
  'legend.hideAria': 'Hide the legend',
  'legend.rightHand': 'Right hand',
  'legend.leftHand': 'Left hand',
  'legend.backing': 'Played by the app (passive hand)',
  'legend.unsure': 'Hand in doubt — click to change',
  'legend.hidden': 'Disabled (middle mouse button)',
  'legend.waiting': 'Waiting for this note now',
  'legend.folded': 'Moved to another octave',
  'legend.missed': 'Miss — the note went by',
  'legend.noMidi': 'MIDI not connected — misses are not counted',

  // --- Транспорт ---
  'transport.play': 'Play',
  'transport.pause': 'Pause',
  'transport.space': 'Space',
  'transport.toStart': 'To start',
  'transport.toStartTooltip': 'To start (Home)',
  'transport.speed': 'Speed',
  'transport.noLoop': 'No loop',
  'transport.loopLabel': 'Bars {from}–{to} · pass {pass}',
  'transport.loopDisabledSuffix': ' (disabled)',
  'transport.metronome': 'Metronome',
  'transport.accuracy': 'Accuracy {percent}%',
  'transport.accuracyPracticeTooltip':
    'Chords taken on the first try. Click for the history',
  'transport.accuracyPlayTooltip':
    'Notes you managed to play. Click for the history',
  'transport.pedal': 'Pedal',
  'transport.waiting': 'Waiting for note',
  'transport.tracks': 'Tracks',
  'transport.hands': 'Hands',
  'transport.settings': 'Settings',
  'hands.both': 'Both',
  'hands.right': 'Right',
  'hands.left': 'Left',

  // --- Панель (оболонка) ---
  'panel.close': 'Close panel',

  // --- Панель «Руки» ---
  'handsPanel.title': 'Hands',
  'handsPanel.hint':
    'Clicking a note on the canvas moves it to the other hand; the middle button disables the note entirely. A dashed outline means the algorithm is unsure — worth checking.',
  'handsPanel.statLeft': 'Left',
  'handsPanel.statRight': 'Right',
  'handsPanel.statUnsure': 'In doubt',
  'handsPanel.nextUnsure': 'To the next doubtful spot',
  'handsPanel.hiddenCount': 'Disabled notes: {count}',
  'handsPanel.showAll': 'Restore all',
  'handsPanel.inLoop': 'Within the loop',
  'handsPanel.inBar': 'In the current bar',
  'handsPanel.allLeft': 'All to left',
  'handsPanel.allRight': 'All to right',
  'handsPanel.swap': 'Swap hands',
  'handsPanel.auto': 'Reset to auto',
  'handsPanel.tracksHintBefore':
    'If a track in the file is a hand on its own, set that in ',
  'handsPanel.tracksHintLink': '“Tracks”',
  'handsPanel.tracksHintAfter':
    ': that choice is more precise than any algorithm.',
  'handsPanel.resetTitle': 'Reset all overrides?',
  'handsPanel.resetDescription':
    'Every manual hand fix in this track will disappear and hands will be recomputed by the algorithm. This cannot be undone.',
  'handsPanel.resetConfirm': 'Reset',
  'handsPanel.resetButton': 'Reset all overrides of the track',

  // --- Панель «Луп» ---
  'loop.title': 'Loop',
  'loop.hintDrag':
    'The fastest way is to drag across the timeline, like selecting text. Or ',
  'loop.hintSetBar': ' — loop the current bar, ',
  'loop.hintExpand': ' — expand it.',
  'loop.barFrom': 'Bar from',
  'loop.barTo': 'to',
  'loop.apply': 'Loop it',
  'loop.enable': 'Enable',
  'loop.disable': 'Disable',
  'loop.clear': 'Clear loop',
  'loop.behavior': 'Behavior',
  'loop.autoSpeedUp': 'Speed up by 5% after clean passes',
  'loop.cleanPasses': 'Clean passes before speed-up',
  'loop.pause': 'Pause between passes',
  'loop.sections': 'Sections',
  'loop.sectionName': 'Section name',
  'loop.saveSection': 'Save section',
  'loop.defaultSectionName': 'Bars {from}–{to}',
  'loop.empty': 'Empty so far.',
  'loop.deleteSectionTitle': 'Delete section?',
  'loop.deleteSectionDescription':
    '“{name}” will disappear from the list. You will have to set the loop bounds and tempo again.',
  'loop.deleteSectionAria': 'Delete section {name}',
  'loop.sectionBest': 'Your best pass over this section',

  // --- Панель «Прогрес» ---
  'progress.title': 'Progress',
  'progress.current': 'Current attempt',
  'progress.statClean': 'Clean',
  'progress.statStumbled': 'Stumbled',
  'progress.statWrong': 'Extra',
  'progress.statHit': 'Played',
  'progress.statMissed': 'Missed',
  'progress.hintPractice':
    'In Practice mode nothing can go by unplayed — the score is the share of chords taken on the first try, with no extra keys.',
  'progress.hintPlay':
    'In Play mode the track does not wait, so the score is the share of notes you managed to play in time.',
  'progress.noMidi':
    'Passes are only recorded with a MIDI keyboard connected — watching the track play itself is not an attempt.',
  'progress.history': 'History',
  'progress.empty':
    'No passes yet. One is recorded when a loop closes a lap, when the track ends, or when you pause after playing a while.',
  'progress.bestOf': {
    one: 'best of {count} pass',
    other: 'best of {count} passes',
  },
  'progress.passTooltip': '{percent}% · bars {from}–{to} · {speed}%',
  'progress.problems': 'Trouble spots',
  'progress.problemsHint':
    'Bars where you went wrong most often over the recent passes. Click to loop one.',
  'progress.bar': 'Bar {bar}',
  'progress.clear': 'Clear the history of this track',
  'progress.clearTitle': 'Clear the history?',
  'progress.clearDescription':
    'Every recorded pass over this track will disappear together with the trouble-spot map. This cannot be undone.',

  // --- Підсумок проходу ---
  'pass.title': 'Attempt · bars {from}–{to}',
  'pass.titleLoop': 'Lap · bars {from}–{to}',
  'pass.dismiss': 'Hide the summary',
  'pass.record': 'best yet',
  'pass.summaryPractice': '{clean} of {total} chords clean · {wrong} extra notes',
  'pass.summaryPlay': '{hit} of {total} notes · {wrong} extra',
  'pass.loopWorst': {
    one: 'Loop bar {bar} — {count} error',
    other: 'Loop bar {bar} — {count} errors',
  },

  // --- Панель «Доріжки» ---
  'tracks.title': 'File tracks',
  'tracks.rolePlay': 'I play',
  'tracks.roleLeft': 'Left',
  'tracks.roleRight': 'Right',
  'tracks.roleBacking': 'Backing',
  'tracks.roleOff': 'Off',
  'tracks.hint':
    '“I play” is the part you are practising (the algorithm figures out the hands). “Left”/“Right” are for when a track is a hand. “Backing” sounds but does not need to be played. Press ▶ to hear a track on its own.',
  'tracks.noneSelected':
    'No track is selected for playing — the canvas will be empty.',
  'tracks.stop': 'Stop',
  'tracks.preview': 'Listen to this track on its own',
  'tracks.noteCount': { one: '{count} note', other: '{count} notes' },
  'tracks.channel': 'ch. {channel}',
  'tracks.drums': 'Drums — the piano sampler does not play them',
  'tracks.emptyTracks': {
    one: '{count} more empty track — hidden.',
    other: '{count} more empty tracks — hidden.',
  },
  'tracks.trackName': 'Track {index}',

  // --- Ролі доріжок (використовуються і поза React) ---
  'role.off': 'Off',
  'role.backing': 'Backing',
  'role.auto': 'I play (auto)',
  'role.left': 'Left hand',
  'role.right': 'Right hand',

  // --- Діапазон клавіатури ---
  'range.keyboardTitle': 'On-screen keyboard',
  'range.song': 'Fit the track',
  'range.device': 'My instrument',
  'range.full': 'All 88',
  'range.calibrateFirst': 'Calibrate the range first',
  'range.hintSong':
    'Shows only the octaves used in the track. Keys are wider, but the range jumps from track to track.',
  'range.hintDevice': 'Your instrument: {range}',
  'range.hintFull': 'A full grand piano A0–C8, 88 keys. The range never changes.',
  'range.recalibrate': 'Calibrate again',
  'range.calibrate': 'Calibrate for my keyboard',
  'range.pressLowest': 'Press the lowest key on your instrument',
  'range.pressHighest': 'Now the highest one',
  'range.lowest': 'Lowest: {note}',
  'range.noDeviceWarning':
    'No MIDI device selected — calibration will not see your key presses.',
  'range.forget': 'Forget the instrument range',
  'range.describe': '{range} · {keys} ({white})',
  'range.keyCount': { one: '{count} key', other: '{count} keys' },
  'range.whiteCount': '{count} white',
  'range.outTitle': 'Notes out of range',
  'range.allFits': 'The whole part fits your instrument.',
  'range.outCount': {
    one: '{count} note of the part does not fit your range.',
    other: '{count} notes of the part do not fit your range.',
  },
  'range.outBacking': 'App plays them',
  'range.outFold': 'Move into octave',
  'range.outKeep': 'Leave as is',
  'range.hintBacking':
    'Such notes sound but you do not have to play them — the music stays whole.',
  'range.hintFold':
    'Notes are moved an octave up or down: you play everything yourself, the key stays the same, only the register changes.',
  'range.hintKeep':
    'Notes stay as they are in the file. The app will not wait for them anyway — otherwise it would be a dead end.',
  'range.keepWarning':
    'With the “My instrument” keyboard these notes will not be visible at all — there is no key for them on screen.',
  'range.notApplied': 'The range is not applied yet — reopen the track.',

  // --- Налаштування ---
  'settings.title': 'Settings',
  'settings.language': 'Language',
  'settings.midiDevice': 'MIDI device',
  'settings.midiWarning':
    'Web MIDI works only in Chrome / Edge. In Firefox and Safari you cannot connect a keyboard.',
  'settings.noDevice': '— none —',
  'settings.inputLatency': 'Input latency compensation',
  'settings.outputLatency': 'Sound card output latency: {value} ms',
  'settings.sound': 'Sound',
  'settings.trackVolume': 'Track',
  'settings.userVolume': 'Your playing',
  'settings.metronomeVolume': 'Metronome',
  'settings.soundActiveHands': 'Also sound the hands you play yourself',
  'settings.metronomeSection': 'Metronome and count-in',
  'settings.metronomeOff': 'Muted',
  'settings.metronomeCountin': 'Count-in only',
  'settings.metronomeAlways': 'Always',
  'settings.countIn': 'Count-in before start',
  'settings.countIn0': 'off',
  'settings.countIn1': '1 bar',
  'settings.countIn2': '2 bars',
  'settings.countInHint':
    '“Off” — playback starts immediately. “Muted” silences both the metronome and the count-in, leaving only the digits on the canvas.',
  'settings.appearance': 'Appearance',
  'settings.lookAhead': 'Look ahead',
  'settings.direction': 'Direction',
  'settings.directionDown': 'top to bottom',
  'settings.directionUp': 'bottom to top',
  'settings.noteLabels': 'Note names on blocks',
  'settings.noteLabelsOff': 'off',
  'settings.noteLabelsLetters': 'letters only',
  'settings.noteLabelsOctave': 'letters with octave',
  'settings.showChords': 'Chord names above the hit line',
  'settings.showLegend': 'Colour legend on the canvas',
  'settings.showStaff': 'Sheet music above the canvas',
  'settings.showStaffHint':
    'Durations are quantised to sixteenths, so notation of a live-played MIDI is an approximation of what is written, not a copy of it.',
  'settings.practice': 'Practice',
  'settings.chordHoldAll': 'Whole chord at once',
  'settings.chordGrace': 'Arpeggio allowed',
  'settings.chordHoldAllHint':
    'All notes of a chord must be held down at the same time. A repeated note requires releasing the key and pressing it again.',
  'settings.chordGraceHint':
    'Chord notes count if taken within 150 ms, even if the first one is already released.',
  'settings.octaveTolerance': 'Accept a note in another octave',
  'settings.scrubAudio': 'Sound while scrubbing',

  // --- Одиниці ---
  'unit.ms': '{value} ms',
  'unit.sec': '{value} s',
  'unit.percent': '{value}%',

  // --- Гарячі клавіші ---
  'shortcuts.title': 'Keyboard shortcuts',
  'shortcuts.description':
    'Your hands are on the piano keys, not on the mouse — that is why most actions have a shortcut. They do not fire inside input fields.',
  'shortcuts.groupPlayback': 'Playback',
  'shortcuts.groupTempo': 'Tempo and hands',
  'shortcuts.groupLoop': 'Loop',
  'shortcuts.groupOther': 'Other',
  'shortcuts.playPause': 'Play / pause',
  'shortcuts.toStart': 'To start',
  'shortcuts.barBack': 'One bar back',
  'shortcuts.barForward': 'One bar forward',
  'shortcuts.undoSeek': 'Undo the jump',
  'shortcuts.slower': 'Slower by 5%',
  'shortcuts.faster': 'Faster by 5%',
  'shortcuts.bothHands': 'Both hands',
  'shortcuts.rightHand': 'Right hand',
  'shortcuts.leftHand': 'Left hand',
  'shortcuts.markA': 'Marker A',
  'shortcuts.markB': 'Marker B',
  'shortcuts.toggleLoop': 'Enable / disable loop',
  'shortcuts.loopBar': 'Loop the current bar',
  'shortcuts.shrinkLoop': 'Shrink the loop',
  'shortcuts.expandLoop': 'Expand the loop',
  'shortcuts.metronome': 'Metronome',
  'shortcuts.staff': 'Sheet music',
  'shortcuts.closePanel': 'Close panel',
  'shortcuts.thisHelp': 'This help',

  // --- Статуси ---
  'status.readFailed': 'Could not read the track file',
  'status.midiOnly': 'Only .mid / .midi are supported',
  'status.parseFailed': 'Could not parse {name}',

  // --- Полотно ---
  'canvas.status': 'bar {bar}/{total} · {bpm} BPM · {percent}%',

  // --- MIDI ---
  'midi.unnamedDevice': 'MIDI device',
} satisfies Record<string, Entry>;

export type TranslationKey = keyof typeof en;
