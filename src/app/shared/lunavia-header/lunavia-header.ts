import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-lunavia-header',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './lunavia-header.html',
  styleUrl: './lunavia-header.css',
})
export class LunaviaHeader {
  helpOpen = false;
}
