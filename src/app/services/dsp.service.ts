import { Injectable } from '@angular/core';
import SignalsmithStretch from 'signalsmith-stretch';

type SignalsmithNode = AudioNode & {
  inputTime: number;

  addBuffers(buffers: Float32Array[]): Promise<number>;

  dropBuffers(): Promise<unknown> | void;

  setUpdateInterval(seconds: number, callback?: () => void): void;

  schedule(options: {
    output?: number;
    active?: boolean;
    input?: number;
    rate?: number;
    semitones?: number;
    tonalityHz?: number;
    formantSemitones?: number;
    formantCompensation?: boolean;
    formantBaseHz?: number;
  }): void;

  start(when?: number): void;
  stop(when?: number): void;
};

export class DspLoadSupersededError extends Error {
  constructor() {
    super('DSP audio load was superseded by a newer request.');
    this.name = 'DspLoadSupersededError';
  }
}

@Injectable({
  providedIn: 'root'
})
export class DspService {
  readonly engine = 'signalsmith-stretch';

  private audioContext: AudioContext | null = null;
  private stretch: SignalsmithNode | null = null;
  private outputGain: GainNode | null = null;
  private loadedAssetUrl: string | null = null;
  private loadGeneration = 0;

  private formantCompensationEnabled = false;

  centsToSemitones(cents: number): number {
    return cents / 100;
  }

  effectivePitchShiftSemitones(transposeSemitones: number, tuningCorrectionCents: number): number {
    return transposeSemitones + this.centsToSemitones(tuningCorrectionCents);
  }

  async loadAudio(assetUrl: string): Promise<number> {
    const generation = ++this.loadGeneration;
    await this.dispose();

    let audioContext: AudioContext | null = null;
    let stretch: SignalsmithNode | null = null;
    let outputGain: GainNode | null = null;

    try {
      this.assertCurrentLoad(generation);

      const response = await fetch(assetUrl);
      this.assertCurrentLoad(generation);
      const arrayBuffer = await response.arrayBuffer();
      this.assertCurrentLoad(generation);

      audioContext = new AudioContext();
      const decoded = await audioContext.decodeAudioData(arrayBuffer.slice(0));
      this.assertCurrentLoad(generation);

      stretch = (await SignalsmithStretch(audioContext)) as SignalsmithNode;
      this.assertCurrentLoad(generation);
      stretch.setUpdateInterval(1 / 60);

      outputGain = audioContext.createGain();
      outputGain.gain.value = 1;

      stretch.connect(outputGain);
      outputGain.connect(audioContext.destination);

      const channels: Float32Array[] = [];

      for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
        channels.push(new Float32Array(decoded.getChannelData(channel)));
      }

      await stretch.addBuffers(channels);
      this.assertCurrentLoad(generation);

      this.audioContext = audioContext;
      this.stretch = stretch;
      this.outputGain = outputGain;
      this.loadedAssetUrl = assetUrl;

      return decoded.duration;
    } catch (error) {
      await this.disposeUncommitted(stretch, outputGain, audioContext);
      throw error;
    }
  }

  isLoadedAsset(assetUrl: string): boolean {
    return this.loadedAssetUrl === assetUrl && this.stretch !== null;
  }

  async play(inputSeconds: number, rate: number, semitones: number): Promise<void> {
    if (!this.audioContext || !this.stretch) {
      throw new Error('DSP audio has not been loaded.');
    }

    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }

    this.stretch.schedule({
      input: Math.max(0, inputSeconds),
      rate,
      semitones,
      formantCompensation: this.formantCompensationEnabled,
      formantBaseHz: 0,
      active: true
    });
  }

  pause(): void {
    this.stretch?.schedule({
      active: false
    });
  }

  seek(inputSeconds: number, rate: number, semitones: number): void {
    this.stretch?.schedule({
      input: Math.max(0, inputSeconds),
      rate,
      semitones,
      formantCompensation: this.formantCompensationEnabled,
      formantBaseHz: 0
    });
  }

  setPitchAndRate(rate: number, semitones: number): void {
    this.stretch?.schedule({
      rate,
      semitones,
      formantCompensation: this.formantCompensationEnabled,
      formantBaseHz: 0
    });
  }

  setOutputGainDb(gainDb: number): void {
    const safeGainDb = Number.isFinite(gainDb) ? Math.min(0, gainDb) : 0;

    const linearGain = Math.pow(10, safeGainDb / 20);

    if (this.outputGain) {
      this.outputGain.gain.value = linearGain;
    }
  }

  setFormantCompensation(enabled: boolean): void {
    this.formantCompensationEnabled = enabled;

    this.stretch?.schedule({
      formantCompensation: enabled,
      formantBaseHz: 0
    });
  }

  currentTime(): number {
    return this.stretch?.inputTime ?? 0;
  }

  async dispose(): Promise<void> {
    const stretch = this.stretch;
    const outputGain = this.outputGain;
    const audioContext = this.audioContext;
    this.stretch = null;
    this.outputGain = null;
    this.audioContext = null;
    this.loadedAssetUrl = null;

    await this.disposeUncommitted(stretch, outputGain, audioContext);
  }

  private assertCurrentLoad(generation: number): void {
    if (generation !== this.loadGeneration) {
      throw new DspLoadSupersededError();
    }
  }

  private async disposeUncommitted(
    stretch: SignalsmithNode | null,
    outputGain: GainNode | null,
    audioContext: AudioContext | null
  ): Promise<void> {
    if (stretch) {
      try {
        stretch.stop();
      } catch {
        // The node may not have started.
      }

      try {
        await stretch.dropBuffers();
      } catch {
        // The node may already have released its buffers.
      }

      try {
        stretch.disconnect();
      } catch {
        // The node may already be disconnected.
      }
    }

    if (outputGain) {
      try {
        outputGain.disconnect();
      } catch {
        // The gain node may already be disconnected.
      }
    }

    if (audioContext && audioContext.state !== 'closed') {
      try {
        await audioContext.close();
      } catch {
        // The context may already be closed.
      }
    }
  }
}
