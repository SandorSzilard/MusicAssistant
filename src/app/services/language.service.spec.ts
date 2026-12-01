import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageService } from './language.service';
import { SettingsService } from './settings.service';

describe('LanguageService', () => {
  const settings = {
    load: vi.fn(),
    save: vi.fn()
  };

  beforeEach(() => {
    settings.load.mockReset();
    settings.save.mockReset().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        LanguageService,
        provideTranslateService({ lang: 'en' }),
        { provide: SettingsService, useValue: settings }
      ]
    });
  });

  it('defaults to English and exposes all supported languages', async () => {
    settings.load.mockResolvedValue({ schemaVersion: 1, language: undefined });
    const service = TestBed.inject(LanguageService);

    await service.initialize();

    expect(service.supportedLanguages).toEqual(['en', 'de', 'hu', 'ro']);
    expect(service.currentLanguage()).toBe('en');
  });

  it('restores a persisted supported language', async () => {
    settings.load.mockResolvedValue({ schemaVersion: 1, language: 'hu' });
    const service = TestBed.inject(LanguageService);

    await service.initialize();

    expect(service.currentLanguage()).toBe('hu');
  });

  it('persists language changes', async () => {
    settings.load.mockResolvedValue({ schemaVersion: 1, language: 'en' });
    const service = TestBed.inject(LanguageService);

    await service.setLanguage('de');

    expect(service.currentLanguage()).toBe('de');
    expect(settings.save).toHaveBeenCalledWith({
      schemaVersion: 1,
      language: 'de'
    });
  });
});
