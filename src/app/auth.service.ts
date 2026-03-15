import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private loggedIn = new BehaviorSubject<boolean>(!!localStorage.getItem('token'));

  private apiUrl = 'http://localhost:3000';

  constructor(private http: HttpClient) { }

  isAuthenticated(): boolean {
    return !!localStorage.getItem('token');
  }

  get isLoggedIn() {
    return this.loggedIn.asObservable();
  }

  register(username: string, password: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/register`, { username, password });
  }

  resetPassword(username: string, newPassword: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/reset-password`, { username, newPassword });
  }

  login(username: string, password: string): Observable<boolean> {
    return this.http.post<any>(`${this.apiUrl}/login`, { username, password }).pipe(
      map(response => {
        if (response && response.token) {
          localStorage.setItem('token', response.token);
          this.loggedIn.next(true);
          return true;
        }
        return false;
      })
    );
  }

  logout() {
    this.loggedIn.next(false);
    localStorage.removeItem('token');
  }

  saveScore(moves: number, level: string): Observable<any> {
    const token = localStorage.getItem('token');
    return this.http.post(`${this.apiUrl}/score`, { moves, level }, {
      headers: { Authorization: `Bearer ${token}` }
    });
  }

  getLeaderboard(level?: string): Observable<any[]> {
    const url = level ? `${this.apiUrl}/leaderboard?level=${level}` : `${this.apiUrl}/leaderboard`;
    return this.http.get<any[]>(url);
  }

  getUserStats(): Observable<any> {
    const token = localStorage.getItem('token');
    return this.http.get(`${this.apiUrl}/profile/stats`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  }
}