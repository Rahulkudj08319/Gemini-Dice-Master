
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { DiceType, RollResult, DiceTheme, SavedTheme } from './types';
import Dice from './components/Dice';
import { getFateAnalysis } from './services/geminiService';
import { sounds } from './services/soundService';

const DICE_TYPES: DiceType[] = [4, 6, 8, 10, 12, 20, 100];
const DEFAULT_THEME: DiceTheme = {
  4: '#6366f1',
  6: '#e11d48',
  8: '#8b5cf6',
  10: '#ec4899',
  12: '#10b981',
  20: '#f59e0b',
  100: '#3b82f6'
};

const App: React.FC = () => {
  const [selectedDice, setSelectedDice] = useState<DiceType>(20);
  const [history, setHistory] = useState<RollResult[]>([]);
  const [currentValue, setCurrentValue] = useState<number | null>(null);
  const [isRolling, setIsRolling] = useState(false);
  const [fateMessage, setFateMessage] = useState<string>("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [filterType, setFilterType] = useState<DiceType | 'all'>('all');
  
  const [theme, setTheme] = useState<DiceTheme>(() => {
    const saved = localStorage.getItem('dice-theme');
    return saved ? JSON.parse(saved) : DEFAULT_THEME;
  });

  const [savedThemes, setSavedThemes] = useState<SavedTheme[]>(() => {
    const saved = localStorage.getItem('saved-dice-themes');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('dice-theme', JSON.stringify(theme));
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('saved-dice-themes', JSON.stringify(savedThemes));
  }, [savedThemes]);

  useEffect(() => {
    sounds.setMuted(isMuted);
  }, [isMuted]);

  const updateDiceColor = (type: DiceType, color: string) => {
    setTheme(prev => ({ ...prev, [type]: color }));
  };

  const saveCurrentTheme = () => {
    const name = prompt("Enter a name for this theme:", `Theme ${savedThemes.length + 1}`);
    if (!name) return;
    
    const newTheme: SavedTheme = {
      id: Math.random().toString(36).substr(2, 9),
      name,
      theme: { ...theme }
    };
    setSavedThemes(prev => [...prev, newTheme]);
    sounds.playTick();
  };

  const loadTheme = (savedTheme: SavedTheme) => {
    setTheme(savedTheme.theme);
    sounds.playTick();
  };

  const deleteTheme = (id: string) => {
    setSavedThemes(prev => prev.filter(t => t.id !== id));
    sounds.playTick();
  };

  const rollDice = useCallback(() => {
    if (isRolling) return;
    
    setIsRolling(true);
    sounds.playRoll();
    
    setTimeout(() => {
      const newValue = Math.floor(Math.random() * selectedDice) + 1;
      const newRoll: RollResult = {
        id: Math.random().toString(36).substr(2, 9),
        timestamp: Date.now(),
        diceType: selectedDice,
        value: newValue,
      };

      setCurrentValue(newValue);
      setHistory(prev => [newRoll, ...prev].slice(0, 100));
      setIsRolling(false);
      sounds.playTick();
    }, 600);
  }, [selectedDice, isRolling]);

  const clearHistory = () => {
    setHistory([]);
    setCurrentValue(null);
    setFateMessage("");
    sounds.playTick();
  };

  const filteredHistory = useMemo(() => {
    if (filterType === 'all') return history;
    return history.filter(h => h.diceType === filterType);
  }, [history, filterType]);

  const stats = useMemo(() => {
    if (filteredHistory.length === 0) return null;
    const values = filteredHistory.map(h => h.value);
    const sum = values.reduce((a, b) => a + b, 0);
    const distribution: Record<number, number> = {};
    filteredHistory.forEach(h => {
      distribution[h.value] = (distribution[h.value] || 0) + 1;
    });

    const chartData = Object.entries(distribution)
      .map(([val, count]) => ({ value: parseInt(val), count }))
      .sort((a, b) => a.value - b.value);

    return {
      avg: (sum / values.length).toFixed(1),
      max: Math.max(...values),
      min: Math.min(...values),
      total: values.length,
      chartData
    };
  }, [filteredHistory]);

  const probabilityDistribution = useMemo(() => {
    const prob = (100 / selectedDice).toFixed(1);
    return Array.from({ length: selectedDice }, (_, i) => ({
      face: i + 1,
      probability: prob
    }));
  }, [selectedDice]);

  const handleAskFate = async () => {
    if (history.length < 3) {
      setFateMessage("The Oracle requires more data. Roll at least 3 times.");
      return;
    }
    setIsAnalyzing(true);
    setFateMessage(""); // Clear old message while loading
    const rolls = history.slice(0, 10).map(h => h.value);
    const msg = await getFateAnalysis(rolls, selectedDice);
    setFateMessage(msg);
    setIsAnalyzing(false);
    sounds.playOracle();
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8 space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-700 pb-6">
        <div>
          <h1 className="text-4xl font-extrabold bg-gradient-to-r from-indigo-400 to-rose-400 bg-clip-text text-transparent">
            Gemini Dice Master
          </h1>
          <p className="text-slate-400 mt-1">High-fidelity rolling with AI destiny analysis</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setIsMuted(!isMuted)}
            className="p-2 rounded-lg bg-slate-800 text-slate-400 hover:bg-slate-700 transition-colors"
            title={isMuted ? "Unmute" : "Mute"}
          >
            <i className={`fa-solid ${isMuted ? 'fa-volume-xmark' : 'fa-volume-high'}`}></i>
          </button>
          <button 
            onClick={() => { setShowSettings(!showSettings); sounds.playTick(); }}
            className={`p-2 rounded-lg transition-colors ${showSettings ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
            title="Dice Customization"
          >
            <i className="fa-solid fa-palette text-xl"></i>
          </button>
          <div className="flex flex-wrap gap-2">
            {DICE_TYPES.map(type => (
              <button
                key={type}
                onClick={() => { setSelectedDice(type); sounds.playTick(); }}
                className={`px-4 py-2 rounded-full font-bold transition-all ${
                  selectedDice === type 
                    ? 'text-white ring-2 shadow-lg scale-105' 
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:scale-105'
                }`}
                style={{ 
                  backgroundColor: selectedDice === type ? theme[type] : undefined,
                  borderColor: selectedDice === type ? 'rgba(255,255,255,0.4)' : 'transparent'
                }}
              >
                d{type}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Settings Panel */}
      {showSettings && (
        <section className="bg-slate-800/80 border border-slate-600 rounded-2xl p-6 animate-in slide-in-from-top-4 duration-300 space-y-6">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <i className="fa-solid fa-sliders text-indigo-400"></i>
                Dice Customization
              </h3>
              <button 
                onClick={saveCurrentTheme}
                className="text-xs px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors flex items-center gap-2"
              >
                <i className="fa-solid fa-floppy-disk"></i>
                Save Current Theme
              </button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
              {DICE_TYPES.map(type => (
                <div key={type} className="bg-slate-900/50 p-3 rounded-xl border border-slate-700 flex flex-col items-center gap-2">
                  <span className="text-xs font-bold text-slate-500 uppercase">D{type}</span>
                  <input 
                    type="color" 
                    value={theme[type]} 
                    onChange={(e) => updateDiceColor(type, e.target.value)}
                    className="w-full h-8 cursor-pointer bg-transparent border-none rounded overflow-hidden"
                  />
                </div>
              ))}
            </div>
          </div>

          {savedThemes.length > 0 && (
            <div className="border-t border-slate-700 pt-4">
              <h4 className="text-sm font-bold text-slate-400 mb-3 uppercase tracking-wider">Saved Themes</h4>
              <div className="flex flex-wrap gap-3">
                {savedThemes.map(st => (
                  <div key={st.id} className="flex items-center gap-1 bg-slate-900 rounded-lg p-1 border border-slate-700">
                    <button 
                      onClick={() => loadTheme(st)}
                      className="px-3 py-1 text-xs hover:text-indigo-400 transition-colors"
                    >
                      {st.name}
                    </button>
                    <button 
                      onClick={() => deleteTheme(st.id)}
                      className="p-1 text-slate-600 hover:text-rose-500 transition-colors"
                    >
                      <i className="fa-solid fa-xmark text-[10px]"></i>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <main className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <section className="lg:col-span-2 space-y-6">
          <div className="bg-slate-800/50 border border-slate-700 rounded-3xl p-12 flex flex-col items-center justify-center min-h-[400px] shadow-inner relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-indigo-500/10 via-transparent to-transparent"></div>
            
            <Dice 
              type={selectedDice} 
              value={currentValue} 
              isRolling={isRolling} 
              size="lg" 
              color={theme[selectedDice]}
            />
            
            <div className="mt-12 space-y-4 text-center z-10">
              <button
                onClick={rollDice}
                disabled={isRolling}
                className="group relative px-10 py-4 disabled:opacity-50 disabled:cursor-not-allowed rounded-2xl font-black text-xl shadow-2xl transition-all hover:scale-105 active:scale-95 text-white"
                style={{ backgroundColor: theme[selectedDice] }}
              >
                <span className="flex items-center gap-3">
                  <i className={`fa-solid fa-dice ${isRolling ? 'animate-spin' : ''}`}></i>
                  {isRolling ? 'ROLLING...' : 'ROLL DICE'}
                </span>
                <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl"></div>
              </button>
              <p className="text-slate-500 text-sm uppercase tracking-widest font-bold">
                Press Space or Click to Roll
              </p>
            </div>
          </div>

          {/* AI Fate Oracle with Enhanced Loading */}
          <div className="bg-gradient-to-br from-slate-900/40 to-slate-800/40 border border-indigo-500/30 rounded-2xl p-6 relative overflow-hidden group">
            {isAnalyzing && (
              <div className="absolute inset-0 bg-indigo-500/5 animate-pulse pointer-events-none"></div>
            )}
            <div className="flex items-center justify-between mb-4 relative z-10">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <i className={`fa-solid fa-sparkles ${isAnalyzing ? 'animate-spin text-indigo-400' : 'text-amber-400'}`}></i>
                AI Fate Oracle
              </h3>
              <button 
                onClick={handleAskFate}
                disabled={isAnalyzing || history.length === 0}
                className={`relative overflow-hidden text-xs px-4 py-1.5 rounded-lg border transition-all ${
                  isAnalyzing 
                    ? 'bg-indigo-500/10 text-indigo-200 border-indigo-500/50 cursor-wait' 
                    : 'bg-indigo-500/20 hover:bg-indigo-500/40 text-indigo-300 border-indigo-500/30'
                }`}
              >
                {isAnalyzing ? (
                  <span className="flex items-center gap-2">
                    <i className="fa-solid fa-circle-notch animate-spin"></i>
                    Consulting Arcane...
                  </span>
                ) : 'Read my Fate'}
                {isAnalyzing && (
                   <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full animate-[shimmer_1.5s_infinite]"></div>
                )}
              </button>
            </div>
            
            <div className="min-h-[80px] flex items-center justify-center relative z-10">
              {isAnalyzing ? (
                <div className="flex flex-col items-center gap-3 text-indigo-300 animate-in fade-in zoom-in duration-500">
                  <div className="relative">
                    <div className="absolute inset-0 bg-indigo-400 blur-xl opacity-20 animate-ping"></div>
                    <i className="fa-solid fa-wand-magic-sparkles text-3xl opacity-80 animate-bounce"></i>
                  </div>
                  <p className="text-sm font-medium tracking-tight italic opacity-70">Sifting through the probabilistic weave...</p>
                </div>
              ) : fateMessage ? (
                <p className="italic text-slate-300 text-lg leading-relaxed animate-in fade-in slide-in-from-bottom-2 duration-700">"{fateMessage}"</p>
              ) : (
                <p className="opacity-40 text-sm italic">Roll at least 3 times and ask the oracle to interpret your luck.</p>
              )}
            </div>
          </div>
        </section>

        <aside className="space-y-6">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-400 uppercase text-xs tracking-widest">Statistics & Probability</h3>
            </div>
            
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-900 p-3 rounded-xl border border-slate-700">
                  <div className="text-xs text-slate-500 mb-1">Theoretical Prob.</div>
                  <div className="text-2xl font-bold text-indigo-400">{(100/selectedDice).toFixed(1)}%</div>
                  <div className="text-[10px] text-slate-600 uppercase">Per Face (D{selectedDice})</div>
                </div>
                <div className="bg-slate-900 p-3 rounded-xl border border-slate-700">
                  <div className="text-xs text-slate-500 mb-1">Total Rolls</div>
                  <div className="text-2xl font-bold text-rose-400">{stats?.total || 0}</div>
                  <div className="text-[10px] text-slate-600 uppercase">{filterType === 'all' ? 'All Dice' : `D${filterType} Only`}</div>
                </div>
              </div>

              {stats ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-900/50 p-3 rounded-xl border border-slate-700">
                      <div className="text-xs text-slate-500 mb-1">Session Avg</div>
                      <div className="text-xl font-bold text-slate-200">{stats.avg}</div>
                    </div>
                    <div className="bg-slate-900/50 p-3 rounded-xl border border-slate-700">
                      <div className="text-xs text-slate-500 mb-1">Range</div>
                      <div className="text-xl font-bold text-slate-200">{stats.min} - {stats.max}</div>
                    </div>
                  </div>
                  
                  <div className="h-40 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.chartData}>
                        <XAxis dataKey="value" hide />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#fff' }}
                          itemStyle={{ color: '#818cf8' }}
                        />
                        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                          {stats.chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.value === currentValue ? '#f43f5e' : theme[selectedDice]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-slate-600 italic text-sm border border-dashed border-slate-700 rounded-xl">
                  Roll some dice to see session stats
                </div>
              )}
            </div>
          </div>

          <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 shadow-xl flex flex-col h-[400px]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex flex-col gap-1">
                <h3 className="font-bold text-slate-400 uppercase text-xs tracking-widest">Roll History</h3>
                <div className="flex gap-2">
                  <select 
                    value={filterType} 
                    onChange={(e) => setFilterType(e.target.value === 'all' ? 'all' : parseInt(e.target.value) as DiceType)}
                    className="bg-slate-900 text-[10px] text-slate-400 border border-slate-700 rounded px-2 py-0.5 outline-none focus:border-indigo-500"
                  >
                    <option value="all">All Dice</option>
                    {DICE_TYPES.map(t => <option key={t} value={t}>D{t} Only</option>)}
                  </select>
                </div>
              </div>
              <button onClick={clearHistory} className="text-[10px] text-slate-500 hover:text-rose-400 uppercase tracking-tighter">Clear</button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
              {filteredHistory.map((roll) => (
                <div key={roll.id} className="flex items-center justify-between bg-slate-900/50 p-3 rounded-xl border border-slate-700 group hover:border-indigo-500/50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div 
                      className="w-8 h-8 rounded flex items-center justify-center text-[10px] font-bold text-white shadow-sm"
                      style={{ backgroundColor: theme[roll.diceType] }}
                    >
                      D{roll.diceType}
                    </div>
                    <span className="text-lg font-bold">{roll.value}</span>
                  </div>
                  <span className="text-[10px] text-slate-600">{new Date(roll.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                </div>
              ))}
              {filteredHistory.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full opacity-20">
                  <i className="fa-solid fa-clock-rotate-left text-4xl mb-2"></i>
                  <p className="text-xs">No rolls found</p>
                </div>
              )}
            </div>
          </div>
        </aside>
      </main>

      <footer className="pt-12 pb-8 text-center text-slate-600 text-xs border-t border-slate-800">
        <p>© 2024 Gemini Dice Master • Built with React & Tailwind</p>
      </footer>

      <RollShortcutHandler onRoll={rollDice} />
    </div>
  );
};

const RollShortcutHandler: React.FC<{ onRoll: () => void }> = ({ onRoll }) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        onRoll();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onRoll]);
  return null;
};

export default App;
