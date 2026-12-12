import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  SendHorizontal, Bot, Trash2, Mic, MicOff, Volume2, VolumeX, Globe
} from 'lucide-react';
import { chatMessages, suggestedQuestions } from '@/utils/mockData';
import { chatAPI, voiceAPI } from '@/services/api';
import { useLanguage } from '@/context/LanguageContext';
import { useToast } from '@/components/Toast';

// Regional language-ready Speech Recognition & Synthesis configuration
const VOICE_LANGUAGES = [
  { id: 'Hindi', label: 'हिंदी (Hindi)', bcp47: 'hi-IN' },
  { id: 'English', label: 'English (India)', bcp47: 'en-IN' },
  { id: 'Marathi', label: 'मराठी (Marathi)', bcp47: 'mr-IN' },
  { id: 'Punjabi', label: 'ਪੰਜਾਬੀ (Punjabi)', bcp47: 'pa-IN' },
  { id: 'Gujarati', label: 'ગુજરાતી (Gujarati)', bcp47: 'gu-IN' },
  { id: 'Tamil', label: 'தமிழ் (Tamil)', bcp47: 'ta-IN' },
  { id: 'Telugu', label: 'తెలుగు (Telugu)', bcp47: 'te-IN' },
  { id: 'Bengali', label: 'বাংলা (Bengali)', bcp47: 'bn-IN' },
];

const VOICE_NAV_COMMANDS = [
  { key: 'dashboard', keywords: ['dashboard', 'home', 'डैशबोर्ड'], path: '/dashboard', label: 'Dashboard' },
  { key: 'crop-prediction', keywords: ['crop prediction', 'recommend crop', 'फसल सुझाव', 'फसल'], path: '/crop-prediction', label: 'Crop Prediction' },
  { key: 'soil-analysis', keywords: ['soil', 'मिट्टी'], path: '/soil-analysis', label: 'Soil Analysis' },
  { key: 'weather', keywords: ['weather', 'मौसम'], path: '/weather', label: 'Weather' },
  { key: 'disease-detection', keywords: ['disease', 'रोग', 'बीमारी'], path: '/disease-detection', label: 'Disease Detection' },
  { key: 'yield-prediction', keywords: ['yield', 'उपज'], path: '/yield-prediction', label: 'Yield Prediction' },
  { key: 'irrigation', keywords: ['irrigation', 'सिंचाई'], path: '/irrigation', label: 'Irrigation' },
  { key: 'profit-prediction', keywords: ['profit', 'मुनाफा'], path: '/profit-prediction', label: 'Profit Prediction' },
  { key: 'agrosahay', keywords: ['agrosahay', 'scheme', 'schemes', 'योजना'], path: '/agrosahay', label: 'AgroSahay Schemes' },
  { key: 'agromandi', keywords: ['agromandi', 'mandi', 'मंडी'], path: '/agromandi', label: 'AgroMandi Prices' },
  { key: 'agrofinance', keywords: ['agrofinance', 'expense', 'खर्च', 'खाता'], path: '/agrofinance', label: 'AgroFinance' },
  { key: 'agromarket', keywords: ['agromarket', 'marketplace', 'बाजार'], path: '/agromarket', label: 'AgroMarket' },
  { key: 'agrorent', keywords: ['agrorent', 'rental', 'tractor', 'किराया'], path: '/agrorent', label: 'AgroRent' },
  { key: 'agrocommunity', keywords: ['agrocommunity', 'community', 'forum', 'समुदाय'], path: '/agrocommunity', label: 'AgroCommunity' },
];

const initialChatMessages = chatMessages.map((message) => ({
  id: message.id,
  text: message.text || message.content,
  sender: message.sender || message.role,
  time: message.time || message.timestamp,
}));

