import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSong } from '../testing/song.fixture';
import { ApplicationStateService } from './application-state.service';
import { DspService } from './dsp.service';
import { LibraryService } from './library.service';
import { LivePlaybackService } from './live-playback.service';
import { LiveStateService } from './live-state.service';
import { MidiDeviceService } from './midi-device.service';
import { MidiSchedulerService } from './midi-scheduler.service';
import { PracticePlaybackService } from './practice-playback.service';

describe('LivePlaybackService source selection', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    TestBed.resetTestingModule();
  });

  it('loads the current Live playlist song before playback even when Practice had another song loaded', async () => {
    vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());

    let loadedAssetUrl = 'asset://practice-a';
    const calls: string[] = [];
    const dsp = {
      pause: vi.fn(),
      loadAudio: vi.fn(async (assetUrl: string) => {
        loadedAssetUrl = assetUrl;
        calls.push(`load:${assetUrl}`);
        return 60;
      }),
      setOutputGainDb: vi.fn(),
      play: vi.fn(async () => {
        calls.push(`play:${loadedAssetUrl}`);
      }),
      currentTime: vi.fn(() => 0)
    };

    TestBed.configureTestingModule({
      providers: [
        LibraryService,
        LiveStateService,
        ApplicationStateService,
        MidiSchedulerService,
        LivePlaybackService,
        { provide: DspService, useValue: dsp },
        {
          provide: MidiDeviceService,
          useValue: {
            liveLoudnessMatchingEnabled: () => false,
            activeMidiDevice: () => '',
            midiDeviceTimingCompensation: () => ({}),
            sendScheduledMidiEvent: vi.fn()
          }
        },
        {
          provide: PracticePlaybackService,
          useValue: {
            effectiveDspShift: () => 0,
            effectiveBpm: (song: { bpm?: number }) => song.bpm ?? null,
            playCountInClick: vi.fn()
          }
        }
      ]
    });

    const library = TestBed.inject(LibraryService);
    const liveState = TestBed.inject(LiveStateService);
    const playback = TestBed.inject(LivePlaybackService);
    const practiceSong = createSong({ id: 'practice-a', assetUrl: 'asset://practice-a' });
    const liveSong = createSong({ id: 'live-b', fileName: 'Live B.wav', assetUrl: 'asset://live-b' });
    library.songs.set([practiceSong, liveSong]);
    library.select(practiceSong.id);
    liveState.playlist.update((playlist) => ({
      ...playlist,
      entries: [{ id: 'entry-live-b', songId: liveSong.id }]
    }));

    await playback.startLivePlaylist();

    expect(liveState.currentSong()?.id).toBe(liveSong.id);
    expect(dsp.loadAudio).toHaveBeenCalledWith(liveSong.assetUrl);
    expect(calls).toEqual(['load:asset://live-b', 'play:asset://live-b']);
  });
});
