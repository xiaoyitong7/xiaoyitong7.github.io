export interface ObservatoryProject {
  id: string;
  title: string;
  href: string;
  accent: string;
  coverUrl: string;
  order: number;
}

export type ObservatoryState = 'idle' | 'loading' | 'active' | 'fallback';
