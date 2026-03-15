import { Component, OnInit } from '@angular/core';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {
  levelConfigs = {
    'Easy': { pairs: 4, columns: 4 },
    'Medium': { pairs: 6, columns: 4 },
    'Hard': { pairs: 10, columns: 5 }
  };
  
  currentLevel: 'Easy' | 'Medium' | 'Hard' = 'Medium';
  items: number[] = [];
  allItems: number[] = [];
  
  firstCard = { index: -1, value: -1 };
  secondCard = { index: -1, value: -1 };
  remainingCards: number[] = [];
  moves = 0;
  leaderboard: any[] = [];
  
  timer: any;

  constructor(private authService: AuthService) { }

  ngOnInit() {
    this.restartGame();
    this.fetchLeaderboard(this.currentLevel);
  }

  fetchLeaderboard(level?: string) {
    this.authService.getLeaderboard(level).subscribe(
      (data) => {
        this.leaderboard = data;
      },
      (error) => {
        console.error('Leaderboard error', error);
      }
    );
  }

  shuffle(array: any[]) {
    let currentIndex = array.length, randomIndex;
    while (currentIndex != 0) {
      randomIndex = Math.floor(Math.random() * currentIndex);
      currentIndex--;
      [array[currentIndex], array[randomIndex]] = [array[randomIndex], array[currentIndex]];
    }
    return array;
  }

  restartGame(levelName?: 'Easy' | 'Medium' | 'Hard') {
    if (levelName) {
      this.currentLevel = levelName;
    }
    this.fetchLeaderboard(this.currentLevel);
    const config = this.levelConfigs[this.currentLevel];
    this.items = Array.from({ length: config.pairs }, (_, i) => i + 1);
    this.allItems = this.shuffle([...this.items, ...this.items]);
    this.remainingCards = [...this.items];
    this.moves = 0;
    this.firstCard = { index: -1, value: -1 };
    this.secondCard = { index: -1, value: -1 };
    clearTimeout(this.timer);
  }

  handleClick(index: number, value: number) {
    clearTimeout(this.timer);

    // If the same card is clicked again, reset it
    if (this.firstCard.index === index) {
      this.firstCard = { index: -1, value: -1 };
      this.moves++;
      return; 
    }

    if (this.firstCard.index === -1 || this.secondCard.index !== -1) {
      // Set the clicked card as the first card
      this.firstCard = { index, value };
      this.secondCard = { index: -1, value: -1 };
      this.moves++;
    } else {
      // Set the clicked card as the second card
      this.secondCard = { index, value };
      this.moves++;

      if (this.firstCard.value === value) {
        // Match found, remove from remaining cards
        this.remainingCards = this.remainingCards.filter(card => card !== value);
        
        // Check for victory
        if (this.remainingCards.length === 0) {
          this.authService.saveScore(this.moves, this.currentLevel).subscribe(
            () => {
               this.fetchLeaderboard(this.currentLevel); // refresh leaderboard
            },
            (err) => console.error("Could not save score", err)
          );
        }
      }
    }

    // Flip cards back after 1 second if no match
    this.timer = setTimeout(() => {
      this.firstCard = { index: -1, value: -1 };
      this.secondCard = { index: -1, value: -1 };
    }, 1000);
  }

  isFlipped(index: number, item: number): boolean {
    return this.firstCard.index === index || 
           this.secondCard.index === index || 
           !this.remainingCards.includes(item);
  }
}