export default function Chatbot() {
  const { lang, t } = useLanguage();
  const navigate = useNavigate();
  const showToast = useToast();

  const [messages, setMessages] = useState(initialChatMessages);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = useRef(null);

  // AgroVoice states
  const [voiceLang, setVoiceLang] = useState(() => (lang === 'English' ? 'English' : 'Hindi'));
  const [isListening, setIsListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voiceSettings, setVoiceSettings] = useState({ enabled: true, supportedLanguages: VOICE_LANGUAGES.map(item => item.id), commands: VOICE_NAV_COMMANDS.map(item => item.key), sttProvider: 'browser', ttsProvider: 'browser' });
  const recognitionRef = useRef(null);

  const availableLanguages = VOICE_LANGUAGES.filter(language => voiceSettings.supportedLanguages.includes(language.id))
  const activeVoiceConfig = availableLanguages.find((v) => v.id === voiceLang) || availableLanguages[0] || VOICE_LANGUAGES[0];

  const trackVoice = (eventType, errorCode = null) => {
    voiceAPI.track(eventType, errorCode).catch((requestError) => {
      console.warn('AgroVoice telemetry could not be recorded.', requestError);
    });
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  useEffect(() => {
    voiceAPI.settings().then(({ data }) => {
      setVoiceSettings(data);
      setAutoSpeak(data.autoSpeak && data.ttsProvider !== 'disabled');
      if (data.supportedLanguages.length && !data.supportedLanguages.includes(voiceLang)) {
        setVoiceLang(data.supportedLanguages[0]);
      }
    }).catch((requestError) => {
      console.error('AgroVoice settings could not be loaded.', requestError);
      showToast('Voice settings are unavailable. Voice features are disabled until they can be loaded.', 'warning');
      setVoiceSettings(previous => ({ ...previous, enabled: false }));
    });
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    return () => {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakText = (text) => {
    if (!voiceSettings.enabled || voiceSettings.ttsProvider === 'disabled' || typeof window === 'undefined' || !window.speechSynthesis || !text) return;
    window.speechSynthesis.cancel();
    const cleanText = text.replace(/[*#_`]/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = activeVoiceConfig.bcp47;
    utterance.rate = 0.95;
    utterance.onend = () => trackVoice('tts_playback');
    utterance.onerror = () => trackVoice('error', 'tts_failed');
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  };

  const tryVoiceNavigation = (text) => {
    const lower = text.toLowerCase();
    const isNavIntent =
      lower.includes('open ') ||
      lower.includes('go to ') ||
      lower.includes('show ') ||
      lower.includes('खोलो') ||
      lower.includes('दिखाओ') ||
      lower.includes('जाओ');

    if (!isNavIntent) return false;

    const matched = VOICE_NAV_COMMANDS.find((cmd) => voiceSettings.commands.includes(cmd.key) &&
      cmd.keywords.some((kw) => lower.includes(kw))
    );
    if (!matched) return false;

    const confirmMsg =
      voiceLang === 'Hindi'
        ? `${matched.label} खोल रहे हैं...`
        : `Opening ${matched.label}...`;

    setMessages((prev) => [
      ...prev,
      { id: Date.now(), text, sender: 'user', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
      { id: Date.now() + 1, text: confirmMsg, sender: 'assistant', time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
    ]);
    if (autoSpeak) speakText(confirmMsg);
    trackVoice('navigation');
    setTimeout(() => navigate(matched.path), 700);
    return true;
  };

  const handleSend = async (text) => {
    if (!text.trim()) return;
    if (tryVoiceNavigation(text)) {
      setInput('');
      return;
    }

    const newUserMsg = {
      id: Date.now(),
      text,
      sender: 'user',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, newUserMsg]);
    setInput('');
    setIsTyping(true);
    setError('');
    try {
      const response = await chatAPI.send(text, {}, voiceLang);
      setIsTyping(false);
      const reply = response.data.response;
      const newBotMsg = {
        id: Date.now() + 1,
        text: reply,
        sender: 'assistant',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, newBotMsg]);
      if (autoSpeak) speakText(reply);
    } catch (requestError) {
      setIsTyping(false);
      setError(requestError.response?.data?.detail || 'The assistant could not respond. Please try again.');
    }
  };

  const toggleVoiceInput = () => {
    if (!voiceSettings.enabled || voiceSettings.sttProvider === 'disabled') {
      showToast('AgroVoice input is currently disabled by administration.', 'warning');
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast('Voice input is not supported in this browser. Please use Chrome or Edge.', 'warning');
      trackVoice('error', 'stt_unsupported');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = activeVoiceConfig.bcp47;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => {
      setIsListening(false);
      trackVoice('error', 'stt_failed');
      showToast('Could not capture voice. Please check microphone permissions.', 'error');
    };
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript.trim()) {
        trackVoice('stt_session');
        handleSend(transcript.trim());
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-4xl mx-auto h-[calc(100vh-8rem)] flex flex-col">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
        <div className="flex items-center space-x-3">
          <div className="relative">
            <div className="w-10 h-10 bg-primary-100 dark:bg-primary-900/30 rounded-full flex items-center justify-center">
              <Bot className="w-6 h-6 text-primary-600 dark:text-primary-400" />
            </div>
            <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white dark:border-dark-bg rounded-full"></div>
          </div>
          <div>
            <h1 className="text-xl font-bold text-surface-900 dark:text-white">
              {t('aiAssistantTitle')} <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 ml-1">AgroVoice</span>
            </h1>
            <p className="text-xs text-green-600 dark:text-green-400 font-medium">
              {voiceSettings.enabled ? `${t('online')} • Voice & Text (${activeVoiceConfig.label})` : `${t('online')} • Text only`}
            </p>
          </div>
        </div>

        {/* AgroVoice Controls */}
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-dark-surface border border-surface-200 dark:border-dark-border text-xs">
            <Globe size={14} className="text-primary-600" />
            <select
              value={voiceLang}
              onChange={(e) => setVoiceLang(e.target.value)}
              aria-label="AgroVoice Language"
              className="bg-transparent focus:outline-none text-surface-800 dark:text-surface-200"
            >
              {availableLanguages.map((v) => (
                <option key={v.id} value={v.id} className="dark:bg-dark-surface">
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          <button
            disabled={!voiceSettings.enabled || voiceSettings.ttsProvider === 'disabled'}
            onClick={() => {
              if (autoSpeak) stopSpeaking();
              setAutoSpeak((v) => !v);
            }}
            className={`p-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 ${
              autoSpeak
                ? 'bg-primary-50 dark:bg-primary-900/20 border-primary-200 dark:border-primary-800 text-primary-700 dark:text-primary-300'
                : 'bg-white dark:bg-dark-surface border-surface-200 dark:border-dark-border text-surface-500'
            }`}
            title={autoSpeak ? 'Mute Auto-Speak' : 'Enable Auto-Speak'}
          >
            {autoSpeak ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>

          <button onClick={() => setMessages([])} className="p-2 text-surface-500 hover:text-red-500 transition-colors" title="Clear Chat">
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex space-x-2 overflow-x-auto pb-3 mb-2 scrollbar-hide">
        {suggestedQuestions.map((q, idx) => (
          <button key={idx} onClick={() => handleSend(q)} className="whitespace-nowrap px-4 py-2 bg-white dark:bg-dark-surface border border-surface-200 dark:border-dark-border rounded-full text-sm font-medium text-surface-700 dark:text-surface-200 hover:border-primary-500 hover:text-primary-600 transition-colors">
            {q}
          </button>
        ))}
      </div>

      <div className="card flex-1 flex flex-col overflow-hidden bg-surface-50 dark:bg-dark-bg border-surface-200 dark:border-dark-border">
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-surface-400 text-center px-4">
              <Bot className="w-12 h-12 mb-4 opacity-50" />
              <p>Ask by typing or tap the microphone! Try saying &ldquo;Open AgroMandi&rdquo; or &ldquo;फसल सुझाव खोलो&rdquo;.</p>
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-2xl px-5 py-3 ${msg.sender === 'user' ? 'bg-primary-600 text-white rounded-tr-sm' : 'bg-white dark:bg-dark-surface border border-surface-100 dark:border-dark-border text-surface-800 dark:text-surface-200 rounded-tl-sm shadow-sm'}`}>
                  <p className="text-sm md:text-base leading-relaxed whitespace-pre-line">{msg.text}</p>
                  <div className="flex items-center justify-between gap-3 mt-1">
                    <span className={`text-[10px] ${msg.sender === 'user' ? 'text-primary-200' : 'text-surface-400 dark:text-surface-500'}`}>{msg.time}</span>
                    {msg.sender !== 'user' && (
                      <button
                        onClick={() => speakText(msg.text)}
                        className="text-surface-400 hover:text-primary-600"
                        title="Listen"
                      >
                        <Volume2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-white dark:bg-dark-surface border border-surface-100 dark:border-dark-border rounded-2xl rounded-tl-sm px-5 py-4 shadow-sm flex space-x-1">
                <div className="w-2 h-2 bg-surface-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-surface-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-surface-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
            </div>
          )}
          {error && <p className="text-center text-sm text-red-500">{error}</p>}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-4 bg-white dark:bg-dark-surface border-t border-surface-200 dark:border-dark-border">
          <form onSubmit={(e) => { e.preventDefault(); handleSend(input); }} className="flex items-center space-x-2">
            <button
              type="button"
              disabled={!voiceSettings.enabled || voiceSettings.sttProvider === 'disabled'}
              onClick={toggleVoiceInput}
              className={`p-3 rounded-full transition-colors ${
                isListening
                  ? 'bg-red-600 text-white animate-pulse'
                  : 'bg-slate-100 dark:bg-dark-bg text-slate-700 dark:text-slate-200 hover:bg-primary-50 hover:text-primary-600'
              }`}
              title={isListening ? 'Stop Listening' : 'Speak (AgroVoice)'}
            >
              {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isListening ? 'Listening... Speak now' : t('typeMessage')}
              className="input-field flex-1 !rounded-full"
            />
            <button type="submit" disabled={!input.trim()} className="p-3 bg-primary-600 text-white rounded-full hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
              <SendHorizontal className="w-5 h-5" />
            </button>
          </form>
        </div>
      </div>
    </motion.div>
  );
}
