import { BeatEvent, ChordEvent, MidiEvent, Song } from '../models/domain.models';

export type MergeDirection = 'previous' | 'next';

export interface ChordEditResult {
  chords: ChordEvent[];
  midiEvents: MidiEvent[];
}

export interface ChordSplitResult extends ChordEditResult {
  leftChordId: string;
  rightChordId: string;
  splitBeatIndex: number;
}

export interface ChordMergeResult extends ChordEditResult {
  survivingChordId: string;
  absorbedChordId: string;
}

function sortedChords(song: Song): ChordEvent[] {
  return [...song.chords].sort((left, right) => left.beatIndex - right.beatIndex);
}

function chordSpan(chord: ChordEvent): number {
  return Number.isInteger(chord.spanBeats) && (chord.spanBeats ?? 0) > 0 ? chord.spanBeats! : 1;
}

function chordRange(song: Song, chord: ChordEvent): { startBeatIndex: number; endBeatIndexExclusive: number } {
  const startBeatIndex = Math.max(0, Math.min(song.beats.length, chord.beatIndex));
  const endBeatIndexExclusive = Math.max(startBeatIndex + 1, Math.min(song.beats.length, startBeatIndex + chordSpan(chord)));
  return { startBeatIndex, endBeatIndexExclusive };
}

function beatTime(song: Song, beatIndex: number): number | null {
  const beat = song.beats[beatIndex];
  return beat && Number.isFinite(beat.timestampSeconds) ? beat.timestampSeconds : null;
}

export function findSplitBeatIndex(song: Song, chord: ChordEvent, playheadSeconds: number): number | null {
  if (!song.beats.length || !Number.isFinite(playheadSeconds)) {
    return null;
  }

  const { startBeatIndex, endBeatIndexExclusive } = chordRange(song, chord);
  const startTime = beatTime(song, startBeatIndex);
  if (startTime == null) {
    return null;
  }

  const endTime = endBeatIndexExclusive < song.beats.length
    ? beatTime(song, endBeatIndexExclusive)
    : (typeof song.durationSeconds === 'number' && Number.isFinite(song.durationSeconds) ? song.durationSeconds : null);

  if (endTime == null || playheadSeconds <= startTime || playheadSeconds >= endTime) {
    return null;
  }

  let nearestIndex: number | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (let beatIndex = startBeatIndex + 1; beatIndex < endBeatIndexExclusive; beatIndex++) {
    const timestamp = beatTime(song, beatIndex);
    if (timestamp == null || timestamp <= startTime || timestamp >= endTime) {
      continue;
    }

    const distance = Math.abs(timestamp - playheadSeconds);
    // Boundaries are scanned in time order; keeping the first on an exact tie selects the earlier beat.
    if (distance < nearestDistance) {
      nearestIndex = beatIndex;
      nearestDistance = distance;
    }
  }

  return nearestIndex;
}

export function canSplitChordAtPlayhead(song: Song, chordId: string, playheadSeconds: number): boolean {
  const chord = song.chords.find((item) => item.id === chordId);
  return !!chord && findSplitBeatIndex(song, chord, playheadSeconds) != null;
}

