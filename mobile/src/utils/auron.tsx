import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

export type AuronReminderKind = 'action' | 'alert' | 'info';

export type AuronReminder = {
  id: string;
  message: string;
  kind: AuronReminderKind;
  createdAt: string;
};

type AuronContextValue = {
  voiceEnabled: boolean;
  setVoiceEnabled: (next: boolean) => void;
  readAnswersAloud: boolean;
  setReadAnswersAloud: (next: boolean) => void;
  speaking: boolean;
  reminders: AuronReminder[];
  latestBanner: AuronReminder | null;
  dismissBanner: () => void;
  clearReminders: () => void;
  announce: (message: string, kind?: AuronReminderKind) => void;
  speakText: (text: string) => void;
  stopSpeaking: () => void;
};

const VOICE_KEY = 'stockwatch_auron_voice';
const READ_ANSWERS_KEY = 'stockwatch_auron_read_answers';

const AuronContext = createContext<AuronContextValue>({
  voiceEnabled: true,
  setVoiceEnabled: () => {},
  readAnswersAloud: true,
  setReadAnswersAloud: () => {},
  speaking: false,
  reminders: [],
  latestBanner: null,
  dismissBanner: () => {},
  clearReminders: () => {},
  announce: () => {},
  speakText: () => {},
  stopSpeaking: () => {},
});

function canUseWebSpeech(): boolean {
  return (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function AuronProvider({ children }: { children: React.ReactNode }) {
  const [voiceEnabled, setVoiceEnabledState] = useState(true);
  const [readAnswersAloud, setReadAnswersAloudState] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [reminders, setReminders] = useState<AuronReminder[]>([]);
  const [latestBanner, setLatestBanner] = useState<AuronReminder | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const savedVoice = window.localStorage.getItem(VOICE_KEY);
      if (savedVoice === 'false') setVoiceEnabledState(false);
      const savedRead = window.localStorage.getItem(READ_ANSWERS_KEY);
      if (savedRead === 'false') setReadAnswersAloudState(false);
    }
    return () => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      if (canUseWebSpeech()) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    if (canUseWebSpeech()) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const speakText = useCallback((text: string) => {
    if (!canUseWebSpeech() || !text.trim()) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utterance = new window.SpeechSynthesisUtterance(text);
      utterance.rate = 1.03;
      utterance.pitch = 1.0;
      const voices = synth.getVoices();
      const preferred =
        voices.find((v) => v.lang.startsWith('en') && /natural|google|samantha|aria|zira|mark/i.test(v.name)) ??
        voices.find((v) => v.lang.startsWith('en'));
      if (preferred) {
        utterance.voice = preferred;
      }
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      synth.speak(utterance);
    } catch {
      setSpeaking(false);
    }
  }, []);

  const setVoiceEnabled = useCallback(
    (next: boolean) => {
      setVoiceEnabledState(next);
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(VOICE_KEY, String(next));
      }
      if (!next) {
        stopSpeaking();
      } else {
        speakText('AURON voice reminders enabled.');
      }
    },
    [speakText, stopSpeaking]
  );

  const setReadAnswersAloud = useCallback((next: boolean) => {
    setReadAnswersAloudState(next);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(READ_ANSWERS_KEY, String(next));
    }
  }, []);

  const announce = useCallback(
    (message: string, kind: AuronReminderKind = 'action') => {
      const trimmed = message.trim();
      if (!trimmed) return;
      const entry: AuronReminder = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        message: trimmed,
        kind,
        createdAt: new Date().toISOString(),
      };
      setReminders((prev) => [entry, ...prev].slice(0, 40));
      setLatestBanner(entry);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = setTimeout(() => {
        setLatestBanner((current) => (current?.id === entry.id ? null : current));
      }, 5000);

      if (voiceEnabled) {
        speakText(trimmed);
      }
    },
    [speakText, voiceEnabled]
  );

  const dismissBanner = useCallback(() => {
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    setLatestBanner(null);
  }, []);

  const clearReminders = useCallback(() => {
    setReminders([]);
    setLatestBanner(null);
  }, []);

  return (
    <AuronContext.Provider
      value={{
        voiceEnabled,
        setVoiceEnabled,
        readAnswersAloud,
        setReadAnswersAloud,
        speaking,
        reminders,
        latestBanner,
        dismissBanner,
        clearReminders,
        announce,
        speakText,
        stopSpeaking,
      }}
    >
      {children}
    </AuronContext.Provider>
  );
}

export function useAuron() {
  return useContext(AuronContext);
}

export function AuronVoiceButton() {
  const { voiceEnabled, setVoiceEnabled, speaking } = useAuron();
  return (
    <Pressable
      style={[styles.voicePill, voiceEnabled ? styles.voiceOn : styles.voiceOff]}
      onPress={() => setVoiceEnabled(!voiceEnabled)}
    >
      <View style={[styles.dot, speaking ? styles.dotSpeaking : voiceEnabled ? styles.dotOn : styles.dotOff]} />
      <Text style={[styles.voiceText, voiceEnabled ? styles.voiceTextOn : styles.voiceTextOff]}>
        {voiceEnabled ? 'AURON Voice' : 'AURON Muted'}
      </Text>
    </Pressable>
  );
}

export function AuronBanner() {
  const { latestBanner, dismissBanner } = useAuron();
  if (!latestBanner) return null;
  const isAlert = latestBanner.kind === 'alert';
  return (
    <View pointerEvents="box-none" style={styles.bannerHost}>
      <Pressable
        style={[styles.banner, isAlert && styles.bannerAlert]}
        onPress={dismissBanner}
      >
        <Text style={styles.bannerTag}>AURON {isAlert ? 'REMINDER' : 'LOG'}</Text>
        <Text style={styles.bannerText} numberOfLines={2}>
          {latestBanner.message}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  voicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
  },
  voiceOn: {
    backgroundColor: '#eef2ff',
    borderColor: '#c7d2fe',
  },
  voiceOff: {
    backgroundColor: '#f1f5f9',
    borderColor: '#cbd5e1',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  dotOn: { backgroundColor: '#4f46e5' },
  dotSpeaking: { backgroundColor: '#16a34a' },
  dotOff: { backgroundColor: '#94a3b8' },
  voiceText: { fontSize: 11, fontWeight: '700' },
  voiceTextOn: { color: '#4338ca' },
  voiceTextOff: { color: '#64748b' },
  bannerHost: {
    position: 'absolute',
    bottom: 64,
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 100,
  },
  banner: {
    maxWidth: 640,
    width: '100%',
    backgroundColor: '#0f172a',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#334155',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bannerAlert: {
    backgroundColor: '#7f1d1d',
    borderColor: '#ef4444',
  },
  bannerTag: {
    color: '#a5b4fc',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  bannerText: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '500',
  },
});
