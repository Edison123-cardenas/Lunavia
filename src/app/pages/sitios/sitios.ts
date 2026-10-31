import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { LUNAR_SITES, getLunarSite } from '../../core/lunar-sites';
import { LunaviaStateService } from '../../core/lunavia-state.service';
import { LunaviaHeader } from '../../shared/lunavia-header/lunavia-header';
import { LunarGlobe } from './lunar-globe';
import { LUNAR_SITE_VISUALS } from './lunar-site-visuals';

@Component({
  selector: 'app-sitios',
  standalone: true,
  imports: [CommonModule, LunaviaHeader, LunarGlobe],
  templateUrl: './sitios.html',
  styleUrl: './sitios.css',
})
export class Sitios {
  readonly sites = LUNAR_SITES;
  selectedId: string;

  constructor(
    private readonly state: LunaviaStateService,
    private readonly router: Router,
  ) {
    this.selectedId = state.selectedSiteId();
  }

  get selected() {
    return getLunarSite(this.selectedId);
  }
  get visual() {
    return LUNAR_SITE_VISUALS[this.selectedId];
  }

  select(id: string): void {
    this.selectedId = id;
    this.state.selectSite(id);
  }

  analyze(): void {
    this.state.selectSite(this.selectedId);
    void this.router.navigate(['/analizar']);
  }

  addToComparison(): void {
    this.state.addComparisonSite(this.selectedId);
    void this.router.navigate(['/comparar']);
  }
}
