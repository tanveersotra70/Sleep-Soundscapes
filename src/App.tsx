import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Moon, 
  Sun, 
  Plus, 
  History, 
  BarChart3, 
  Sparkles, 
  Trash2, 
  Clock, 
  Star,
  Zap,
  Coffee,
  Smile,
  Frown,
  Bell,
  ChevronRight,
  Info,
  BrainCircuit,
  Settings,
  CloudRain,
  Waves,
  Wind,
  Trees,
  Flame,
  CloudLightning,
  Stars,
  Flower2,
  Bird,
  Fan,
  Mountain,
  Cloud,
  BellOff,
  AlarmClock,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Music,
  Loader2,
  Target,
  Download,
  Calendar,
  Thermometer,
  Eye,
  Ear,
  Upload
} from 'lucide-react';
import { 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area,
  ReferenceLine,
  Line,
  Legend
} from 'recharts';
import { format, differenceInMinutes, parseISO, subDays, addMinutes } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleGenAI } from "@google/genai";
import { cn } from './lib/utils';
import { SleepLog, SleepStats, BedtimeReminder } from './types';
import DevAssets from './components/DevAssets';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface AlarmSettings {
  enabled: boolean;
  time: string;
  sound: string;
  volume: number;
  snoozeUntil?: string | null;
}

const soundscapes = [
  { id: 'rain', name: 'Soft Rain', icon: CloudRain, url: 'https://www.soundjay.com/nature/rain-01.mp3' },
  { id: 'ocean', name: 'Ocean Waves', icon: Waves, url: 'https://www.soundjay.com/nature/ocean-wave-1.mp3' },
  { id: 'noise', name: 'White Noise', icon: Wind, url: 'https://www.soundjay.com/misc/sounds/white-noise-01.mp3' },
  { id: 'pink', name: 'Pink Noise', icon: Cloud, url: 'https://www.soundjay.com/misc/sounds/pink-noise-01.mp3' },
  { id: 'brown', name: 'Brown Noise', icon: Mountain, url: 'https://www.soundjay.com/misc/sounds/brown-noise-01.mp3' },
  { id: 'forest', name: 'Forest Night', icon: Trees, url: 'https://www.soundjay.com/nature/forest-01.mp3' },
  { id: 'birds', name: 'Morning Birds', icon: Bird, url: 'https://www.soundjay.com/nature/sounds/birds-1.mp3' },
  { id: 'campfire', name: 'Campfire', icon: Flame, url: 'https://www.soundjay.com/nature/sounds/campfire-1.mp3' },
  { id: 'thunder', name: 'Thunderstorm', icon: CloudLightning, url: 'https://www.soundjay.com/nature/sounds/thunder-1.mp3' },
  { id: 'space', name: 'Deep Space', icon: Stars, url: 'https://www.soundjay.com/misc/sounds/space-ship-hum-01.mp3' },
  { id: 'zen', name: 'Zen Garden', icon: Flower2, url: 'https://www.soundjay.com/nature/sounds/water-stream-1.mp3' },
  { id: 'fan', name: 'Electric Fan', icon: Fan, url: 'https://www.soundjay.com/misc/sounds/fan-01.mp3' },
];

