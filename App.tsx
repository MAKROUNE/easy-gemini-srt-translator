import React, { useState, useEffect } from 'react';
import {
  FileVideo,
  Languages,
  ArrowRight,
  Download,
  RotateCcw,
  Sparkles,
  Zap,
  Settings,
  X,
  Eye,
  EyeOff,
  AlertCircle,
  Sun,
  Moon,
  ShieldCheck,
  Github,
  Linkedin
} from 'lucide-react';
import { parseSRT, generateSRT, downloadFile } from './utils/srtParser';
import { translateSubtitles, fetchModels } from './services/geminiService';
import { DropZone } from './components/DropZone';
import { SubtitleList } from './components/SubtitleList';
import { ProgressBar } from './components/ProgressBar';
import { LanguageSelector } from './components/LanguageSelector';
import { AppState, Subtitle, LANGUAGES, UserConfig, GeminiModel, TokenUsage, FileData } from './types';

const getBrowserLang = (): string => {
  if (typeof navigator === 'undefined') return 'English';
  const langCode = navigator.language.split('-')[0];
  const match = LANGUAGES.find(l => l.code === langCode);
  return match ? match.name : 'English';
};

const DEFAULT_CONFIG: UserConfig = {
  apiKey: '',
  selectedModel: 'gemini-2.5-flash',
  batchSize: 50,
  targetLang: getBrowserLang(),
  showSubtitleList: false
};

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [fileName, setFileName] = useState<string>('');
  const [subtitles, setSubtitles] = useState<Subtitle[]>([]);
  const [progress, setProgress] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [tokensUsed, setTokensUsed] = useState<TokenUsage | null>(null);
  const [isRestoredSession, setIsRestoredSession] = useState<boolean>(false);
  const [abortController, setAbortController] = useState<AbortController | null>(null);

  const [config, setConfig] = useState<UserConfig>(() => {
    try {
      const saved = localStorage.getItem('gemini-srt-config');
      if (saved) {
        return { ...DEFAULT_CONFIG, ...JSON.parse(saved) };
      }
    } catch (e) {
      console.error("Failed to load config", e);
    }
    return DEFAULT_CONFIG;
  });

  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [availableModels, setAvailableModels] = useState<GeminiModel[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState<boolean>(false);
  const [showApiKey, setShowApiKey] = useState<boolean>(false);
  const [keyStatus, setKeyStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');

  // Theme State
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('gemini-srt-theme');
      return saved ? saved === 'dark' : true;
    } catch { return true; }
  });

  useEffect(() => {
    localStorage.setItem('gemini-srt-theme', isDarkMode ? 'dark' : 'light');
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  useEffect(() => {
    localStorage.setItem('gemini-srt-config', JSON.stringify(config));
  }, [config]);

  useEffect(() => {
    if (config.apiKey) {
      setIsLoadingModels(true);
      fetchModels(config.apiKey)
        .then(models => {
          const supported = models.filter(m => m.supportedActions && m.supportedActions.includes('generateContent'));
          setAvailableModels(supported);
          if (supported.length > 0) {
            const currentExists = supported.find(m => m.name === config.selectedModel || m.name === `models/${config.selectedModel}`);
            if (!currentExists) {
              const preferred = supported.find(m => m.name.includes('flash')) || supported[0];
              setConfig(prev => ({ ...prev, selectedModel: preferred.name.replace('models/', '') }));
            }
          }
          setKeyStatus('valid');
        })
        .catch(err => {
          console.error("Error fetching models", err);
          setKeyStatus('invalid');
        })
        .finally(() => setIsLoadingModels(false));
    } else {
      setKeyStatus('idle');
    }
  }, [config.apiKey]);

  const testApiKey = async () => {
    if (!config.apiKey) return;
    setIsLoadingModels(true);
    setKeyStatus('idle');
    try {
      await fetchModels(config.apiKey);
      setKeyStatus('valid');
    } catch (e) {
      setKeyStatus('invalid');
    } finally {
      setIsLoadingModels(false);
    }
  };

  const updateConfig = (key: keyof UserConfig, value: any) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  };

  // Restore Session effect
  useEffect(() => {
    if (appState === AppState.IDLE) {
      try {
        const savedSession = localStorage.getItem('gemini-srt-session');
        if (savedSession) {
          const session = JSON.parse(savedSession);
          if (session.fileName && session.subtitles && session.subtitles.length > 0) {
            setFileName(session.fileName);
            setSubtitles(session.subtitles);
            if (session.tokensUsed) setTokensUsed(session.tokensUsed);
            if (session.progress) setProgress(session.progress);

            if (session.appState === AppState.COMPLETED) {
              setAppState(AppState.COMPLETED);
              setIsRestoredSession(false);
            } else {
              setAppState(AppState.READY);
              setIsRestoredSession(true);
              if (session.appState === AppState.TRANSLATING) {
                setErrorMsg("Previous session restored. Click 'Resume Translation' to continue.");
              }
            }
          }
        }
      } catch (e) {
        console.error("Failed to restore session", e);
      }
    }
  }, []);


  const saveSession = (data: any) => {
    try {
      const currentSession = localStorage.getItem('gemini-srt-session');
      const prev = currentSession ? JSON.parse(currentSession) : {};
      const newSession = { ...prev, ...data, timestamp: Date.now() };
      localStorage.setItem('gemini-srt-session', JSON.stringify(newSession));
    } catch (e) {
      console.error("Save session failed", e);
    }
  };


  const handleFilesLoaded = (loadedFiles: Array<{ name: string; content: string }>) => {
    // For now, just take the first file (single file mode)
    if (loadedFiles.length === 0) return;

    const firstFile = loadedFiles[0];
    setAppState(AppState.PARSING);
    try {
      const parsed = parseSRT(firstFile.content);
      if (parsed.length === 0) {
        throw new Error("No subtitles found. Check file format.");
      }
      setFileName(firstFile.name);
      setSubtitles(parsed);
      setAppState(AppState.READY);
      setIsRestoredSession(false);

      saveSession({
        fileName: firstFile.name,
        subtitles: parsed,
        appState: AppState.READY,
        progress: 0,
        tokensUsed: null
      });
    } catch (e) {
      console.error(e);
      setErrorMsg("Failed to parse SRT file.");
      setAppState(AppState.ERROR);
    }
  };

  const handleTranslate = async () => {
    if (!config.apiKey) {
      setShowSettings(true);
      setErrorMsg("Please provide your Gemini API Key in settings.");
      return;
    }

    // Create new abort controller for this translation session
    const controller = new AbortController();
    setAbortController(controller);

    setAppState(AppState.TRANSLATING);
    setProgress(0);
    setErrorMsg('');
    if (!tokensUsed) setTokensUsed(null);
    setIsRestoredSession(false);

    saveSession({ appState: AppState.TRANSLATING });

    const selectedModelData = availableModels.find(m => m.name.replace('models/', '') === config.selectedModel);
    const tokenLimits = selectedModelData ? { inputTokenLimit: selectedModelData.inputTokenLimit, outputTokenLimit: selectedModelData.outputTokenLimit } : undefined;

    try {
      const { subtitles: translated, usage } = await translateSubtitles(
        subtitles,
        config.targetLang,
        config.apiKey,
        config.selectedModel,
        config.batchSize,
        (count) => setProgress(count),
        tokenLimits,
        (updatedSubs, currentUsage) => {
          setSubtitles(updatedSubs);
          setTokensUsed(currentUsage);
          saveSession({
            subtitles: updatedSubs,
            tokensUsed: currentUsage,
            progress: updatedSubs.filter(s => s.translatedText).length
          });
        },
        controller.signal
      );
      setSubtitles(translated);
      setTokensUsed(usage);
      setAppState(AppState.COMPLETED);
      setAbortController(null);

      saveSession({
        subtitles: translated,
        tokensUsed: usage,
        appState: AppState.COMPLETED,
        progress: translated.length
      });
    } catch (e: any) {
      console.error(e);
      setAbortController(null);

      // Check if translation was aborted
      if (e.name === 'AbortError' || e.message?.includes('abort')) {
        setErrorMsg("Translation stopped by user.");
        setAppState(AppState.READY);
        return;
      }

      let msg = e.message || "Translation failed. Please try again.";
      if (msg.includes("404") || msg.includes("Not Found")) {
        msg += " Please try selecting a different model in Settings.";
      } else if (msg.includes("limit") || msg.includes("429")) {
        msg += " You may need to switch to a 'Flash' model or reduce Batch Size.";
      }
      setErrorMsg(msg);
      setAppState(AppState.ERROR);
    }
  };

  const handleStopTranslation = () => {
    if (abortController) {
      abortController.abort();
      setAbortController(null);
    }
  };

  const handleDownload = () => {
    const srtContent = generateSRT(subtitles, true);
    const nameParts = fileName.split('.');
    const ext = nameParts.pop();
    const newName = `${nameParts.join('.')}.${config.targetLang.toLowerCase()}.${ext}`;
    downloadFile(newName, srtContent);
  };

  const handleReset = () => {
    if (abortController) {
      abortController.abort();
      setAbortController(null);
    }
    localStorage.removeItem('gemini-srt-session');
    setAppState(AppState.IDLE);
    setFileName('');
    setSubtitles([]);
    setProgress(0);
    setErrorMsg('');
    setTokensUsed(null);
    setIsRestoredSession(false);
  };

  const renderHeader = () => (
    <header className="py-8 text-center space-y-4 relative">
      <div className="absolute right-0 top-8 flex items-center gap-3">
        <button
          onClick={() => setIsDarkMode(!isDarkMode)}
          className="p-2 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors bg-white/50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 shadow-sm"
          title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        <button
          onClick={() => setShowSettings(true)}
          className="p-2 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors bg-white/50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700 shadow-sm"
          title="Settings"
        >
          <Settings size={20} />
        </button>
      </div>

      <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 mb-2">
        <Sparkles className="w-8 h-8 text-indigo-400" />
      </div>
      <h1 className="text-4xl md:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-700 dark:from-blue-200 dark:via-indigo-200 dark:to-white tracking-tight">
        Easy Gemini SRT Translator
      </h1>
      <p className="text-gray-400 max-w-lg mx-auto text-lg">
        Context-aware AI subtitle translation using Google's Gemini models.
      </p>
    </header>
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0d1117] text-gray-900 dark:text-gray-200 selection:bg-indigo-500/30 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        {renderHeader()}

        {showSettings && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#161b22] border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-fade-in text-left">
              <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-800/50">
                <h3 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <Settings size={18} /> Settings
                </h3>
                <button
                  onClick={() => setShowSettings(false)}
                  className="text-gray-400 hover:text-white transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="p-6 space-y-5">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="block text-sm font-medium text-gray-300">Gemini API Key</label>
                    <a
                      href="https://aistudio.google.com/app/api-keys"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-400 hover:text-blue-300 hover:underline flex items-center gap-1"
                    >
                      Get API Key <ArrowRight size={12} />
                    </a>
                  </div>
                  <div className="relative">
                    <input
                      type={showApiKey ? "text" : "password"}
                      value={config.apiKey}
                      onChange={(e) => {
                        updateConfig('apiKey', e.target.value);
                        setKeyStatus('idle');
                      }}
                      placeholder="Enter your API Key"
                      autoComplete="off"
                      className={`w-full bg-gray-50 dark:bg-gray-900 border text-gray-900 dark:text-gray-200 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5 pr-24 ${keyStatus === 'valid' ? 'border-green-500/50' : keyStatus === 'invalid' ? 'border-red-500/50' : 'border-gray-300 dark:border-gray-700'}`}
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-2">
                      <button
                        onClick={testApiKey}
                        disabled={isLoadingModels || !config.apiKey}
                        className="text-xs bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-blue-600 dark:text-blue-400 px-2 py-1 rounded border border-gray-300 dark:border-gray-600 transition-colors disabled:opacity-50"
                      >
                        {isLoadingModels ? 'Checking...' : 'Test'}
                      </button>
                      <button
                        onClick={() => setShowApiKey(!showApiKey)}
                        className="text-gray-500 hover:text-gray-300"
                        title={showApiKey ? "Hide Key" : "Show Key"}
                      >
                        {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-green-400/80 flex items-start gap-1">
                    <AlertCircle size={12} className="mt-0.5" />
                    Your API Key is stored locally in your browser and is never sent to our servers.
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">Model</label>
                  <select
                    value={config.selectedModel}
                    onChange={(e) => updateConfig('selectedModel', e.target.value)}
                    disabled={!config.apiKey || isLoadingModels}
                    className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-gray-200 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5 disabled:opacity-50"
                  >
                    {availableModels.length === 0 ? (
                      <option value={config.selectedModel}>{config.selectedModel} (Default)</option>
                    ) : (
                      availableModels.map(m => (
                        <option key={m.name} value={m.name.replace('models/', '')}>
                          {m.displayName} ({m.name.replace('models/', '')})
                        </option>
                      ))
                    )}
                  </select>
                  {isLoadingModels && <p className="text-xs text-blue-400">Loading available models...</p>}
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">Batch Size</label>
                  <div className="flex flex-col gap-2">
                    <input
                      type="number"
                      min="10"
                      step="50"
                      max="1000" // Increased max to allow for larger values for warning states
                      value={config.batchSize}
                      onChange={(e) => updateConfig('batchSize', parseInt(e.target.value) || 10)}
                      className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-gray-200 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5"
                    />
                    <span className={`text-xs w-full ${config.batchSize < 100 ? 'text-green-500' :
                      config.batchSize >= 100 && config.batchSize <= 300 ? 'text-blue-500' :
                        config.batchSize > 300 && config.batchSize <= 500 ? 'text-orange-500' :
                          'text-red-500'
                      }`}>
                      Lines per request. Higher = faster but riskier.
                      {config.batchSize > 300 && (
                        <span className="ml-1 font-medium">
                          Warning: Very large batch size, may lead to API errors or timeouts!
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-sm font-medium text-gray-300">Show Subtitle List</span>
                  <button
                    onClick={() => updateConfig('showSubtitleList', !config.showSubtitleList)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${config.showSubtitleList ? 'bg-blue-600' : 'bg-gray-700'}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${config.showSubtitleList ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>
              </div>

              <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/30 flex justify-end">
                <button
                  onClick={() => setShowSettings(false)}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-medium py-2 px-6 rounded-lg transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="space-y-8 animate-fade-in-up">

          {!config.apiKey && (
            <div className="bg-amber-50 dark:bg-yellow-500/10 border border-amber-200 dark:border-yellow-500/20 rounded-xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-100 dark:bg-yellow-500/20 rounded-lg text-amber-600 dark:text-yellow-500">
                  <AlertCircle size={20} />
                </div>
                <div>
                  <h3 className="font-semibold text-amber-800 dark:text-yellow-200">API Key Missing</h3>
                  <p className="text-sm text-amber-700 dark:text-yellow-500/80">You need to configure your Gemini API key to start translating.</p>
                </div>
              </div>
              <button
                onClick={() => setShowSettings(true)}
                className="px-4 py-2 bg-white border border-amber-200 hover:bg-amber-50 text-amber-900 dark:bg-yellow-500/20 dark:hover:bg-yellow-500/30 dark:text-yellow-200 dark:border-transparent rounded-lg text-sm font-medium transition-colors"
              >
                Configure
              </button>
            </div>
          )}

          {appState === AppState.IDLE && (
            <section className="flex flex-col items-center justify-center min-h-[400px]">
              <DropZone onFilesLoaded={handleFilesLoaded} />

              <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-center max-w-6xl mx-auto">
                {[
                  { icon: Zap, title: "Blazing Fast", desc: `Powered by ${config.selectedModel} for rapid processing.` },
                  { icon: RotateCcw, title: "Smart Resume", desc: "Auto-saves and skips translated parts." },
                  { icon: FileVideo, title: "Standard SRT", desc: "Preserves original timecodes and formatting." },
                  { icon: ShieldCheck, title: "Secure", desc: "Your API Key is stored locally." }
                ].map((item, i) => (
                  <div key={i} className="p-6 rounded-xl bg-white/60 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-700/50 shadow-sm dark:shadow-none">
                    <item.icon className="w-8 h-8 mx-auto mb-4 text-gray-500 dark:text-gray-400" />
                    <h3 className="font-semibold text-gray-900 dark:text-gray-200 mb-2">{item.title}</h3>
                    <p className="text-sm text-gray-500">{item.desc}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {appState !== AppState.IDLE && appState !== AppState.ERROR && (
            <div className={`grid ${config.showSubtitleList ? 'lg:grid-cols-3' : 'lg:grid-cols-1 max-w-2xl mx-auto'} gap-8 transition-all`}>

              <div className="lg:col-span-1 space-y-6">

                <div className="bg-white/80 dark:bg-gray-800/50 backdrop-blur-sm border border-gray-200 dark:border-gray-700 p-6 rounded-2xl shadow-xl">
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="p-2 bg-blue-500/20 rounded-lg text-blue-600 dark:text-blue-400">
                      <FileVideo size={20} />
                    </div>
                    <div>
                      <h3 className="font-medium text-gray-900 dark:text-white truncate max-w-[200px]">{fileName}</h3>
                      <p className="text-xs text-gray-400">{subtitles.length} lines detected</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                        Target Language
                      </label>
                      <div className="relative">

                        <Languages className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 z-10 pointer-events-none" size={16} />
                        <LanguageSelector
                          value={config.targetLang}
                          onChange={(val) => updateConfig('targetLang', val)}
                          disabled={appState === AppState.TRANSLATING}
                          className="pl-10"
                        />
                      </div>
                    </div>

                    {appState === AppState.READY && (
                      <div className="space-y-3">
                        <button
                          onClick={handleTranslate}
                          className="w-full flex items-center justify-center space-x-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium py-3 px-4 rounded-xl transition-all shadow-lg hover:shadow-blue-500/25 active:scale-95"
                        >
                          <Sparkles size={18} />
                          <span>{isRestoredSession ? 'Resume Translation' : 'Start Translation'}</span>
                        </button>

                        {isRestoredSession && (
                          <button
                            onClick={handleReset}
                            className="w-full flex items-center justify-center space-x-2 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 font-medium py-2.5 px-4 rounded-xl transition-all"
                          >
                            <X size={16} />
                            <span>Cancel</span>
                          </button>
                        )}
                      </div>
                    )}

                    {appState === AppState.TRANSLATING && (
                      <div className="space-y-3">
                        <div className="py-2">
                          <ProgressBar current={progress} total={subtitles.length} label="Translating..." />
                        </div>
                        <button
                          onClick={handleStopTranslation}
                          className="w-full flex items-center justify-center space-x-2 bg-red-600 hover:bg-red-500 text-white font-medium py-2.5 px-4 rounded-xl transition-all shadow-lg hover:shadow-red-500/25 active:scale-95"
                        >
                          <X size={18} />
                          <span>Stop Translation</span>
                        </button>
                      </div>
                    )}

                    {appState === AppState.COMPLETED && (
                      <div className="space-y-3 animate-fade-in">
                        {tokensUsed && (
                          <div className="bg-gray-50 dark:bg-gray-900/50 p-3 rounded-lg border border-gray-200 dark:border-gray-700/50 text-xs space-y-1 mb-2">
                            <div className="flex justify-between text-gray-500 dark:text-gray-400">
                              <span>Prompt Tokens:</span>
                              <span className="text-gray-200">{tokensUsed.promptTokens}</span>
                            </div>
                            <div className="flex justify-between text-gray-500 dark:text-gray-400">
                              <span>Response Tokens:</span>
                              <span className="text-gray-900 dark:text-gray-200">{tokensUsed.responseTokens}</span>
                            </div>
                            <div className="pt-1 mt-1 border-t border-gray-200 dark:border-gray-700/50 flex justify-between font-medium text-blue-600 dark:text-blue-300">
                              <span>Total Tokens:</span>
                              <span>{tokensUsed.totalTokens}</span>
                            </div>
                          </div>
                        )}
                        <button
                          onClick={handleDownload}
                          className="w-full flex items-center justify-center space-x-2 bg-green-600 hover:bg-green-500 text-white font-medium py-3 px-4 rounded-xl transition-all shadow-lg hover:shadow-green-500/25 active:scale-95"
                        >
                          <Download size={18} />
                          <span>Download SRT</span>
                        </button>
                        <button
                          onClick={handleReset}
                          className="w-full flex items-center justify-center space-x-2 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 font-medium py-2 px-4 rounded-xl transition-all"
                        >
                          <RotateCcw size={16} />
                          <span>Translate Another</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white/60 dark:bg-gray-800/30 border border-gray-200 dark:border-gray-700/50 p-6 rounded-2xl shadow-sm dark:shadow-none">
                  <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">How it works</h4>
                  <p className="text-xs text-gray-500 leading-relaxed">
                    We send your subtitles in batches ({config.batchSize}) to Google Gemini ({config.selectedModel}). The AI analyzes the context of the conversation to provide more accurate translations than standard literal translators. It preserves all timing and subtitle IDs.
                  </p>
                </div>

              </div>

              {config.showSubtitleList && (
                <div className="lg:col-span-2 h-[600px] lg:h-auto animate-fade-in">
                  <SubtitleList subtitles={subtitles} />
                </div>
              )}

            </div>
          )}

          {appState === AppState.ERROR && (
            <div className="flex flex-col items-center justify-center min-h-[400px] text-center space-y-4">
              <div className="p-4 bg-red-500/10 text-red-500 rounded-full">
                <Zap size={32} />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Something went wrong</h3>
              <p className="text-gray-500 dark:text-gray-400 max-w-md">{errorMsg}</p>
              <div className="flex gap-4">
                <button
                  onClick={() => setShowSettings(true)}
                  className="mt-4 flex items-center space-x-2 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
                >
                  <Settings size={18} />
                  <span>Check Settings</span>
                </button>
                <button
                  onClick={handleReset}
                  className="mt-4 flex items-center space-x-2 text-blue-400 hover:text-blue-300 transition-colors"
                >
                  <RotateCcw size={18} />
                  <span>Try Again</span>
                </button>
              </div>
            </div>
          )}

        </main>

        <footer className="mt-16 py-8 border-t border-gray-200 dark:border-gray-700/50">
          <div className="flex flex-col items-center gap-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Built with ❤️ by Mohamed Makroune
            </p>
            <div className="flex items-center gap-4">
              <a
                href="https://github.com/MAKROUNE"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2 bg-white/60 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-700/50 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-all shadow-sm hover:shadow-md group"
                title="GitHub Profile"
              >
                <Github size={18} className="text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-white transition-colors" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-white transition-colors">GitHub</span>
              </a>
              <a
                href="https://www.linkedin.com/in/makroune-mohamed"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2 bg-white/60 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-700/50 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all shadow-sm hover:shadow-md group"
                title="LinkedIn Profile"
              >
                <Linkedin size={18} className="text-blue-600 dark:text-blue-400 group-hover:text-blue-700 dark:group-hover:text-blue-300 transition-colors" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300 group-hover:text-blue-700 dark:group-hover:text-blue-300 transition-colors">LinkedIn</span>
              </a>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default App;
