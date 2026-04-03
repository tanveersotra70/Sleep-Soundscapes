export interface SleepLog {
  id: string;
  startTime: string; // ISO string
  endTime: string; // ISO string
  quality: number; // 1-5
  notes?: string;
  mood?: 'refreshed' | 'tired' | 'groggy' | 'energetic';
  environment?: {
    temperature: number;
    noiseLevel: 'quiet' | 'moderate' | 'noisy';
    lightLevel: 'dark' | 'dim' | 'bright';
  };
}

export interface BedtimeReminder {
  enabled: boolean;
  targetTime: string; // "HH:mm"
  leadTime: number; // minutes before bed
}

export interface SleepStats {
  averageDuration: number;
  averageQuality: number;
  totalLogs: number;
  goalMetCount: number;
  goalSuccessRate: number;
}