export default function App() {
  const [logs, setLogs] = useState<SleepLog[]>([]);
  const [isLogging, setIsLogging] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [isGeneratingInsight, setIsGeneratingInsight] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const [sleepGoal, setSleepGoal] = useState(8);
  const [isExporting, setIsExporting] = useState(false);
  const [exportStartDate, setExportStartDate] = useState(format(subDays(new Date(), 30), "yyyy-MM-dd"));
  const [exportEndDate, setExportEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('dreamlog_theme');
    return (saved as 'light' | 'dark') || 'dark';
  });

  // Form State
  const [startTime, setStartTime] = useState(format(subDays(new Date(), 1), "yyyy-MM-dd'T'22:00"));
  const [endTime, setEndTime] = useState(format(new Date(), "yyyy-MM-dd'T'07:00"));
  const [quality, setQuality] = useState(3);
  const [notes, setNotes] = useState('');
  const [mood, setMood] = useState<SleepLog['mood']>('refreshed');
  const [reminder, setReminder] = useState<BedtimeReminder>({
    enabled: false,
    targetTime: '22:30',
    leadTime: 30
  });

  // Soundscape State
  const [currentSound, setCurrentSound] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.5);
  const [sleepTimer, setSleepTimer] = useState<number | null>(null);
  const [alarm, setAlarm] = useState<AlarmSettings>(() => {
    const saved = localStorage.getItem('dreamlog_alarm');
    return saved ? JSON.parse(saved) : {
      enabled: false,
      time: '07:00',
      sound: 'birds',
      volume: 0.5
    };
  });
  const [isAlarmRinging, setIsAlarmRinging] = useState(false);
  const [lastRungTime, setLastRungTime] = useState<string | null>(null);
  
  // Sleep Environment State
  const [envTemp, setEnvTemp] = useState(20);
  const [envNoise, setEnvNoise] = useState<'quiet' | 'moderate' | 'noisy'>('quiet');
  const [envLight, setEnvLight] = useState<'dark' | 'dim' | 'bright'>('dark');

  // Custom Sounds State
  const [customSounds, setCustomSounds] = useState<{ id: string, name: string, url: string }[]>(() => {
    const saved = localStorage.getItem('dreamlog_custom_sounds');
    return saved ? JSON.parse(saved) : [];
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const alarmAudioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const alarmCheckRef = useRef<NodeJS.Timeout | null>(null);

  const allSoundscapes = useMemo(() => [
    ...soundscapes,
    ...customSounds.map(s => ({ ...s, icon: Music }))
  ], [customSounds]);

  useEffect(() => {
    localStorage.setItem('dreamlog_custom_sounds', JSON.stringify(customSounds));
  }, [customSounds]);

  useEffect(() => {
    localStorage.setItem('dreamlog_alarm', JSON.stringify(alarm));
  }, [alarm]);

  useEffect(() => {
    if (currentSound) {
      const sound = allSoundscapes.find(s => s.id === currentSound);
      if (sound) {
        if (audioRef.current) {
          audioRef.current.pause();
        }
        audioRef.current = new Audio(sound.url);
        audioRef.current.loop = true;
        audioRef.current.volume = volume;
        if (isPlaying) {
          audioRef.current.play().catch(e => console.error("Audio playback failed", e));
        }
      }
    } else {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    }
    
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [currentSound]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.play().catch(e => console.error("Audio playback failed", e));
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying]);

  useEffect(() => {
    if (sleepTimer !== null && sleepTimer > 0 && isPlaying) {
      timerRef.current = setInterval(() => {
        setSleepTimer(prev => {
          if (prev === null || prev <= 1) {
            setIsPlaying(false);
            if (timerRef.current) clearInterval(timerRef.current);
            return null;
          }
          return prev - 1;
        });
      }, 60000); // Update every minute
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [sleepTimer, isPlaying]);

  useEffect(() => {
    if (alarm.enabled) {
      alarmCheckRef.current = setInterval(() => {
        const now = new Date();
        const currentTime = format(now, 'HH:mm');
        
        const isOriginalTime = currentTime === alarm.time;
        const isSnoozeTime = alarm.snoozeUntil && currentTime === alarm.snoozeUntil;

        if ((isOriginalTime || isSnoozeTime) && !isAlarmRinging && lastRungTime !== currentTime) {
          const sound = allSoundscapes.find(s => s.id === alarm.sound);
          if (sound && !alarmAudioRef.current) {
            setIsAlarmRinging(true);
            setLastRungTime(currentTime);
            alarmAudioRef.current = new Audio(sound.url);
            alarmAudioRef.current.volume = alarm.volume;
            alarmAudioRef.current.loop = true;
            alarmAudioRef.current.play();
            
            // Show notification if possible
            if (Notification.permission === 'granted') {
              new Notification('Wake Up!', {
                body: 'It is time to wake up and start your day.',
                icon: '/favicon.ico'
              });
            }
          }
        }
      }, 10000); // Check every 10 seconds
    } else {
      if (alarmCheckRef.current) clearInterval(alarmCheckRef.current);
      if (alarmAudioRef.current) {
        alarmAudioRef.current.pause();
        alarmAudioRef.current = null;
      }
    }
    return () => {
      if (alarmCheckRef.current) clearInterval(alarmCheckRef.current);
    };
  }, [alarm.enabled, alarm.time, alarm.sound, alarm.volume, alarm.snoozeUntil, isAlarmRinging, lastRungTime, allSoundscapes]);

  const stopAlarm = () => {
    setIsAlarmRinging(false);
    setAlarm(prev => ({ ...prev, snoozeUntil: null }));
    if (alarmAudioRef.current) {
      alarmAudioRef.current.pause();
      alarmAudioRef.current = null;
    }
  };

  const snoozeAlarm = () => {
    const now = new Date();
    const snoozeTime = addMinutes(now, 9);
    const snoozeTimeString = format(snoozeTime, 'HH:mm');
    
    setAlarm(prev => ({ ...prev, snoozeUntil: snoozeTimeString }));
    setIsAlarmRinging(false);
    if (alarmAudioRef.current) {
      alarmAudioRef.current.pause();
      alarmAudioRef.current = null;
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('audio/')) {
      alert("Please upload an audio file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      const newSound = {
        id: `custom-${Date.now()}`,
        name: file.name.replace(/\.[^/.]+$/, ""),
        url: base64
      };
      setCustomSounds(prev => [...prev, newSound]);
    };
    reader.readAsDataURL(file);
  };

  const removeCustomSound = (id: string) => {
    if (currentSound === id) {
      setCurrentSound(null);
      setIsPlaying(false);
    }
    setCustomSounds(prev => prev.filter(s => s.id !== id));
  };

  const toggleSound = (id: string) => {
    if (currentSound === id) {
      setIsPlaying(!isPlaying);
    } else {
      setCurrentSound(id);
      setIsPlaying(true);
    }
  };

  useEffect(() => {
    localStorage.setItem('dreamlog_theme', theme);
  }, [theme]);

  // Load data
  useEffect(() => {
    const savedLogs = localStorage.getItem('dreamlog_data');
    if (savedLogs) {
      try {
        setLogs(JSON.parse(savedLogs));
      } catch (e) {
        console.error("Failed to load logs", e);
      }
    }

    const savedReminder = localStorage.getItem('dreamlog_reminder');
    if (savedReminder) {
      try {
        setReminder(JSON.parse(savedReminder));
      } catch (e) {
        console.error("Failed to load reminder", e);
      }
    }

    const savedGoal = localStorage.getItem('dreamlog_goal');
    if (savedGoal) {
      setSleepGoal(Number(savedGoal));
    }
  }, []);

  // Save data
  useEffect(() => {
    localStorage.setItem('dreamlog_data', JSON.stringify(logs));
  }, [logs]);

  useEffect(() => {
    localStorage.setItem('dreamlog_goal', sleepGoal.toString());
  }, [sleepGoal]);

  // Notification logic
  useEffect(() => {
    if (!reminder.enabled) return;

    const checkReminder = () => {
      const now = new Date();
      const currentHours = now.getHours();
      const currentMinutes = now.getMinutes();

      const [targetHours, targetMinutes] = reminder.targetTime.split(':').map(Number);
      
      // Calculate target time in minutes from start of day
      let targetTotalMinutes = targetHours * 60 + targetMinutes;
      let currentTotalMinutes = currentHours * 60 + currentMinutes;
      
      // Handle cases where reminder might be for the next day (e.g., target is 00:30, lead is 60)
      const reminderTotalMinutes = targetTotalMinutes - reminder.leadTime;
      
      if (currentTotalMinutes === reminderTotalMinutes || (reminderTotalMinutes < 0 && currentTotalMinutes === 1440 + reminderTotalMinutes)) {
        if ("Notification" in window) {
          if (Notification.permission === "granted") {
            new Notification("DreamLog: Bedtime Reminder", {
              body: `Your target bedtime is ${reminder.targetTime}. Time to start winding down!`,
              icon: "/favicon.ico"
            });
          }
        }
      }
    };

    const interval = setInterval(checkReminder, 60000);
    return () => clearInterval(interval);
  }, [reminder]);

  const requestNotificationPermission = async () => {
    if ("Notification" in window) {
      setIsRequestingPermission(true);
      try {
        const permission = await Notification.requestPermission();
        if (permission === "granted") {
          setReminder(prev => ({ ...prev, enabled: true }));
        }
      } catch (error) {
        console.error("Notification permission error:", error);
      } finally {
        setIsRequestingPermission(false);
      }
    }
  };

  useEffect(() => {
    localStorage.setItem('dreamlog_reminder', JSON.stringify(reminder));
  }, [reminder]);

  const stats = useMemo((): SleepStats => {
    if (logs.length === 0) return { averageDuration: 0, averageQuality: 0, totalLogs: 0, goalMetCount: 0, goalSuccessRate: 0 };
    
    const totalMinutes = logs.reduce((acc, log) => {
      return acc + differenceInMinutes(parseISO(log.endTime), parseISO(log.startTime));
    }, 0);
    
    const totalQuality = logs.reduce((acc, log) => acc + log.quality, 0);
    
    const goalMetCount = logs.filter(log => {
      const durationHours = differenceInMinutes(parseISO(log.endTime), parseISO(log.startTime)) / 60;
      return durationHours >= sleepGoal;
    }).length;

    return {
      averageDuration: totalMinutes / logs.length / 60,
      averageQuality: totalQuality / logs.length,
      totalLogs: logs.length,
      goalMetCount,
      goalSuccessRate: (goalMetCount / logs.length) * 100
    };
  }, [logs, sleepGoal]);

  const chartData = useMemo(() => {
    return [...logs]
      .sort((a, b) => parseISO(a.endTime).getTime() - parseISO(b.endTime).getTime())
      .slice(-7)
      .map(log => ({
        date: format(parseISO(log.endTime), 'MMM dd'),
        hours: Number((differenceInMinutes(parseISO(log.endTime), parseISO(log.startTime)) / 60).toFixed(1)),
        quality: log.quality,
        mood: log.mood || 'refreshed'
      }));
  }, [logs]);

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    
    // Simulate a small delay for better UX feedback
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const newLog: SleepLog = {
      id: crypto.randomUUID(),
      startTime,
      endTime,
      quality,
      notes,
      mood,
      environment: {
        temperature: envTemp,
        noiseLevel: envNoise,
        lightLevel: envLight
      }
    };
    setLogs(prev => [...prev, newLog].sort((a, b) => parseISO(b.endTime).getTime() - parseISO(a.endTime).getTime()));
    setIsLogging(false);
    setNotes('');
    setIsSaving(false);
  };

  const deleteLog = (id: string) => {
    setLogs(prev => prev.filter(l => l.id !== id));
  };

  const generateInsight = async () => {
    if (logs.length < 3) {
      setAiInsight("Log at least 3 nights of sleep to get personalized AI insights.");
      return;
    }

    setIsGeneratingInsight(true);
    try {
      const recentLogs = logs.slice(0, 5).map(l => ({
        duration: (differenceInMinutes(parseISO(l.endTime), parseISO(l.startTime)) / 60).toFixed(1),
        quality: l.quality,
        mood: l.mood,
        notes: l.notes,
        environment: l.environment
      }));

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analyze my recent sleep patterns and provide 3 actionable tips to improve my sleep quality. 
        Pay special attention to how my sleep environment (temperature, noise, light) correlates with my sleep quality and duration.
        Recent data: ${JSON.stringify(recentLogs)}. 
        My daily sleep duration goal is ${sleepGoal} hours. 
        My current goal success rate is ${stats.goalSuccessRate.toFixed(1)}%.
        Keep it concise, encouraging, and professional.`,
      });

      setAiInsight(response.text || "Unable to generate insights at this time.");
    } catch (error) {
      console.error("AI Insight Error:", error);
      setAiInsight("Sorry, I couldn't analyze your sleep right now. Please try again later.");
    } finally {
      setIsGeneratingInsight(false);
    }
  };

  const handleExportCSV = () => {
    setIsExporting(true);
    try {
      const filteredLogs = logs.filter(log => {
        const logDate = format(parseISO(log.endTime), 'yyyy-MM-dd');
        return logDate >= exportStartDate && logDate <= exportEndDate;
      });

      if (filteredLogs.length === 0) {
        alert("No logs found for the selected date range.");
        return;
      }

      const headers = ["Date", "Bedtime", "Wake Up", "Duration (hrs)", "Quality", "Mood", "Temp (°C)", "Noise", "Light", "Notes"];
      const rows = filteredLogs.map(log => {
        const duration = differenceInMinutes(parseISO(log.endTime), parseISO(log.startTime)) / 60;
        return [
          format(parseISO(log.endTime), 'yyyy-MM-dd'),
          format(parseISO(log.startTime), 'HH:mm'),
          format(parseISO(log.endTime), 'HH:mm'),
          duration.toFixed(1),
          log.quality,
          log.mood || 'N/A',
          log.environment?.temperature || 'N/A',
          log.environment?.noiseLevel || 'N/A',
          log.environment?.lightLevel || 'N/A',
          `"${(log.notes || '').replace(/"/g, '""')}"`
        ];
      });

      const csvContent = [
        headers.join(","),
        ...rows.map(row => row.join(","))
      ].join("\n");

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `dreamlog_export_${exportStartDate}_to_${exportEndDate}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Export failed:", error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className={cn(
      "min-h-screen font-sans selection:bg-indigo-500/30 transition-colors duration-300",
      theme === 'dark' ? "bg-[#0a0a12] text-slate-100" : "bg-slate-50 text-slate-900"
    )}>
      {/* Background Glow */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className={cn(
          "absolute -top-[10%] -left-[10%] w-[40%] h-[40%] blur-[120px] rounded-full",
          theme === 'dark' ? "bg-indigo-900/20" : "bg-indigo-500/10"
        )} />
        <div className={cn(
          "absolute top-[20%] -right-[10%] w-[30%] h-[30%] blur-[100px] rounded-full",
          theme === 'dark' ? "bg-purple-900/10" : "bg-purple-500/5"
        )} />
      </div>

      <div className="relative max-w-2xl mx-auto px-6 py-12">
        {/* Alarm Ringing Overlay */}
        <AnimatePresence>
          {isAlarmRinging && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-slate-900/80 backdrop-blur-md"
            >
              <div className="bg-white dark:bg-[#1e1e2e] p-8 rounded-[40px] shadow-2xl border border-emerald-500/30 text-center max-w-sm w-full space-y-6">
                <div className="relative mx-auto w-24 h-24">
                  <motion.div 
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 1, repeat: Infinity }}
                    className="absolute inset-0 bg-emerald-500/20 rounded-full"
                  />
                  <div className="relative flex items-center justify-center w-full h-full bg-emerald-500 rounded-full text-white">
                    <AlarmClock className="w-12 h-12" />
                  </div>
                </div>
                <div className="space-y-2">
                  <h2 className="text-3xl font-bold">Wake Up!</h2>
                  <p className="text-slate-500 dark:text-slate-400">It's {format(new Date(), 'HH:mm')}. Time to start your day.</p>
                </div>
                <div className="flex flex-col gap-3">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={snoozeAlarm}
                    className="w-full py-4 bg-indigo-500 hover:bg-indigo-400 text-white rounded-2xl font-bold text-lg shadow-lg shadow-indigo-500/20 transition-all"
                  >
                    Snooze (9m)
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={stopAlarm}
                    className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-white rounded-2xl font-bold text-lg shadow-lg shadow-emerald-500/20 transition-all"
                  >
                    Stop Alarm
                  </motion.button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Header */}
        <header className="flex items-center justify-between mb-12">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-600/20">
              <Moon className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">DreamLog</h1>
              <p className={cn("text-sm", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Master your rest</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <motion.button 
              whileHover={{ scale: 1.1, rotate: 5 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className={cn(
                "p-3 rounded-full transition-all border",
                theme === 'dark' 
                  ? "bg-white/5 hover:bg-white/10 border-white/10 text-amber-400" 
                  : "bg-white hover:bg-slate-100 border-slate-200 text-slate-600 shadow-sm"
              )}
            >
              {theme === 'dark' ? <Sun className="w-6 h-6" /> : <Moon className="w-6 h-6" />}
            </motion.button>
            <motion.button 
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => setIsLogging(true)}
              className={cn(
                "p-3 rounded-full transition-all border",
                theme === 'dark' 
                  ? "bg-white/5 hover:bg-white/10 border-white/10 text-white" 
                  : "bg-white hover:bg-slate-100 border-slate-200 text-slate-900 shadow-sm"
              )}
            >
              <Plus className="w-6 h-6" />
            </motion.button>
          </div>
        </header>

        {/* Main Dashboard */}
        <main className="space-y-8">
          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <motion.div 
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -4 }}
              className={cn(
                "p-6 rounded-3xl border backdrop-blur-sm transition-shadow hover:shadow-xl hover:shadow-indigo-500/5",
                theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200 shadow-sm"
              )}
            >
              <div className={cn("flex items-center gap-2 mb-2", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                <Clock className="w-4 h-4" />
                <span className="text-xs font-medium uppercase tracking-wider">Avg. Duration</span>
              </div>
              <div className="flex items-baseline gap-1">
                <motion.span 
                  key={stats.averageDuration}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-3xl font-bold"
                >
                  {stats.averageDuration.toFixed(1)}
                </motion.span>
                <span className={cn("text-sm", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>hrs</span>
              </div>
            </motion.div>

            <motion.div 
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              whileHover={{ y: -4 }}
              className={cn(
                "p-6 rounded-3xl border backdrop-blur-sm transition-shadow hover:shadow-xl hover:shadow-amber-500/5",
                theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200 shadow-sm"
              )}
            >
              <div className={cn("flex items-center gap-2 mb-2", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                <Star className="w-4 h-4" />
                <span className="text-xs font-medium uppercase tracking-wider">Avg. Quality</span>
              </div>
              <div className="flex items-baseline gap-1">
                <motion.span 
                  key={stats.averageQuality}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-3xl font-bold"
                >
                  {stats.averageQuality.toFixed(1)}
                </motion.span>
                <span className={cn("text-sm", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>/ 5</span>
              </div>
            </motion.div>

            <motion.div 
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              whileHover={{ y: -4 }}
              className={cn(
                "p-6 rounded-3xl border backdrop-blur-sm transition-shadow hover:shadow-xl hover:shadow-emerald-500/5",
                theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200 shadow-sm"
              )}
            >
              <div className={cn("flex items-center gap-2 mb-2", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                <Target className="w-4 h-4" />
                <span className="text-xs font-medium uppercase tracking-wider">Goal Progress</span>
              </div>
              <div className="flex items-baseline gap-1">
                <motion.span 
                  key={stats.goalSuccessRate}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-3xl font-bold"
                >
                  {stats.goalSuccessRate.toFixed(0)}%
                </motion.span>
                <span className={cn("text-sm", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>hit</span>
              </div>
              <div className={cn("mt-3 h-2 w-full rounded-full overflow-hidden relative", theme === 'dark' ? "bg-white/5" : "bg-slate-100")}>
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${stats.goalSuccessRate}%` }}
                  transition={{ 
                    type: "spring", 
                    stiffness: 40, 
                    damping: 15,
                    mass: 1
                  }}
                  className="h-full bg-gradient-to-r from-indigo-500 via-indigo-400 to-emerald-400 relative rounded-full"
                >
                  {/* Animated glow at the leading edge */}
                  <motion.div 
                    animate={{ 
                      opacity: [0.5, 1, 0.5],
                      scale: [1, 1.5, 1]
                    }}
                    transition={{ 
                      duration: 2,
                      repeat: Infinity,
                      ease: "easeInOut"
                    }}
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 bg-white rounded-full blur-[2px] shadow-[0_0_10px_rgba(255,255,255,0.9)]"
                  />
                </motion.div>
              </div>
            </motion.div>
          </div>

          {/* Sleep Goal & Reminder Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className={cn(
              "p-6 rounded-3xl border backdrop-blur-sm",
              theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200 shadow-sm"
            )}>
              <div className="flex items-center gap-2 mb-6">
                <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Sleep Goal</h2>
                  <p className={cn("text-xs", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Set your target daily rest</p>
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className={cn("text-sm font-medium", theme === 'dark' ? "text-slate-300" : "text-slate-700")}>Daily Target</span>
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => setSleepGoal(prev => Math.max(4, prev - 0.5))}
                      className={cn(
                        "w-8 h-8 flex items-center justify-center rounded-lg transition-colors",
                        theme === 'dark' ? "bg-white/5 hover:bg-white/10" : "bg-slate-100 hover:bg-slate-200"
                      )}
                    >
                      -
                    </button>
                    <span className="text-lg font-bold w-12 text-center">{sleepGoal}h</span>
                    <button 
                      onClick={() => setSleepGoal(prev => Math.min(12, prev + 0.5))}
                      className={cn(
                        "w-8 h-8 flex items-center justify-center rounded-lg transition-colors",
                        theme === 'dark' ? "bg-white/5 hover:bg-white/10" : "bg-slate-100 hover:bg-slate-200"
                      )}
                    >
                      +
                    </button>
                  </div>
                </div>
                <input 
                  type="range" 
                  min="4" 
                  max="12" 
                  step="0.5"
                  value={sleepGoal}
                  onChange={(e) => setSleepGoal(Number(e.target.value))}
                  className={cn(
                    "w-full accent-indigo-500 h-1.5 rounded-full appearance-none cursor-pointer",
                    theme === 'dark' ? "bg-white/5" : "bg-slate-200"
                  )}
                />
                <p className={cn("text-[10px] text-center italic", theme === 'dark' ? "text-slate-500" : "text-slate-400")}>
                  Most adults need 7-9 hours of sleep per night.
                </p>
              </div>
            </section>

            <section className={cn(
              "p-6 rounded-3xl border backdrop-blur-sm",
              theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200 shadow-sm"
            )}>
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <div className={cn(
                    "p-2 rounded-xl transition-colors",
                    reminder.enabled ? "bg-indigo-500/20 text-indigo-400" : (theme === 'dark' ? "bg-white/5 text-slate-500" : "bg-slate-100 text-slate-400")
                  )}>
                    <Bell className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold">Bedtime Reminder</h2>
                    <p className={cn("text-xs", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Get notified when it's time</p>
                  </div>
                </div>
                <button
                  onClick={() => setReminder(prev => ({ ...prev, enabled: !prev.enabled }))}
                  className={cn(
                    "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none",
                    reminder.enabled ? "bg-indigo-600" : (theme === 'dark' ? "bg-white/10" : "bg-slate-200")
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                      reminder.enabled ? "translate-x-6" : "translate-x-1"
                    )}
                  />
                </button>
              </div>

              <AnimatePresence>
                {reminder.enabled && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className={cn("grid grid-cols-2 gap-4 pt-4 border-t", theme === 'dark' ? "border-white/5" : "border-slate-100")}>
                      <div className="space-y-2">
                        <label className={cn("text-[10px] font-medium uppercase tracking-wider", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Time</label>
                        <input
                          type="time"
                          value={reminder.targetTime}
                          onChange={(e) => setReminder(prev => ({ ...prev, targetTime: e.target.value }))}
                          className={cn(
                            "w-full border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 transition-colors",
                            theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200"
                          )}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className={cn("text-[10px] font-medium uppercase tracking-wider", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Lead</label>
                        <select
                          value={reminder.leadTime}
                          onChange={(e) => setReminder(prev => ({ ...prev, leadTime: Number(e.target.value) }))}
                          className={cn(
                            "w-full border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 transition-colors appearance-none",
                            theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200"
                          )}
                        >
                          <option value={15} className={theme === 'dark' ? "bg-[#161625]" : "bg-white"}>15m</option>
                          <option value={30} className={theme === 'dark' ? "bg-[#161625]" : "bg-white"}>30m</option>
                          <option value={45} className={theme === 'dark' ? "bg-[#161625]" : "bg-white"}>45m</option>
                          <option value={60} className={theme === 'dark' ? "bg-[#161625]" : "bg-white"}>1h</option>
                        </select>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </div>

          {/* Sleep Environment Section */}
          <section className={cn(
            "p-6 rounded-3xl border backdrop-blur-sm",
            theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200 shadow-sm"
          )}>
            <div className="flex items-center gap-2 mb-6">
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">Sleep Environment</h2>
                <p className={cn("text-xs", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Log your current surroundings</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Temperature */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Thermometer className="w-4 h-4 text-orange-400" />
                    <span className={cn("text-sm font-medium", theme === 'dark' ? "text-slate-300" : "text-slate-700")}>Temperature</span>
                  </div>
                  <span className="text-sm font-bold">{envTemp}°C</span>
                </div>
                <input 
                  type="range" 
                  min="15" 
                  max="30" 
                  step="0.5"
                  value={envTemp}
                  onChange={(e) => setEnvTemp(Number(e.target.value))}
                  className={cn(
                    "w-full accent-orange-500 h-1.5 rounded-full appearance-none cursor-pointer",
                    theme === 'dark' ? "bg-white/5" : "bg-slate-200"
                  )}
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>Cool (15°)</span>
                  <span>Warm (30°)</span>
                </div>
              </div>

              {/* Noise Level */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Ear className="w-4 h-4 text-blue-400" />
                  <span className={cn("text-sm font-medium", theme === 'dark' ? "text-slate-300" : "text-slate-700")}>Noise Level</span>
                </div>
                <div className="flex p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                  {(['quiet', 'moderate', 'noisy'] as const).map((level) => (
                    <button
                      key={level}
                      onClick={() => setEnvNoise(level)}
                      className={cn(
                        "flex-1 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all",
                        envNoise === level 
                          ? "bg-white dark:bg-white/10 shadow-sm text-blue-500" 
                          : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                      )}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              {/* Light Exposure */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-purple-400" />
                  <span className={cn("text-sm font-medium", theme === 'dark' ? "text-slate-300" : "text-slate-700")}>Light Exposure</span>
                </div>
                <div className="flex p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                  {(['dark', 'dim', 'bright'] as const).map((level) => (
                    <button
                      key={level}
                      onClick={() => setEnvLight(level)}
                      className={cn(
                        "flex-1 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all",
                        envLight === level 
                          ? "bg-white dark:bg-white/10 shadow-sm text-purple-500" 
                          : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                      )}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Wake Up Alarm Section */}
          <section className={cn(
            "p-6 rounded-3xl border backdrop-blur-sm mb-6",
            theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200 shadow-sm"
          )}>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <div className={cn(
                  "p-2 rounded-xl transition-colors",
                  alarm.enabled ? "bg-emerald-500/20 text-emerald-400" : (theme === 'dark' ? "bg-white/5 text-slate-500" : "bg-slate-100 text-slate-400")
                )}>
                  <AlarmClock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Wake Up Alarm</h2>
                  <p className={cn("text-xs", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Start your day right</p>
                </div>
              </div>
              <button
                onClick={() => setAlarm(prev => ({ ...prev, enabled: !prev.enabled }))}
                className={cn(
                  "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none",
                  alarm.enabled ? "bg-emerald-600" : (theme === 'dark' ? "bg-white/10" : "bg-slate-200")
                )}
              >
                <span
                  className={cn(
                    "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                    alarm.enabled ? "translate-x-6" : "translate-x-1"
                  )}
                />
              </button>
            </div>

            <AnimatePresence>
              {alarm.enabled && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className={cn("grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t", theme === 'dark' ? "border-white/5" : "border-slate-100")}>
                    <div className="space-y-2">
                      <label className={cn("text-[10px] font-medium uppercase tracking-wider", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Alarm Time</label>
                      <input
                        type="time"
                        value={alarm.time}
                        onChange={(e) => setAlarm(prev => ({ ...prev, time: e.target.value }))}
                        className={cn(
                          "w-full border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500 transition-colors",
                          theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200"
                        )}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className={cn("text-[10px] font-medium uppercase tracking-wider", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Alarm Sound</label>
                      <select
                        value={alarm.sound}
                        onChange={(e) => setAlarm(prev => ({ ...prev, sound: e.target.value }))}
                        className={cn(
                          "w-full border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-emerald-500 transition-colors appearance-none",
                          theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200"
                        )}
                      >
                        {allSoundscapes.map(s => (
                          <option key={s.id} value={s.id} className={theme === 'dark' ? "bg-[#161625]" : "bg-white"}>{s.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className={cn("text-[10px] font-medium uppercase tracking-wider", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Volume</label>
                      <div className="flex items-center gap-3 h-9">
                        <VolumeX className="w-4 h-4 text-slate-500" />
                        <input 
                          type="range" 
                          min="0" 
                          max="1" 
                          step="0.1"
                          value={alarm.volume}
                          onChange={(e) => setAlarm(prev => ({ ...prev, volume: Number(e.target.value) }))}
                          className="flex-1 accent-emerald-500 h-1 rounded-full appearance-none bg-slate-200 dark:bg-white/10"
                        />
                        <Volume2 className="w-4 h-4 text-emerald-400" />
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* Chart Section */}
          <section className={cn(
            "p-6 rounded-3xl border backdrop-blur-sm",
            theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200 shadow-sm"
          )}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-indigo-400" />
                Sleep Trends
              </h2>
              <span className={cn("text-xs", theme === 'dark' ? "text-slate-500" : "text-slate-400")}>Last 7 Nights</span>
            </div>
            
            <div className="h-[200px] w-full">
              {logs.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="colorHours" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? "#ffffff10" : "#00000010"} />
                    <XAxis 
                      dataKey="date" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fill: theme === 'dark' ? '#94a3b8' : '#64748b', fontSize: 12 }}
                      dy={10}
                    />
                    <YAxis 
                      yAxisId="left"
                      hide 
                      domain={[0, (dataMax: number) => Math.max(dataMax + 2, sleepGoal + 1)]} 
                    />
                    <YAxis 
                      yAxisId="right"
                      hide 
                      domain={[0, 5]} 
                    />
                    <ReferenceLine 
                      yAxisId="left"
                      y={sleepGoal} 
                      stroke="#fbbf24" 
                      strokeDasharray="3 3" 
                      label={{ 
                        value: 'Goal', 
                        position: 'right', 
                        fill: '#fbbf24', 
                        fontSize: 10,
                        fontWeight: 'bold'
                      }} 
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: theme === 'dark' ? '#1e1e2e' : '#ffffff', 
                        border: theme === 'dark' ? '1px solid #ffffff10' : '1px solid #e2e8f0',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: theme === 'dark' ? '#fff' : '#000'
                      }}
                      itemStyle={{ color: theme === 'dark' ? '#fff' : '#000' }}
                      formatter={(value: any, name: string, props: any) => {
                        if (name === 'hours') return [`${value} hrs`, 'Duration'];
                        if (name === 'quality') return [`${value}/5`, 'Quality'];
                        return [value, name];
                      }}
                      labelFormatter={(label, payload) => {
                        if (payload && payload.length > 0) {
                          const data = payload[0].payload;
                          const moodLabel = data.mood ? ` - Mood: ${data.mood}` : '';
                          return `${label}${moodLabel}`;
                        }
                        return label;
                      }}
                    />
                    <Legend 
                      verticalAlign="top" 
                      height={36}
                      iconType="circle"
                      formatter={(value) => (
                        <span className={cn("text-xs font-medium", theme === 'dark' ? "text-slate-300" : "text-slate-600")}>
                          {value === 'hours' ? 'Duration' : 'Quality'}
                        </span>
                      )}
                    />
                    <Area 
                      yAxisId="left"
                      type="monotone" 
                      dataKey="hours" 
                      stroke="#6366f1" 
                      strokeWidth={3}
                      fillOpacity={1} 
                      fill="url(#colorHours)"
                      dot={(props: any) => {
                        const { cx, cy, payload } = props;
                        const moodColors: Record<string, string> = {
                          energetic: '#fbbf24',
                          refreshed: '#34d399',
                          tired: '#f87171',
                          groggy: '#a78bfa'
                        };
                        return (
                          <circle 
                            key={`dot-${payload.date}`}
                            cx={cx} 
                            cy={cy} 
                            r={5} 
                            fill={moodColors[payload.mood] || '#6366f1'} 
                            stroke={theme === 'dark' ? "#1e1e2e" : "#ffffff"}
                            strokeWidth={2}
                          />
                        );
                      }}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="quality"
                      stroke="#10b981"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      dot={{ r: 3, fill: "#10b981", strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: "#10b981", stroke: "#fff", strokeWidth: 2 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className={cn("h-full flex flex-col items-center justify-center gap-2", theme === 'dark' ? "text-slate-500" : "text-slate-400")}>
                  <Info className="w-8 h-8 opacity-20" />
                  <p className="text-sm">No data to display yet</p>
                </div>
              )}
            </div>

            {/* Mood Legend */}
            {logs.length > 0 && (
              <div className={cn("mt-6 flex flex-wrap justify-center gap-4 border-t pt-4", theme === 'dark' ? "border-white/5" : "border-slate-100")}>
                {[
                  { label: 'Energetic', color: '#fbbf24' },
                  { label: 'Refreshed', color: '#34d399' },
                  { label: 'Tired', color: '#f87171' },
                  { label: 'Groggy', color: '#a78bfa' }
                ].map((item) => (
                  <div key={item.label} className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className={cn("text-[10px] uppercase tracking-wider font-medium", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>{item.label}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* AI Insights Section */}
          <section className={cn(
            "relative overflow-hidden p-6 rounded-3xl border",
            theme === 'dark' ? "bg-indigo-600/10 border-indigo-500/20" : "bg-indigo-50 border-indigo-100"
          )}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-400" />
                AI Sleep Coach
              </h2>
              <motion.button 
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={generateInsight}
                disabled={isGeneratingInsight}
                className="text-xs font-medium bg-indigo-500 hover:bg-indigo-400 text-white px-3 py-1.5 rounded-full transition-all disabled:opacity-50 flex items-center gap-2"
              >
                {isGeneratingInsight ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  'Get Insight'
                )}
              </motion.button>
            </div>

            <div className="min-h-[60px] flex items-center">
              {isGeneratingInsight ? (
                <div className="w-full space-y-2">
                  <motion.div 
                    animate={{ opacity: [0.3, 0.6, 0.3] }}
                    transition={{ repeat: Infinity, duration: 1.5 }}
                    className={cn("h-3 rounded-full w-3/4", theme === 'dark' ? "bg-indigo-400/20" : "bg-indigo-200")} 
                  />
                  <motion.div 
                    animate={{ opacity: [0.3, 0.6, 0.3] }}
                    transition={{ repeat: Infinity, duration: 1.5, delay: 0.2 }}
                    className={cn("h-3 rounded-full w-1/2", theme === 'dark' ? "bg-indigo-400/20" : "bg-indigo-200")} 
                  />
                  <motion.div 
                    animate={{ opacity: [0.3, 0.6, 0.3] }}
                    transition={{ repeat: Infinity, duration: 1.5, delay: 0.4 }}
                    className={cn("h-3 rounded-full w-2/3", theme === 'dark' ? "bg-indigo-400/20" : "bg-indigo-200")} 
                  />
                </div>
              ) : aiInsight ? (
                <div className={cn("text-sm whitespace-pre-wrap leading-relaxed", theme === 'dark' ? "text-slate-200" : "text-slate-700")}>
                  {aiInsight}
                </div>
              ) : (
                <p className={cn("text-sm italic", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                  "Consistency is key. Try to go to bed at the same time every night."
                </p>
              )}
            </div>
          </section>

          {/* Bedtime Reminders Section */}
          <section className={cn(
            "p-6 rounded-3xl border backdrop-blur-sm",
            theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200 shadow-sm"
          )}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Bell className="w-5 h-5 text-amber-400" />
                Bedtime Reminders
              </h2>
              <div className="flex items-center gap-2">
                <span className={cn("text-xs", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                  {isRequestingPermission ? 'Requesting...' : (reminder.enabled ? 'On' : 'Off')}
                </span>
                <motion.button 
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    if (!reminder.enabled && Notification.permission !== 'granted') {
                      requestNotificationPermission();
                    } else {
                      setReminder(prev => ({ ...prev, enabled: !prev.enabled }));
                    }
                  }}
                  disabled={isRequestingPermission}
                  className={cn(
                    "w-10 h-5 rounded-full relative transition-colors disabled:opacity-50",
                    reminder.enabled ? "bg-indigo-600" : (theme === 'dark' ? "bg-slate-700" : "bg-slate-200")
                  )}
                >
                  {isRequestingPermission ? (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Loader2 className="w-3 h-3 text-white animate-spin" />
                    </div>
                  ) : (
                    <div className={cn(
                      "absolute top-1 w-3 h-3 bg-white rounded-full transition-all",
                      reminder.enabled ? "left-6" : "left-1"
                    )} />
                  )}
                </motion.button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Target Bedtime</p>
                  <p className={cn("text-xs", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>When you want to be asleep</p>
                </div>
                <input 
                  type="time" 
                  value={reminder.targetTime}
                  onChange={(e) => setReminder(prev => ({ ...prev, targetTime: e.target.value }))}
                  className={cn(
                    "border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-colors",
                    theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200"
                  )}
                />
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">Remind me before</p>
                <div className="grid grid-cols-4 gap-2">
                  {[15, 30, 45, 60].map((mins) => (
                    <button
                      key={mins}
                      onClick={() => setReminder(prev => ({ ...prev, leadTime: mins }))}
                      className={cn(
                        "py-2 rounded-xl border text-xs font-medium transition-all",
                        reminder.leadTime === mins 
                          ? "bg-indigo-600 border-indigo-500 text-white" 
                          : (theme === 'dark' ? "bg-white/5 border-white/10 text-slate-400 hover:bg-white/10" : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100")
                      )}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Sleep Soundscapes Section */}
          <section className={cn(
            "p-6 rounded-3xl border backdrop-blur-sm",
            theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200 shadow-sm"
          )}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Music className="w-5 h-5 text-emerald-400" />
                Sleep Soundscapes
              </h2>
              <div className="flex items-center gap-3">
                <label className={cn(
                  "flex items-center gap-2 px-3 py-1.5 rounded-xl border cursor-pointer transition-all text-[10px] font-bold uppercase tracking-wider",
                  theme === 'dark' ? "bg-white/5 border-white/10 text-slate-400 hover:bg-white/10" : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
                )}>
                  <Upload className="w-3 h-3" />
                  Upload
                  <input type="file" accept="audio/*" onChange={handleFileUpload} className="hidden" />
                </label>
                {currentSound && (
                  <div className="flex items-center gap-3">
                    <button 
                      onClick={() => setIsPlaying(!isPlaying)}
                      className="p-2 bg-indigo-500 hover:bg-indigo-400 text-white rounded-full transition-colors"
                    >
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                    <div className="flex items-center gap-2 group">
                      <button 
                        onClick={() => setSleepTimer(prev => prev === null ? 30 : (prev === 60 ? null : prev + 15))}
                        className={cn(
                          "flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-all",
                          sleepTimer !== null 
                            ? "bg-indigo-500 text-white" 
                            : (theme === 'dark' ? "bg-white/5 text-slate-400 hover:bg-white/10" : "bg-slate-100 text-slate-500 hover:bg-slate-200")
                        )}
                      >
                        <Clock className="w-3 h-3" />
                        {sleepTimer !== null ? `${sleepTimer}m` : 'Timer'}
                      </button>
                      <button onClick={() => setVolume(v => v === 0 ? 0.5 : 0)}>
                        {volume === 0 ? <VolumeX className={cn("w-4 h-4", theme === 'dark' ? "text-slate-400" : "text-slate-500")} /> : <Volume2 className="w-4 h-4 text-indigo-400" />}
                      </button>
                      <input 
                        type="range" 
                        min="0" 
                        max="1" 
                        step="0.01" 
                        value={volume}
                        onChange={(e) => setVolume(parseFloat(e.target.value))}
                        className={cn(
                          "w-16 h-1 rounded-lg appearance-none cursor-pointer accent-indigo-500",
                          theme === 'dark' ? "bg-white/10" : "bg-slate-200"
                        )}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {allSoundscapes.map((sound) => {
                const Icon = sound.icon;
                const isActive = currentSound === sound.id;
                const isCustom = sound.id.startsWith('custom-');
                return (
                  <motion.div
                    key={sound.id}
                    className="relative group"
                  >
                    <motion.button
                      whileHover={{ scale: 1.02, y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => toggleSound(sound.id)}
                      className={cn(
                        "w-full flex flex-col items-center gap-3 p-4 rounded-2xl border transition-all",
                        isActive 
                          ? "bg-indigo-500/20 border-indigo-500/50 text-white" 
                          : (theme === 'dark' ? "bg-white/5 border-white/10 text-slate-400 hover:bg-white/10 hover:border-white/20" : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100 hover:border-slate-300")
                      )}
                    >
                      <div className={cn(
                        "p-3 rounded-xl transition-colors",
                        isActive ? "bg-indigo-50 text-indigo-600" : (theme === 'dark' ? "bg-white/5 text-slate-400" : "bg-white text-slate-400")
                      )}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className="text-xs font-medium truncate w-full text-center">{sound.name}</span>
                      {isActive && isPlaying && (
                        <div className="flex gap-0.5 h-3 items-end">
                          <motion.div 
                            animate={{ height: [4, 12, 4] }} 
                            transition={{ repeat: Infinity, duration: 0.6 }}
                            className="w-0.5 bg-indigo-400 rounded-full" 
                          />
                          <motion.div 
                            animate={{ height: [8, 4, 8] }} 
                            transition={{ repeat: Infinity, duration: 0.8 }}
                            className="w-0.5 bg-indigo-400 rounded-full" 
                          />
                          <motion.div 
                            animate={{ height: [6, 10, 6] }} 
                            transition={{ repeat: Infinity, duration: 0.7 }}
                            className="w-0.5 bg-indigo-400 rounded-full" 
                          />
                        </div>
                      )}
                    </motion.button>
                    {isCustom && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeCustomSound(sound.id);
                        }}
                        className="absolute -top-2 -right-2 p-1.5 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </section>

          {/* Export Section */}
          <section className={cn(
            "p-6 rounded-3xl border backdrop-blur-sm",
            theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200 shadow-sm"
          )}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Download className="w-5 h-5 text-indigo-400" />
                Export Data
              </h2>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
              <div className="space-y-2">
                <label className={cn("text-[10px] font-medium uppercase tracking-wider flex items-center gap-1", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                  <Calendar className="w-3 h-3" /> Start Date
                </label>
                <input 
                  type="date" 
                  value={exportStartDate}
                  onChange={(e) => setExportStartDate(e.target.value)}
                  className={cn(
                    "w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors",
                    theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200"
                  )}
                />
              </div>
              <div className="space-y-2">
                <label className={cn("text-[10px] font-medium uppercase tracking-wider flex items-center gap-1", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                  <Calendar className="w-3 h-3" /> End Date
                </label>
                <input 
                  type="date" 
                  value={exportEndDate}
                  onChange={(e) => setExportEndDate(e.target.value)}
                  className={cn(
                    "w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 transition-colors",
                    theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200"
                  )}
                />
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              onClick={handleExportCSV}
              disabled={isExporting || logs.length === 0}
              className="w-full py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-lg shadow-indigo-600/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="w-5 h-5" />
                  Download CSV
                </>
              )}
            </motion.button>
          </section>

          {/* Recent Logs List */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <History className={cn("w-5 h-5", theme === 'dark' ? "text-slate-400" : "text-slate-500")} />
                Recent Logs
              </h2>
              <button 
                onClick={() => setShowHistory(!showHistory)}
                className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
              >
                {showHistory ? 'Show Less' : 'View All'}
              </button>
            </div>

            <div className="space-y-3">
              <AnimatePresence mode="popLayout">
                {(showHistory ? logs : logs.slice(0, 3)).map((log) => {
                  const duration = differenceInMinutes(parseISO(log.endTime), parseISO(log.startTime)) / 60;
                  return (
                    <motion.div 
                      layout
                      key={log.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      whileHover={{ x: 4 }}
                      className={cn(
                        "group p-4 rounded-2xl border transition-all flex items-center justify-between",
                        theme === 'dark' ? "bg-white/5 border-white/10 hover:border-white/20" : "bg-white border-slate-200 hover:border-slate-300 shadow-sm"
                      )}
                    >
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "p-2 rounded-xl",
                        log.quality >= 4 ? "bg-emerald-500/10 text-emerald-400" : 
                        log.quality >= 3 ? "bg-amber-500/10 text-amber-400" : 
                        "bg-rose-500/10 text-rose-400"
                      )}>
                        <Moon className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-medium">{format(parseISO(log.endTime), 'EEEE, MMM dd')}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <p className={cn("text-xs", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>
                            {duration.toFixed(1)} hrs • Quality: {log.quality}/5
                          </p>
                          {duration >= sleepGoal && (
                            <motion.span 
                              initial={{ opacity: 0, scale: 0.5 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                            >
                              <Target className="w-2.5 h-2.5" />
                              Goal Met
                            </motion.span>
                          )}
                          {log.mood && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 capitalize">
                              {log.mood}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button 
                      onClick={() => deleteLog(log.id)}
                      className={cn(
                        "p-2 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-all",
                        theme === 'dark' ? "text-slate-500" : "text-slate-400"
                      )}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </motion.div>
                );
              })}
              {logs.length === 0 && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className={cn(
                    "text-center py-12 rounded-3xl border border-dashed",
                    theme === 'dark' ? "bg-white/5 border-white/10" : "bg-slate-50 border-slate-200"
                  )}
                >
                  <p className={cn("text-sm", theme === 'dark' ? "text-slate-500" : "text-slate-400")}>No sleep logs yet. Start tracking tonight!</p>
                </motion.div>
              )}
            </AnimatePresence>
            </div>
          </section>
        </main>

        <DevAssets />

        {/* Footer */}
        <footer className="mt-16 text-center">
          <p className={cn("text-xs flex items-center justify-center gap-1", theme === 'dark' ? "text-slate-600" : "text-slate-400")}>
            Built with <Sparkles className="w-3 h-3" /> and Gemini
          </p>
        </footer>
      </div>

      {/* Log Modal */}
      <AnimatePresence>
        {isLogging && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsLogging(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              className={cn(
                "relative w-full max-w-md rounded-t-[32px] sm:rounded-[32px] border p-8 shadow-2xl",
                theme === 'dark' ? "bg-[#161625] border-white/10" : "bg-white border-slate-200"
              )}
            >
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                <Plus className="w-5 h-5 text-indigo-400" />
                Log Sleep
              </h2>

              <form onSubmit={handleAddLog} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className={cn("text-xs font-medium uppercase tracking-wider", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Bedtime</label>
                    <motion.input 
                      whileFocus={{ scale: 1.01 }}
                      type="datetime-local" 
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className={cn(
                        "w-full border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition-colors",
                        theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200"
                      )}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label className={cn("text-xs font-medium uppercase tracking-wider", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Wake Up</label>
                    <motion.input 
                      whileFocus={{ scale: 1.01 }}
                      type="datetime-local" 
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className={cn(
                        "w-full border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition-colors",
                        theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200"
                      )}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <label className={cn("text-xs font-medium uppercase tracking-wider", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Quality (1-5)</label>
                  <div className="flex justify-between gap-2">
                    {[1, 2, 3, 4, 5].map((val) => (
                      <motion.button
                        key={val}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        type="button"
                        onClick={() => setQuality(val)}
                        className={cn(
                          "flex-1 py-3 rounded-xl border transition-all text-sm font-bold",
                          quality === val 
                            ? "bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/20" 
                            : (theme === 'dark' ? "bg-white/5 border-white/10 text-slate-400 hover:bg-white/10" : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100")
                        )}
                      >
                        {val}
                      </motion.button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <label className={cn("text-xs font-medium uppercase tracking-wider", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Waking Mood</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['refreshed', 'tired', 'groggy', 'energetic'] as const).map((m) => (
                      <motion.button
                        key={m}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        type="button"
                        onClick={() => setMood(m)}
                        className={cn(
                          "flex items-center justify-center gap-2 py-3 rounded-xl border transition-all text-xs font-medium capitalize",
                          mood === m 
                            ? "bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/20" 
                            : (theme === 'dark' ? "bg-white/5 border-white/10 text-slate-400 hover:bg-white/10" : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100")
                        )}
                      >
                        {m === 'refreshed' && <Smile className="w-3.5 h-3.5" />}
                        {m === 'tired' && <Frown className="w-3.5 h-3.5" />}
                        {m === 'groggy' && <Coffee className="w-3.5 h-3.5" />}
                        {m === 'energetic' && <Zap className="w-3.5 h-3.5" />}
                        {m}
                      </motion.button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className={cn("text-xs font-medium uppercase tracking-wider", theme === 'dark' ? "text-slate-400" : "text-slate-500")}>Notes</label>
                  <textarea 
                    placeholder="How did you feel? Any dreams?"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className={cn(
                      "w-full border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition-colors min-h-[80px] resize-none",
                      theme === 'dark' ? "bg-white/5 border-white/10" : "bg-white border-slate-200"
                    )}
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <motion.button 
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => setIsLogging(false)}
                    className={cn(
                      "flex-1 py-4 rounded-2xl font-semibold transition-colors",
                      theme === 'dark' ? "bg-white/5 hover:bg-white/10" : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                    )}
                  >
                    Cancel
                  </motion.button>
                  <motion.button 
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={isSaving}
                    className="flex-[2] py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-lg shadow-indigo-600/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      'Save Log'
                    )}
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
