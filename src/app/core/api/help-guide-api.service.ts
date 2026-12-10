import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface HelpGuideSummary {
  id: string;
  title: string;
  summary: string;
  route: string;
}

export interface HelpGuideField {
  label: string;
  meaning: string;
  requirement: 'required' | 'conditional' | 'optional';
  condition?: string;
}

export interface HelpGuideStep {
  title: string;
  details: string;
}

export interface HelpGuideSection {
  title: string;
  content?: string[];
  steps?: HelpGuideStep[];
}

export interface HelpGuideWorkflow {
  title: string;
  mermaid: string;
  alt_text: string;
}

export interface HelpGuideTroubleshooting {
  problem: string;
  solution: string;
}

export interface HelpGuidePage extends HelpGuideSummary {
  sections: HelpGuideSection[];
  fields?: HelpGuideField[];
  permissions?: string[];
  troubleshooting?: HelpGuideTroubleshooting[];
  workflow?: HelpGuideWorkflow;
}

interface ApiList<T> {
  data: T[];
}

interface ApiItem<T> {
  data: T;
}

@Injectable({ providedIn: 'root' })
export class HelpGuideApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/help/guides';

  getCatalog(search = ''): Observable<ApiList<HelpGuideSummary>> {
    let params = new HttpParams();
    if (search.trim()) params = params.set('search', search.trim());
    return this.http.get<ApiList<HelpGuideSummary>>(this.baseUrl, { params });
  }

  getPage(pageId: string): Observable<ApiItem<HelpGuidePage>> {
    return this.http.get<ApiItem<HelpGuidePage>>(`${this.baseUrl}/${encodeURIComponent(pageId)}`);
  }
}
