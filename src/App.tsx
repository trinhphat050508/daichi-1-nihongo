import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { QuickReferenceDrawer } from './components/QuickReferenceDrawer';
import { ShareAboutModal } from './components/ShareAboutModal';
import { KanjiWriteModal } from './components/kanji/KanjiWriteModal';
import { HomePage } from './pages/HomePage';
import { VocabPage } from './pages/VocabPage';
import { GrammarPage } from './pages/GrammarPage';
import { SentencesPage } from './pages/SentencesPage';
import { GamesPage } from './pages/GamesPage';
import { KanjiPage } from './pages/KanjiPage';
import { TypingPage } from './pages/TypingPage';
import { ProgressPage } from './pages/ProgressPage';

const AppRouter: React.FC = () => {
  const { activeTab } = useApp();

  return (
    <Layout>
      {activeTab === 'home' && <HomePage />}
      {activeTab === 'vocab' && <VocabPage />}
      {activeTab === 'grammar' && <GrammarPage />}
      {activeTab === 'sentences' && <SentencesPage />}
      {activeTab === 'kanji' && <KanjiPage />}
      {activeTab === 'typing' && <TypingPage />}
      {activeTab === 'games' && <GamesPage />}
      {activeTab === 'progress' && <ProgressPage />}
      <QuickReferenceDrawer />
      <ShareAboutModal />
      <KanjiWriteModal />
    </Layout>
  );
};

export const App: React.FC = () => (
  <AppProvider>
    <AppRouter />
  </AppProvider>
);

export default App;
