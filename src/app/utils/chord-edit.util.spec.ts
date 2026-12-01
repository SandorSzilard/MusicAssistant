import { describe, expect, it } from 'vitest';
import { BeatEvent, MidiEvent, Song } from '../models/domain.models';
import { canMergeChord, canSplitChordAtPlayhead, findSplitBeatIndex, mergeChord, splitChordAtPlayhead } from './chord-edit.util';
import { createSong } from '../testing/song.fixture';

function songWithChords(): Song {
  const beats: BeatEvent[] = Array.from({ length: 6 }, (_, index) => ({
    id: `beat-${index}`,
    index,
    timestampSeconds: index
  }));
  return createSong({
    beats,
    durationSeconds: 6,
    bpm: 60,
    chords: [
      { id: 'chord-am', beatId: 'beat-0', beatIndex: 0, canonicalChord: 'Am', spanBeats: 2, userEdited: true },
      { id: 'chord-dm', beatId: 'beat-2', beatIndex: 2, canonicalChord: 'Dm', spanBeats: 2 },
      { id: 'chord-g', beatId: 'beat-4', beatIndex: 4, canonicalChord: 'G', spanBeats: 2 }
    ],
    midiEvents: [
      {
        id: 'midi-dm',
        anchorBeatId: 'beat-3',
        anchorChordId: 'chord-dm',
        offsetMs: 40,
        kind: 'program-change',
        channel: 1,
        data1: 12
      },
      {
        id: 'midi-g',
        anchorBeatId: 'beat-5',
        anchorChordId: 'chord-g',
        offsetMs: -25,
        kind: 'raw',
        channel: 1,
        data1: 0,
        rawBytes: [0xf0, 0x7e, 0xf7]
      }
    ]
  });
}

describe('pure chord split and merge data behavior', () => {
  it('splits on the nearest internal beat and preserves the chord name', () => {
    const song = songWithChords();
    const result = splitChordAtPlayhead(song, 'chord-dm', 3.1, 'test');

    expect(result).not.toBeNull();
    expect(result!.splitBeatIndex).toBe(3);
    expect(result!.chords.find((chord) => chord.id === result!.leftChordId)?.canonicalChord).toBe('Dm');
    expect(result!.chords.find((chord) => chord.id === result!.rightChordId)?.canonicalChord).toBe('Dm');
    expect(result!.chords.find((chord) => chord.id === result!.leftChordId)?.spanBeats).toBe(1);
    expect(result!.chords.find((chord) => chord.id === result!.rightChordId)?.spanBeats).toBe(1);
  });

  it('chooses the nearest split boundary on either side and uses the earlier beat for an exact tie', () => {
    const song = createSong({
      beats: [9, 10, 11, 12].map((timestampSeconds, index) => ({
        id: `beat-${index}`,
        index,
        timestampSeconds
      })),
      durationSeconds: 13,
      chords: [
        { id: 'long-chord', beatId: 'beat-0', beatIndex: 0, canonicalChord: 'Am', spanBeats: 4 }
      ]
    });
    const chord = song.chords[0];

    expect(findSplitBeatIndex(song, chord, 10.2)).toBe(1);
    expect(findSplitBeatIndex(song, chord, 10.49)).toBe(1);
    expect(findSplitBeatIndex(song, chord, 10.5)).toBe(1);
    expect(findSplitBeatIndex(song, chord, 10.51)).toBe(2);
    expect(findSplitBeatIndex(song, chord, 10.9)).toBe(2);
  });

  it('refuses invalid split positions and chords without an internal beat', () => {
    const song = songWithChords();
    expect(canSplitChordAtPlayhead(song, 'chord-dm', 1)).toBe(false);
    expect(canSplitChordAtPlayhead(song, 'chord-am', 1)).toBe(true);
    expect(splitChordAtPlayhead(song, 'chord-g', 5.5)).not.toBeNull();
    song.chords = song.chords.map((chord) => chord.id === 'chord-g'
      ? { ...chord, spanBeats: 1 }
      : chord);
    expect(canSplitChordAtPlayhead(song, 'chord-g', 4.5)).toBe(false);
  });

  it('splits without losing or duplicating MIDI events', () => {
    const song = songWithChords();
    const result = splitChordAtPlayhead(song, 'chord-dm', 3, 'test');

    expect(result!.midiEvents).toHaveLength(song.midiEvents.length);
    expect(result!.midiEvents.find((event) => event.id === 'midi-dm')).toMatchObject({
      anchorBeatId: 'beat-3',
      anchorChordId: 'test-chord-dm-right',
      offsetMs: 40
    });
    expect(result!.midiEvents.find((event) => event.id === 'midi-g')).toMatchObject({
      anchorBeatId: 'beat-5',
      anchorChordId: 'chord-g',
      offsetMs: -25
    });
  });

  it('merges previous and keeps the right-clicked chord name/range', () => {
    const song = songWithChords();
    const result = mergeChord(song, 'chord-dm', 'previous');

    expect(result).not.toBeNull();
    expect(result!.survivingChordId).toBe('chord-dm');
    expect(result!.chords.find((chord) => chord.id === 'chord-dm')).toMatchObject({
      canonicalChord: 'Dm',
      beatIndex: 0,
      spanBeats: 4
    });
    expect(result!.chords.some((chord) => chord.id === 'chord-am')).toBe(false);
  });

  it('merges next and keeps the right-clicked chord name/range', () => {
    const song = songWithChords();
    const result = mergeChord(song, 'chord-dm', 'next');

    expect(result).not.toBeNull();
    expect(result!.chords.find((chord) => chord.id === 'chord-dm')).toMatchObject({
      canonicalChord: 'Dm',
      beatIndex: 2,
      spanBeats: 4
    });
    expect(result!.chords.some((chord) => chord.id === 'chord-g')).toBe(false);
  });

  it('moves MIDI from an absorbed chord to the merged chord start', () => {
    const song = songWithChords();
    const result = mergeChord(song, 'chord-dm', 'next');
    const movedG = result!.midiEvents.find((event) => event.id === 'midi-g');

    expect(movedG).toMatchObject({
      anchorBeatId: 'beat-2',
      anchorChordId: 'chord-dm',
      offsetMs: -25,
      rawBytes: [0xf0, 0x7e, 0xf7]
    });
  });

  it('safely disables first/last merge actions', () => {
    const song = songWithChords();
    expect(canMergeChord(song, 'chord-am', 'previous')).toBe(false);
    expect(canMergeChord(song, 'chord-g', 'next')).toBe(false);
    expect(mergeChord(song, 'chord-am', 'previous')).toBeNull();
    expect(mergeChord(song, 'chord-g', 'next')).toBeNull();
  });
});
