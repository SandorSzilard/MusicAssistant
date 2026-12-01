import { Injectable, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { SettingsService } from './settings.service';

export type SupportedLanguage = 'en' | 'de' | 'hu' | 'ro';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  readonly supportedLanguages: readonly SupportedLanguage[] = ['en', 'de', 'hu', 'ro'];
  readonly currentLanguage = signal<SupportedLanguage>('en');

  private readonly translate = inject(TranslateService);
  private readonly settings = inject(SettingsService);

  async initialize(): Promise<void> {
    let language: SupportedLanguage = 'en';
    try {
      const loaded = await this.settings.load();
      language = this.normalize(loaded.language);
    } catch {
      language = this.restoreLocalLanguage() ?? 'en';
    }

    if (language === 'en') {
      language = this.restoreLocalLanguage() ?? language;
    }

    await this.setLanguage(language);
  }

  async setLanguage(language: SupportedLanguage): Promise<void> {
    const normalized = this.normalize(language);
    this.currentLanguage.set(normalized);
    this.translate.setFallbackLang('en');
    await new Promise<void>((resolve) => {
      this.translate.use(normalized).subscribe({
        next: () => resolve(),
        error: () => resolve()
      });
    });

    try {
      localStorage.setItem('music-assistant.language', normalized);
    } catch {
      // Native settings remain the persistence source.
    }

    try {
      const loaded = await this.settings.load();
      await this.settings.save({ ...loaded, language: normalized });
    } catch {
      // The in-app language selection remains valid even if settings storage is unavailable.
    }
  }

  private normalize(language: unknown): SupportedLanguage {
    return typeof language === 'string' && this.supportedLanguages.includes(language as SupportedLanguage)
      ? language as SupportedLanguage
      : 'en';
  }

  private restoreLocalLanguage(): SupportedLanguage | null {
    try {
      const language = localStorage.getItem('music-assistant.language');
      return language ? this.normalize(language) : null;
    } catch {
      return null;
    }
  }
}
