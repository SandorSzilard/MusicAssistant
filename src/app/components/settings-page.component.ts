import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LanguageService, SupportedLanguage } from '../services/language.service';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe],
  templateUrl: './settings-page.component.html',
  styleUrl: './settings-page.component.css'
})
export class SettingsPageComponent {
  private readonly languages = inject(LanguageService);
  readonly supportedLanguages = this.languages.supportedLanguages;
  readonly currentLanguage = this.languages.currentLanguage;

  setLanguage(language: SupportedLanguage): void {
    void this.languages.setLanguage(language);
  }
  @Input() activeMidiDevice = '';
  @Input() activeMidiInputDevice = '';
  @Input() midiTimingCompensationMs = 0;
  @Input() liveLoudnessMatchingEnabled = true;
  @Input() isDesktop = false;
  @Input() version: string | null = null;
  @Input() midiOutputsCount = 0;
  @Input() midiInputsCount = 0;

  @Output() refreshDevices = new EventEmitter<void>();
  @Output() openShortcutHelp = new EventEmitter<void>();
  @Output() openMidiSettings = new EventEmitter<void>();
  @Output() liveLoudnessMatchingChange = new EventEmitter<boolean>();
}
