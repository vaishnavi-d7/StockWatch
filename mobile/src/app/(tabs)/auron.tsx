import { useRef, useState } from 'react';
import {
  ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../../api/client';
import { Item } from '../../types';
import { useAuron } from '../../utils/auron';
import { useCurrency } from '../../utils/currency';
import { getStockStatus } from '../../utils/format';

type ChatMessage = {
  id: string;
  role: 'user' | 'auron';
  text: string;
  matchedItems?: Item[];
};

const QUICK_QUESTIONS = [
  'What is low on stock?',
  'What is the total inventory value?',
  'Which items are out of stock?',
  'Show category breakdown',
  'What happened recently?',
];

export default function AuronScreen() {
  const router = useRouter();
  const { currency } = useCurrency();
  const {
    voiceEnabled,
    setVoiceEnabled,
    readAnswersAloud,
    setReadAnswersAloud,
    speaking,
    stopSpeaking,
    speakText,
    reminders,
    clearReminders,
  } = useAuron();

  const [tab, setTab] = useState<'qa' | 'reminders'>('qa');
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'auron',
      text: 'Hello! I am AURON. I announce every inventory action aloud as a voice reminder, and I can answer questions about your stock, valuation in INR/USD, categories, and recent movements.',
    },
  ]);

  const recognitionRef = useRef<any>(null);
  const supportsSpeechInput =
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  async function askQuestion(rawText?: string) {
    const q = (rawText ?? question).trim();
    if (!q || asking) return;
    if (!rawText) setQuestion('');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    setAsking(true);

    try {
      const res = await api.askAuron(q, currency);
      const auronMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'auron',
        text: res.answer,
        matchedItems: res.matchedItems,
      };
      setMessages((prev) => [...prev, auronMsg]);
      if (readAnswersAloud) {
        speakText(res.answer);
      }
    } catch (e: any) {
      const errText = `Sorry, I could not reach the inventory assistant (${e.message ?? 'network error'}).`;
      setMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: 'auron', text: errText },
      ]);
    } finally {
      setAsking(false);
    }
  }

  function toggleMic() {
    if (!supportsSpeechInput || typeof window === 'undefined') return;
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setQuestion(transcript);
        void askQuestion(transcript);
      }
    };
    recognitionRef.current = rec;
    rec.start();
  }

  return (
    <View style={styles.screen}>
      <View style={styles.container}>
        <View style={styles.controlCard}>
          <View style={styles.controlTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>AURON Voice & Q/A</Text>
              <Text style={styles.subtitle}>
                Speaks every stock action aloud and answers live inventory questions
              </Text>
            </View>
            {speaking && (
              <Pressable style={styles.stopBtn} onPress={stopSpeaking}>
                <Text style={styles.stopBtnText}>Stop audio</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.togglesRow}>
            <View style={styles.toggleItem}>
              <Text style={styles.toggleLabel}>Action voice reminders</Text>
              <Switch value={voiceEnabled} onValueChange={setVoiceEnabled} />
            </View>
            <View style={styles.toggleItem}>
              <Text style={styles.toggleLabel}>Speak Q/A answers</Text>
              <Switch value={readAnswersAloud} onValueChange={setReadAnswersAloud} />
            </View>
          </View>

          <View style={styles.modeTabs}>
            <Pressable
              style={[styles.modeTab, tab === 'qa' && styles.modeTabActive]}
              onPress={() => setTab('qa')}
            >
              <Text style={[styles.modeTabText, tab === 'qa' && styles.modeTabTextActive]}>
                Q/A Assistant
              </Text>
            </Pressable>
            <Pressable
              style={[styles.modeTab, tab === 'reminders' && styles.modeTabActive]}
              onPress={() => setTab('reminders')}
            >
              <Text style={[styles.modeTabText, tab === 'reminders' && styles.modeTabTextActive]}>
                Action Reminders ({reminders.length})
              </Text>
            </Pressable>
          </View>
        </View>

        {tab === 'qa' ? (
          <>
            <View style={styles.quickRow}>
              {QUICK_QUESTIONS.map((q) => (
                <Pressable key={q} style={styles.quickChip} onPress={() => askQuestion(q)}>
                  <Text style={styles.quickChipText}>{q}</Text>
                </Pressable>
              ))}
            </View>

            <ScrollView style={styles.chatScroll} contentContainerStyle={styles.chatContent}>
              {messages.map((m) => (
                <View
                  key={m.id}
                  style={[styles.bubble, m.role === 'user' ? styles.userBubble : styles.auronBubble]}
                >
                  <View style={styles.bubbleHeader}>
                    <Text style={[styles.bubbleSender, m.role === 'user' && { color: '#e0e7ff' }]}>
                      {m.role === 'user' ? 'You' : 'AURON'}
                    </Text>
                    {m.role === 'auron' && (
                      <Pressable onPress={() => speakText(m.text)}>
                        <Text style={styles.replayLink}>Speak</Text>
                      </Pressable>
                    )}
                  </View>
                  <Text style={[styles.bubbleText, m.role === 'user' && { color: '#ffffff' }]}>
                    {m.text}
                  </Text>
                  {m.matchedItems && m.matchedItems.length > 0 && (
                    <View style={styles.matchedList}>
                      {m.matchedItems.map((item) => {
                        const status = getStockStatus(item);
                        return (
                          <Pressable
                            key={item.id}
                            style={styles.matchedItem}
                            onPress={() =>
                              router.push({ pathname: '/item/[id]', params: { id: String(item.id) } })
                            }
                          >
                            <Text style={styles.matchedName}>{item.name}</Text>
                            <View style={[styles.matchedBadge, { backgroundColor: status.bg }]}>
                              <Text style={[styles.matchedBadgeText, { color: status.fg }]}>
                                {item.quantity}{item.unit ? ` ${item.unit}` : ''} · {status.label}
                              </Text>
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
                </View>
              ))}
              {asking && (
                <View style={[styles.bubble, styles.auronBubble]}>
                  <ActivityIndicator size="small" color="#4f46e5" />
                </View>
              )}
            </ScrollView>

            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                placeholder="Ask AURON (e.g. What is low on stock? Check ELC-104)"
                value={question}
                onChangeText={setQuestion}
                onSubmitEditing={() => askQuestion()}
              />
              {supportsSpeechInput && (
                <Pressable
                  style={[styles.micBtn, listening && styles.micBtnActive]}
                  onPress={toggleMic}
                >
                  <Text style={[styles.micBtnText, listening && { color: '#ffffff' }]}>
                    {listening ? 'Listening...' : 'Mic'}
                  </Text>
                </Pressable>
              )}
              <Pressable
                style={[styles.sendBtn, asking && { opacity: 0.6 }]}
                onPress={() => askQuestion()}
                disabled={asking}
              >
                <Text style={styles.sendBtnText}>Ask</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <View style={styles.remindersCard}>
            <View style={styles.remindersHeader}>
              <Text style={styles.remindersTitle}>Spoken Action Feed</Text>
              {reminders.length > 0 && (
                <Pressable onPress={clearReminders}>
                  <Text style={styles.replayLink}>Clear</Text>
                </Pressable>
              )}
            </View>
            <ScrollView contentContainerStyle={{ gap: 8 }}>
              {reminders.length === 0 ? (
                <Text style={styles.subtitle}>
                  No actions recorded yet. Add, edit, adjust, or export items and AURON will log and announce them here.
                </Text>
              ) : (
                reminders.map((r) => (
                  <View key={r.id} style={styles.reminderRow}>
                    <View
                      style={[
                        styles.reminderTag,
                        r.kind === 'alert' ? styles.tagAlert : styles.tagAction,
                      ]}
                    >
                      <Text
                        style={[
                          styles.reminderTagText,
                          r.kind === 'alert' ? { color: '#991b1b' } : { color: '#3730a3' },
                        ]}
                      >
                        {r.kind === 'alert' ? 'ALERT' : 'ACTION'}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.reminderMsg}>{r.message}</Text>
                      <Text style={styles.reminderTime}>
                        {new Date(r.createdAt).toLocaleTimeString()}
                      </Text>
                    </View>
                    <Pressable onPress={() => speakText(r.message)}>
                      <Text style={styles.replayLink}>Replay</Text>
                    </Pressable>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  container: { flex: 1, padding: 16, width: '100%', maxWidth: 960, alignSelf: 'center', gap: 12 },
  controlCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  controlTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  subtitle: { fontSize: 13, color: '#64748b', marginTop: 2 },
  stopBtn: { backgroundColor: '#fee2e2', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  stopBtnText: { color: '#991b1b', fontWeight: '700', fontSize: 12 },
  togglesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  toggleItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toggleLabel: { fontSize: 13, color: '#334155', fontWeight: '500' },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    padding: 3,
    gap: 4,
  },
  modeTab: { flex: 1, paddingVertical: 8, borderRadius: 6, alignItems: 'center' },
  modeTabActive: { backgroundColor: '#ffffff' },
  modeTabText: { fontSize: 13, fontWeight: '600', color: '#64748b' },
  modeTabTextActive: { color: '#4f46e5' },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickChip: {
    backgroundColor: '#ffffff',
    borderColor: '#cbd5e1',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  quickChipText: { fontSize: 12, color: '#334155', fontWeight: '500' },
  chatScroll: { flex: 1 },
  chatContent: { gap: 10, paddingBottom: 8 },
  bubble: {
    maxWidth: '88%',
    borderRadius: 12,
    padding: 12,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: '#4f46e5',
  },
  auronBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  bubbleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  bubbleSender: { fontSize: 11, fontWeight: '800', color: '#4f46e5' },
  replayLink: { fontSize: 12, fontWeight: '600', color: '#4f46e5' },
  bubbleText: { fontSize: 14, lineHeight: 20, color: '#0f172a' },
  matchedList: { marginTop: 10, gap: 6 },
  matchedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  matchedName: { fontWeight: '600', color: '#0f172a', fontSize: 13 },
  matchedBadge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  matchedBadgeText: { fontSize: 11, fontWeight: '700' },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  micBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  micBtnActive: { backgroundColor: '#dc2626', borderColor: '#dc2626' },
  micBtnText: { fontWeight: '700', color: '#0f172a' },
  sendBtn: {
    backgroundColor: '#4f46e5',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  sendBtnText: { color: '#ffffff', fontWeight: '700' },
  remindersCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  remindersHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  remindersTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#e2e8f0',
  },
  reminderTag: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 },
  tagAction: { backgroundColor: '#e0e7ff' },
  tagAlert: { backgroundColor: '#fee2e2' },
  reminderTagText: { fontSize: 10, fontWeight: '800' },
  reminderMsg: { fontSize: 13, color: '#0f172a', fontWeight: '500' },
  reminderTime: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
});
