import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class LunaviaStateService {
  readonly selectedSiteId = signal('site01');
  readonly comparisonSiteId = signal('site04');
  readonly startDate = signal('2026-11-14');
  readonly endDate = signal('2026-12-14');
  readonly marginDegrees = signal(0);

  selectSite(id: string): void {
    this.selectedSiteId.set(id);
  }

  addComparisonSite(id: string): void {
    if (id === this.selectedSiteId()) {
      this.comparisonSiteId.set(id === 'site01' ? 'site04' : 'site01');
      return;
    }
    this.comparisonSiteId.set(id);
  }
}
