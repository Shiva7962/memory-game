import { Component, OnInit } from '@angular/core';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit {
  userStats: any = null;

  constructor(private authService: AuthService) { }

  ngOnInit() {
    this.authService.getUserStats().subscribe(
      (data) => {
        this.userStats = data;
      },
      (error) => {
        console.error('Failed to grab profile stats', error);
      }
    );
  }

  getLevelKeys(): string[] {
    if (!this.userStats || !this.userStats.levelStats) return [];
    // Sort keys to maintain a consistent order: Easy, Medium, Hard
    const order = ['Easy', 'Medium', 'Hard'];
    return Object.keys(this.userStats.levelStats).sort((a, b) => {
      return order.indexOf(a) - order.indexOf(b);
    });
  }
}
