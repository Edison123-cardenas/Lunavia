import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { LunarDataService } from './core/lunar-data.service';
import { HorizonsLunarDataService } from './core/horizons-lunar-data.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top' })),
    HorizonsLunarDataService,
    { provide: LunarDataService, useExisting: HorizonsLunarDataService },
    provideAppInitializer(() => inject(HorizonsLunarDataService).preload()),
  ],
};
