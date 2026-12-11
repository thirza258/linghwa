import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  readonly base = '/api';

  private params(values?: Record<string, string | number | boolean | null | undefined>): HttpParams {
    let params = new HttpParams();
    if (!values) return params;
    for (const [key, value] of Object.entries(values)) {
      if (value !== null && value !== undefined && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return params;
  }

  get<T>(path: string, query?: Record<string, string | number | boolean | null | undefined>) {
    return this.http.get<T>(`${this.base}${path}`, { params: this.params(query) });
  }

  post<T>(path: string, body: unknown = {}) {
    return this.http.post<T>(`${this.base}${path}`, body);
  }

  put<T>(path: string, body: unknown = {}) {
    return this.http.put<T>(`${this.base}${path}`, body);
  }

  patch<T>(path: string, body: unknown = {}) {
    return this.http.patch<T>(`${this.base}${path}`, body);
  }

  delete<T>(path: string) {
    return this.http.delete<T>(`${this.base}${path}`);
  }

  upload<T>(path: string, file: Blob, filename = 'recording.webm') {
    const data = new FormData();
    data.append('file', file, filename);
    return this.http.post<T>(`${this.base}${path}`, data);
  }
}

export function errorMessage(error: any): string {
  const detail = error?.error?.detail;
  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg || String(item)).join(' ');
  }
  if (typeof detail === 'string') return detail;
  if (error?.status === 0) return 'The API is unreachable. Is the FastAPI server running?';
  return error?.message || 'Something went wrong. Please try again.';
}