import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import { User } from './models';

interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly tokenKey = 'mandarin_academy_token';

  readonly user = signal<User | null>(null);
  readonly token = signal<string | null>(this.readToken());
  readonly isAuthenticated = computed(() => !!this.token());
  readonly isStaff = computed(() => ['teacher', 'admin'].includes(this.user()?.role ?? ''));
  readonly isAdmin = computed(() => this.user()?.role === 'admin');
  readonly firstName = computed(() => this.user()?.full_name?.split(' ')[0] ?? 'Learner');
  readonly initials = computed(() => {
    const name = this.user()?.full_name ?? 'MA';
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('');
  });

  private readToken(): string | null {
    try {
      return localStorage.getItem(this.tokenKey);
    } catch {
      return null;
    }
  }

  async restoreSession(): Promise<void> {
    if (!this.token()) return;
    try {
      const user = await firstValueFrom(this.api.get<User>('/auth/me'));
      this.user.set(user);
    } catch {
      this.clearSession();
    }
  }

  async login(email: string, password: string): Promise<User> {
    const response = await firstValueFrom(
      this.api.post<AuthResponse>('/auth/login', { email, password })
    );
    this.applySession(response);
    return response.user;
  }

  async register(payload: {
    full_name: string;
    email: string;
    password: string;
    target_level: number;
    target_script: 'simplified' | 'traditional';
    native_language: string;
  }): Promise<User> {
    const response = await firstValueFrom(this.api.post<AuthResponse>('/auth/register', payload));
    this.applySession(response);
    return response.user;
  }

  updateUser(user: User): void {
    this.user.set(user);
  }

  logout(): void {
    this.clearSession();
    void this.router.navigate(['/']);
  }

  expireSession(): void {
    this.clearSession();
  }

  private applySession(response: AuthResponse): void {
    try {
      localStorage.setItem(this.tokenKey, response.access_token);
    } catch {
      // Private browsing may block storage; the in-memory session still works.
    }
    this.token.set(response.access_token);
    this.user.set(response.user);
  }

  private clearSession(): void {
    try {
      localStorage.removeItem(this.tokenKey);
    } catch {
      // noop
    }
    this.token.set(null);
    this.user.set(null);
  }
}