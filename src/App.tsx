import { useEffect, useState } from 'react';
import { loadProgress, saveProgress } from './lib/storage';
import { LESSONS } from './data/lessons';
import PlayPage from './pages/PlayPage';
import AnalyzePage from './pages/AnalyzePage';
import LearnPage from './pages/LearnPage';
import ProgressPage from './pages/ProgressPage';
import { AnalyzeIcon, LearnIcon, PlayIcon, ProgressIcon } from './components/Icons';
import { CoachContext, getCoach } from './lib/coaches';
import type { GameRecord, ProgressState, ReviewSpeed, Settings } from './lib/types';

type Tab = 'play' | 'analyze' | 'learn' | 'progress';

const TABS: { id: Tab; label: string }[] = [
  { id: 'play', label: 'Chơi' },
  { id: 'analyze', label: 'Phân tích' },
  { id: 'learn', label: 'Bài học' },
  { id: 'progress', label: 'Tiến bộ' },
];

function iconFor(id: Tab) {
  switch (id) {
    case 'play':
      return <PlayIcon />;
    case 'analyze':
      return <AnalyzeIcon />;
    case 'learn':
      return <LearnIcon />;
    case 'progress':
      return <ProgressIcon />;
  }
}

function initialTab(): Tab {
  const h = window.location.hash.replace('#', '');
  return TABS.some((t) => t.id === h) ? (h as Tab) : 'play';
}

export default function App() {
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress());
  const [tab, setTab] = useState<Tab>(initialTab);
  const [analysisId, setAnalysisId] = useState<string | null>(null);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  useEffect(() => {
    try {
      window.history.replaceState(null, '', `#${tab}`);
    } catch {
      /* ignore */
    }
  }, [tab]);

  const updateSettings = (patch: Partial<Settings>) =>
    setProgress((p) => ({ ...p, settings: { ...p.settings, ...patch } }));

  const saveGame = (rec: GameRecord) => setProgress((p) => ({ ...p, games: [rec, ...p.games].slice(0, 300) }));

  const updateGame = (id: string, patch: Partial<GameRecord>) =>
    setProgress((p) => ({ ...p, games: p.games.map((g) => (g.id === id ? { ...g, ...patch } : g)) }));

  const markLesson = (id: string) =>
    setProgress((p) => ({
      ...p,
      lessons: { ...p.lessons, [id]: { done: true, completedAt: p.lessons[id]?.completedAt ?? new Date().toISOString() } },
    }));

  const openAnalysis = (id: string) => {
    setAnalysisId(id);
    setTab('analyze');
    window.scrollTo({ top: 0 });
  };

  const resetProgress = () => {
    setProgress((p) => ({ ...p, games: [], lessons: {} }));
    setAnalysisId(null);
  };

  const coach = getCoach(progress.settings.coachId);

  return (
    <CoachContext.Provider value={coach}>
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-logo">♞</span>
          <div className="brand-text">
            <b>Coach Cờ</b>
            <small>Huấn luyện viên cờ vua</small>
          </div>
        </div>
        <nav className="side-nav" aria-label="Điều hướng chính">
          {TABS.map((t) => (
            <button key={t.id} className={`nav-item ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
              {iconFor(t.id)}
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div>Engine: Stockfish 19 (WASM)</div>
          <div>Chạy hoàn toàn trên máy bạn</div>
          <div>Dữ liệu lưu trong trình duyệt</div>
        </div>
      </aside>

      <main className="main">
        <div className="page" hidden={tab !== 'play'}>
          <PlayPage
            settings={progress.settings}
            playerName={progress.playerName}
            updateSettings={updateSettings}
            saveGame={saveGame}
            onAnalyze={openAnalysis}
          />
        </div>
        <div className="page" hidden={tab !== 'analyze'}>
          <AnalyzePage
            selectedId={analysisId}
            games={progress.games}
            onSelect={setAnalysisId}
            onUpdateGame={updateGame}
            reviewSpeed={progress.settings.reviewSpeed}
            onSpeedChange={(s: ReviewSpeed) => updateSettings({ reviewSpeed: s })}
            active={tab === 'analyze'}
          />
        </div>
        <div className="page" hidden={tab !== 'learn'}>
          <LearnPage lessonsDone={progress.lessons} onLessonDone={markLesson} />
        </div>
        <div className="page" hidden={tab !== 'progress'}>
          <ProgressPage
            progress={progress}
            lessonsTotal={LESSONS.length}
            onRename={(name) => setProgress((p) => ({ ...p, playerName: name }))}
            onCoachChange={(coachId) => updateSettings({ coachId })}
            onOpenAnalysis={openAnalysis}
            onImport={(p) => {
              setProgress(p);
              setAnalysisId(null);
            }}
            onReset={resetProgress}
          />
        </div>
      </main>

      <nav className="tabbar" aria-label="Điều hướng">
        {TABS.map((t) => (
          <button key={t.id} className={`tab-item ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {iconFor(t.id)}
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
    </CoachContext.Provider>
  );
}
