import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/explorar/explorar').then((module) => module.Explorar),
  },
  {
    path: 'sitios',
    loadComponent: () =>
      import('./pages/sitios/sitios').then((module) => module.Sitios),
  },
  {
    path: 'analizar',
    loadComponent: () =>
      import('./pages/analizar/analizar').then((module) => module.Analizar),
  },
  {
    path: 'comparar',
    loadComponent: () =>
      import('./pages/comparar/comparar').then((module) => module.Comparar),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