export function splitChordAtPlayhead(
  song: Song,
  chordId: string,
  playheadSeconds: number,
  idPrefix = 'split'
): ChordSplitResult | null {
  const chord = song.chords.find((item) => item.id === chordId);
  if (!chord) {
    return null;
  }

  const splitBeatIndex = findSplitBeatIndex(song, chord, playheadSeconds);
  if (splitBeatIndex == null) {
    return null;
  }

  const { startBeatIndex, endBeatIndexExclusive } = chordRange(song, chord);
  const leftSpan = splitBeatIndex - startBeatIndex;
  const rightSpan = endBeatIndexExclusive - splitBeatIndex;
  if (leftSpan <= 0 || rightSpan <= 0) {
    return null;
  }

  const leftChordId = `${idPrefix}-${chord.id}-left`;
  const rightChordId = `${idPrefix}-${chord.id}-right`;
  const leftChord: ChordEvent = {
    ...chord,
    id: leftChordId,
    beatId: song.beats[startBeatIndex].id,
    beatIndex: startBeatIndex,
    spanBeats: leftSpan
  };
  const rightChord: ChordEvent = {
    ...chord,
    id: rightChordId,
    beatId: song.beats[splitBeatIndex].id,
    beatIndex: splitBeatIndex,
    spanBeats: rightSpan
  };

  const chords = sortedChords({ ...song, chords: song.chords.filter((item) => item.id !== chordId) })
    .concat([leftChord, rightChord])
    .sort((left, right) => left.beatIndex - right.beatIndex);

  const midiEvents = song.midiEvents.map((event) => {
    const anchoredToChord = event.anchorChordId === chordId;
    const beat = song.beats.find((item) => item.id === event.anchorBeatId);
    const beatIndex = beat?.index;
    const inSplitRange = beatIndex != null
      && beatIndex >= startBeatIndex
      && beatIndex < endBeatIndexExclusive;

    if (!anchoredToChord && !inSplitRange) {
      return event;
    }

    if (beatIndex != null && beatIndex >= splitBeatIndex) {
      return { ...event, anchorChordId: rightChordId, anchorBeatId: beat?.id ?? song.beats[beatIndex]?.id ?? event.anchorBeatId };
    }

    if (beatIndex != null && beatIndex >= startBeatIndex) {
      return { ...event, anchorChordId: leftChordId, anchorBeatId: beat?.id ?? song.beats[beatIndex]?.id ?? event.anchorBeatId };
    }

    return {
      ...event,
      anchorChordId: leftChordId,
      anchorBeatId: leftChord.beatId
    };
  });

  return { chords, midiEvents, leftChordId, rightChordId, splitBeatIndex };
}

export function canMergeChord(song: Song, chordId: string, direction: MergeDirection): boolean {
  const chords = sortedChords(song);
  const index = chords.findIndex((chord) => chord.id === chordId);
  if (index < 0) {
    return false;
  }
  return direction === 'previous' ? index > 0 : index < chords.length - 1;
}

export function mergeChord(
  song: Song,
  chordId: string,
  direction: MergeDirection
): ChordMergeResult | null {
  const chords = sortedChords(song);
  const selectedIndex = chords.findIndex((chord) => chord.id === chordId);
  if (selectedIndex < 0) {
    return null;
  }

  const absorbedIndex = direction === 'previous' ? selectedIndex - 1 : selectedIndex + 1;
  if (absorbedIndex < 0 || absorbedIndex >= chords.length) {
    return null;
  }

  const selected = chords[selectedIndex];
  const absorbed = chords[absorbedIndex];
  const startBeatIndex = direction === 'previous'
    ? Math.min(selected.beatIndex, absorbed.beatIndex)
    : selected.beatIndex;
  const selectedRange = chordRange(song, selected);
  const absorbedRange = chordRange(song, absorbed);
  const endBeatIndexExclusive = direction === 'previous'
    ? selectedRange.endBeatIndexExclusive
    : Math.max(selectedRange.endBeatIndexExclusive, absorbedRange.endBeatIndexExclusive);

  const surviving: ChordEvent = {
    ...selected,
    beatIndex: startBeatIndex,
    beatId: song.beats[startBeatIndex]?.id ?? selected.beatId,
    spanBeats: Math.max(1, endBeatIndexExclusive - startBeatIndex)
  };

  const resultingChords = chords
    .filter((chord) => chord.id !== absorbed.id && chord.id !== selected.id)
    .concat(surviving)
    .sort((left, right) => left.beatIndex - right.beatIndex);

  const startBeat = song.beats[startBeatIndex];
  const absorbedRangeStart = Math.min(absorbedRange.startBeatIndex, absorbedRange.endBeatIndexExclusive - 1);
  const absorbedRangeEnd = absorbedRange.endBeatIndexExclusive;
  const midiEvents = song.midiEvents.map((event) => {
    const anchorBeat = song.beats.find((beat) => beat.id === event.anchorBeatId);
    const anchorBeatIndex = anchorBeat?.index;
    const belongsToAbsorbed = event.anchorChordId === absorbed.id
      || (anchorBeatIndex != null && anchorBeatIndex >= absorbedRangeStart && anchorBeatIndex < absorbedRangeEnd);
    if (belongsToAbsorbed) {
      return {
        ...event,
        anchorBeatId: startBeat?.id ?? surviving.beatId,
        anchorChordId: surviving.id
      };
    }
    return event;
  });

  return {
    chords: resultingChords,
    midiEvents,
    survivingChordId: surviving.id,
    absorbedChordId: absorbed.id
  };
}
