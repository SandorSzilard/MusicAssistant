import { Pipe, PipeTransform, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

const exactMessages: Record<string, string> = {
  Ready: 'status.ready',
  'Demo analysis added. Replace this with Essentia.js worker output in Milestone 2.': 'status.demoAnalysisAdded',
  'No song selected.': 'status.noSongSelected',
  'Decoding audio...': 'status.decodingAudio',
  'Analyzing song...': 'status.analyzingSong',
  'Analyzing BPM and chords...': 'status.analyzingBeatsAndChords',
  'Detecting tuning...': 'status.detectingTuning',
  'Song has no audio source.': 'status.noAudioSource',
  'Live playlist is empty.': 'status.livePlaylistEmpty',
  'Live paused.': 'status.livePaused',
  'Live playback stopped.': 'status.liveStopped',
  'Live playlist finished.': 'status.liveFinished',
  'Next Live song is missing from the Library.': 'status.liveNextMissing',
  'Could not split chord: no valid internal beat boundary.': 'status.splitInvalid',
  'Could not merge chord: no neighboring chord.': 'status.mergeInvalid',
  'Chord merged with previous chord.': 'status.chordMergedPrevious',
  'Chord merged with next chord.': 'status.chordMergedNext',
  'Start point must be before the end point.': 'status.startAfterEnd',
  'End point must be after the start point.': 'status.endBeforeStart',
  'Start point cleared.': 'status.startCleared',
  'End point cleared.': 'status.endCleared',
  'Section name cannot be empty.': 'status.sectionNameEmpty',
  'No MIDI output selected.': 'status.noMidiOutput',
  'No MIDI input selected.': 'status.noMidiInput',
  'Nothing to copy.': 'status.nothingToCopy',
  'MIDI event copied to clipboard.': 'status.midiCopied',
  'DSP audio is not ready yet.': 'status.dspNotReady',
  'Need an analyzed song with beats.': 'status.needAnalyzedBeats',
  'Could not find a beat after the song start point.': 'status.noBeatAfterStart',
  'Could not find the chord for this MIDI event.': 'status.midiChordMissing',
  'Could not find the beat for this MIDI event.': 'status.midiBeatMissing',
  'This chord has multiple MIDI events. Right-click the chord to choose one.': 'status.chooseMidiEvent',
  'No missing songs to locate.': 'status.noMissingSongs',
  'Opening Music Assistant set...': 'status.openingSet',
  'Tuning reset to A=440. Re-analyzing...': 'status.tuningReset',
  'Source tuning set to 440 Hz. Re-analyzing without tuning correction...': 'status.tuningSetTo440',
  'Regional analysis failed.': 'status.regionalAnalysisFailed',
  'Regional analysis cancelled.': 'status.regionalAnalysisCancelled',
  'Count-in requires analyzed BPM.': 'status.countInNeedsBpm',
  'Loading DSP audio...': 'status.loadingDsp',
  'DSP audio ready.': 'status.dspReady',
  Paused: 'status.paused',
  Stopped: 'status.stopped',
  'Count-in cancelled': 'status.countInCancelled',
  'Loop count-in cancelled.': 'status.loopCountInCancelled',
  'Section loop disabled.': 'status.loopDisabled',
  'Pasted MIDI event applied.': 'status.pastedMidiApplied',
  'Analyze rhythm first.': 'status.analyzeRhythmFirst',
  'Analyzing chords on detected beats...': 'status.analyzingChords',
  'Imported. Starting analysis...': 'status.importedStartingAnalysis',
  'Loaded analysis from sidecar.': 'status.sidecarAnalysisLoaded',
  'Hashing audio file...': 'status.hashingAudio'
};

const dynamicMessages: Array<{
  pattern: RegExp;
  key: string;
  params: (match: RegExpMatchArray) => Record<string, string | number>;
}> = [
  { pattern: /^Live: (.+)$/, key: 'status.livePlaying', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Loading Live song: (.+)$/, key: 'status.liveLoading', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Missing audio file: (.+)$/, key: 'status.liveMissingAudio', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^(.+) is not ready for Live playback\.$/, key: 'status.liveNotReady', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^(.+) has no audio source\.$/, key: 'status.liveNoSource', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Live playback error: (.+)$/, key: 'status.livePlaybackError', params: (match) => ({ error: match[1] }) },
  { pattern: /^Cannot perform count-in for (.+): BPM unavailable\.$/, key: 'status.liveCountInBpmMissing', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Live count-in (\d+) \/ (\d+)$/, key: 'status.liveCountIn', params: (match) => ({ current: Number(match[1]), total: Number(match[2]) }) },
  { pattern: /^Next song in (\d+)s$/, key: 'status.nextSongIn', params: (match) => ({ seconds: Number(match[1]) }) },
  { pattern: /^Chord split at beat (\d+)\.$/, key: 'status.chordSplit', params: (match) => ({ beat: Number(match[1]) }) },
  { pattern: /^Chord split, but sidecar save failed: (.+)$/, key: 'status.chordSplitSaveFailed', params: (match) => ({ error: match[1] }) },
  { pattern: /^Chords merged, but sidecar save failed: (.+)$/, key: 'status.chordMergeSaveFailed', params: (match) => ({ error: match[1] }) },
  { pattern: /^MIDI event added, but sidecar save failed: (.+)$/, key: 'status.midiAddSaveFailed', params: (match) => ({ error: match[1] }) },
  { pattern: /^MIDI event deleted, but sidecar save failed: (.+)$/, key: 'status.midiDeleteSaveFailed', params: (match) => ({ error: match[1] }) },
  { pattern: /^Chord changed, but sidecar save failed: (.+)$/, key: 'status.chordChangeSaveFailed', params: (match) => ({ error: match[1] }) },
  { pattern: /^Boundary changed, but sidecar save failed: (.+)$/, key: 'status.boundaryChangeSaveFailed', params: (match) => ({ error: match[1] }) },
  { pattern: /^Section created, but sidecar save failed: (.+)$/, key: 'status.sectionCreateSaveFailed', params: (match) => ({ error: match[1] }) },
  { pattern: /^Section deleted, but sidecar save failed: (.+)$/, key: 'status.sectionDeleteSaveFailed', params: (match) => ({ error: match[1] }) },
  { pattern: /^Section changed, but sidecar save failed: (.+)$/, key: 'status.sectionChangeSaveFailed', params: (match) => ({ error: match[1] }) },
  { pattern: /^DSP load failed: (.+)$/, key: 'status.dspLoadFailed', params: (match) => ({ error: match[1] }) },
  { pattern: /^Playback error: (.+)$/, key: 'status.playbackError', params: (match) => ({ error: match[1] }) },
  { pattern: /^Count-in (\d+) \/ (\d+)$/, key: 'status.countIn', params: (match) => ({ current: Number(match[1]), total: Number(match[2]) }) },
  { pattern: /^Formant preservation (enabled|disabled)$/, key: 'status.formantPreservation', params: (match) => ({ state: match[1] }) },
  { pattern: /^Loop section: (.+)$/, key: 'status.loopSection', params: (match) => ({ section: match[1] }) },
  { pattern: /^Looping section: (.+)$/, key: 'status.loopingSection', params: (match) => ({ section: match[1] }) },
  { pattern: /^Analysis error: (.+)$/, key: 'status.analysisError', params: (match) => ({ error: match[1] }) },
  { pattern: /^Chord analysis error: (.+)$/, key: 'status.chordAnalysisError', params: (match) => ({ error: match[1] }) },
  { pattern: /^Tuning error: (.+)$/, key: 'status.tuningError', params: (match) => ({ error: match[1] }) },
  { pattern: /^Could not save Live set: (.+)$/, key: 'status.saveLiveSetError', params: (match) => ({ error: match[1] }) },
  { pattern: /^Could not open set: (.+)$/, key: 'status.openLiveSetError', params: (match) => ({ error: match[1] }) },
  { pattern: /^MIDI send failed: (.+)$/, key: 'status.midiSendError', params: (match) => ({ error: match[1] }) },
  { pattern: /^(.+) disconnected\. Device selection was cleared\.$/, key: 'status.midiDevicesDisconnected', params: (match) => ({ devices: match[1] }) },
  { pattern: /^Detected BPM: (.+) \| Beats: (\d+)$/, key: 'status.detectedBpm', params: (match) => ({ bpm: match[1], beats: Number(match[2]) }) },
  { pattern: /^Essentia analysis error: (.+)$/, key: 'status.essentiaAnalysisError', params: (match) => ({ error: match[1] }) },
  { pattern: /^Essentia worker error: (.+)$/, key: 'status.essentiaWorkerError', params: (match) => ({ error: match[1] }) },
  { pattern: /^Chord worker error: (.+)$/, key: 'status.chordWorkerError', params: (match) => ({ error: match[1] }) },
  { pattern: /^Analysis complete: (\d+) BPM, (\d+) beats, (\d+) chords$/, key: 'status.analysisComplete', params: (match) => ({ bpm: Number(match[1]), beats: Number(match[2]), chords: Number(match[3]) }) },
  { pattern: /^Tuning choice required for (.+)$/, key: 'status.tuningChoiceRequired', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Analyzing (.+) using A=(.+) Hz\.\.\.$/, key: 'status.analyzingWithTuning', params: (match) => ({ fileName: match[1], frequency: match[2] }) },
  { pattern: /^Saved sidecar: (.+)$/, key: 'status.savedSidecar', params: (match) => ({ path: match[1] }) },
  { pattern: /^Source tuning set to (.+) Hz\. Re-analyzing\.\.\.$/, key: 'status.sourceTuningSet', params: (match) => ({ frequency: match[1] }) },
  { pattern: /^Analyzing (.+) with tuning corrected to A=440\.\.\.$/, key: 'status.analyzingCorrectedTuning', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Analyzing (.+) at original tuning\.\.\.$/, key: 'status.analyzingOriginalTuning', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Essentia worker - RhythmExtractor2013: (.+)$/, key: 'status.rhythmWorker', params: (match) => ({ state: match[1] }) },
  { pattern: /^Chord preview loaded: (\d+) beat-aligned chords$/, key: 'status.chordPreviewLoaded', params: (match) => ({ count: Number(match[1]) }) },
  { pattern: /^Detected tuning: (.+) Hz \((.+) cents\)$/, key: 'status.detectedTuning', params: (match) => ({ frequency: match[1], cents: match[2] }) },
  { pattern: /^Count-in enabled: (\d+) clicks$/, key: 'status.countInEnabled', params: (match) => ({ clicks: Number(match[1]) }) },
  { pattern: /^Count-in disabled$/, key: 'status.countInDisabled', params: () => ({}) },
  { pattern: /^Test MIDI event added at beat (\d+) \((.+)\)$/, key: 'status.testMidiAdded', params: (match) => ({ beat: Number(match[1]), time: match[2] }) },
  { pattern: /^Seeked to (.+) at (.+)$/, key: 'status.seekedToChord', params: (match) => ({ chord: match[1], time: match[2] }) },
  { pattern: /^Chord changed to (.+)\.$/, key: 'status.chordChanged', params: (match) => ({ chord: match[1] }) },
  { pattern: /^Invalid chord: (.+)$/, key: 'status.invalidChord', params: (match) => ({ chord: match[1] }) },
  { pattern: /^MIDI event added at beat (\d+): (.+)$/, key: 'status.midiAddedAtBeat', params: (match) => ({ beat: Number(match[1]), label: match[2] }) },
  { pattern: /^MIDI event updated: (.+)$/, key: 'status.midiUpdated', params: (match) => ({ label: match[1] }) },
  { pattern: /^Deleted MIDI event: (.+)$/, key: 'status.midiDeleted', params: (match) => ({ label: match[1] }) },
  { pattern: /^Section "(.+)" started at (.+)\. Right-click later to set its end\.$/, key: 'status.sectionStarted', params: (match) => ({ section: match[1], time: match[2] }) },
  { pattern: /^Section "(.+)" must end after its start\.$/, key: 'status.sectionEndInvalid', params: (match) => ({ section: match[1] }) },
  { pattern: /^Section "(.+)" saved: (.+) – (.+)\.$/, key: 'status.sectionSaved', params: (match) => ({ section: match[1], start: match[2], end: match[3] }) },
  { pattern: /^Cancelled section "(.+)"\.$/, key: 'status.sectionCancelled', params: (match) => ({ section: match[1] }) },
  { pattern: /^Deleted section "(.+)"\.$/, key: 'status.sectionDeleted', params: (match) => ({ section: match[1] }) },
  { pattern: /^Section changed to "(.+)"\.$/, key: 'status.sectionChanged', params: (match) => ({ section: match[1] }) },
  { pattern: /^Start point set to (.+)\.$/, key: 'status.startSet', params: (match) => ({ time: match[1] }) },
  { pattern: /^End point set to (.+)\.$/, key: 'status.endSet', params: (match) => ({ time: match[1] }) },
  { pattern: /^Playing from (.+)$/, key: 'status.playingFrom', params: (match) => ({ time: match[1] }) },
  { pattern: /^Playing \| pitch (.+) semitones$/, key: 'status.playingPitch', params: (match) => ({ pitch: match[1] }) },
  { pattern: /^Reached end point at (.+)\.$/, key: 'status.reachedEnd', params: (match) => ({ time: match[1] }) },
  { pattern: /^MIDI due: (.+) at (.+)$/, key: 'status.midiDue', params: (match) => ({ event: match[1], time: match[2] }) },
  { pattern: /^(.+) must be analyzed before adding it to Live\.$/, key: 'status.liveMustAnalyze', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^(.+) is already in the Live playlist\.$/, key: 'status.liveAlreadyAdded', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Added (.+) to Live playlist\.$/, key: 'status.liveAdded', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Saved Live set: (.+)$/, key: 'status.liveSetSaved', params: (match) => ({ path: match[1] }) },
  { pattern: /^Loading (.+)\.\.\.$/, key: 'status.loadingFile', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Opened set with missing audio: (.+)$/, key: 'status.setOpenedOffline', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Opened set: (.+)$/, key: 'status.setOpened', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Cannot relink (.+): saved fingerprint is missing\.$/, key: 'status.relinkNoFingerprint', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Checking (.+)\.\.\.$/, key: 'status.checkingFile', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Selected file does not match (.+)\.$/, key: 'status.fileMismatch', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Could not import replacement file for (.+)\.$/, key: 'status.replacementImportFailed', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Relinked (.+)\.$/, key: 'status.relinked', params: (match) => ({ fileName: match[1] }) },
  { pattern: /^Scanning folder for (\d+) missing songs?\.\.\.$/, key: 'status.scanningMissing', params: (match) => ({ count: Number(match[1]) }) },
  { pattern: /^Scanning audio files (\d+) of (\d+)\.\.\.$/, key: 'status.scanningAudio', params: (match) => ({ current: Number(match[1]), total: Number(match[2]) }) },
  { pattern: /^Relinked (\d+) missing songs?\.$/, key: 'status.relinkedCount', params: (match) => ({ count: Number(match[1]) }) },
  { pattern: /^Relinked (\d+)\. (\d+) songs? still missing\.$/, key: 'status.relinkPartial', params: (match) => ({ relinked: Number(match[1]), missing: Number(match[2]) }) },
  { pattern: /^Folder search failed: (.+)$/, key: 'status.folderSearchError', params: (match) => ({ error: match[1] }) },
  { pattern: /^Could not relink song: (.+)$/, key: 'status.relinkError', params: (match) => ({ error: match[1] }) },
  { pattern: /^Listening for MIDI input from (.+)\.$/, key: 'status.midiListening', params: (match) => ({ device: match[1] }) },
  { pattern: /^Could not start MIDI input: (.+)$/, key: 'status.midiInputStartError', params: (match) => ({ error: match[1] }) },
  { pattern: /^Could not copy MIDI event: (.+)$/, key: 'status.midiCopyError', params: (match) => ({ error: match[1] }) },
  { pattern: /^MIDI sent to (.+): (.+)$/, key: 'status.midiSent', params: (match) => ({ device: match[1], bytes: match[2] }) },
  { pattern: /^Could not save settings: (.+)$/, key: 'status.settingsSaveError', params: (match) => ({ error: match[1] }) },
  { pattern: /^Regional analysis requires a start and end at least (.+) seconds apart\.$/, key: 'status.regionalRangeInvalid', params: (match) => ({ minimum: match[1] }) },
  { pattern: /^Re-analyzing (.+) from (.+) to (.+) seconds\.\.\.$/, key: 'status.regionalAnalyzing', params: (match) => ({ mode: match[1], start: match[2], end: match[3] }) },
  { pattern: /^Regional analysis applied, but sidecar save failed: (.+)$/, key: 'status.regionalSaveFailed', params: (match) => ({ error: match[1] }) },
  { pattern: /^Regional analysis error: (.+)$/, key: 'status.regionalError', params: (match) => ({ error: match[1] }) },
  { pattern: /^(.+): (\d+) manually edited chord conflicts? reconciled to the nearest beat\.$/, key: 'status.regionalConflicts', params: (match) => ({ message: match[1], count: Number(match[2]) }) },
  { pattern: /^(.+)\. Regional result saved\.$/, key: 'status.regionalSaved', params: (match) => ({ message: match[1] }) }
];

@Pipe({
  name: 'appStatus',
  standalone: true,
  pure: false
})
export class StatusTranslationPipe implements PipeTransform {
  private readonly translate = inject(TranslateService);

  transform(message: string): string {
    const exactKey = exactMessages[message];
    if (exactKey) {
      return this.translate.instant(exactKey);
    }

    for (const candidate of dynamicMessages) {
      const match = message.match(candidate.pattern);
      if (match) {
        return this.translate.instant(candidate.key, candidate.params(match));
      }
    }

    return this.translate.instant('status.untranslated', { message });
  }
}
