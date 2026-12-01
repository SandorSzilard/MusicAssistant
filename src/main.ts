import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { provideTranslateLoader, provideTranslateService } from '@ngx-translate/core';
import { AppComponent } from './app/app.component';
import { JsonTranslationLoader } from './app/services/translation-loader';

bootstrapApplication(AppComponent, {
  providers: [
    provideHttpClient(),
    provideTranslateService({
      fallbackLang: 'en',
      lang: 'en',
      loader: provideTranslateLoader(JsonTranslationLoader)
    })
  ]
}).catch(err => console.error(err));
