import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  Square, 
  CheckCircle2, 
  Circle, 
  Loader2, 
  Brain, 
  Target, 
  Terminal,
  RefreshCw,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import { cn } from './lib/utils';
import { Task, TaskStatus, AgentState } from './types';
import { decomposeGoal, executeTask } from './services/gemini';

export default function App() {
  const [goal, setGoal] = useState('');
  const [state, setState] = useState<AgentState>({
    goal: '',
    tasks: [],
    isWorking: false,
    logs: [],
  });
  const [currentTaskIndex, setCurrentTaskIndex] = useState(-1);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [state.logs, state.tasks]);

  const addLog = (message: string) => {
    setState(prev => ({ ...prev, logs: [...prev.logs, `[${new Date().toLocaleTimeString()}] ${message}`] }));
  };

  const startAgent = async () => {
    if (!goal.trim()) return;

    setState({
      goal,
      tasks: [],
      isWorking: true,
      logs: [],
    });
    addLog(`Initializing agent with goal: "${goal}"`);
    
    try {
      addLog("Decomposing goal into actionable tasks...");
      const tasks = await decomposeGoal(goal);
      setState(prev => ({ ...prev, tasks }));
      addLog(`Created ${tasks.length} tasks.`);
      setCurrentTaskIndex(0);
    } catch (error) {
      addLog(`Error during decomposition: ${error}`);
      setState(prev => ({ ...prev, isWorking: false }));
    }
  };

  useEffect(() => {
    const runCurrentTask = async () => {
      if (!state.isWorking || currentTaskIndex < 0 || currentTaskIndex >= state.tasks.length) {
        if (currentTaskIndex >= state.tasks.length && state.isWorking) {
          addLog("All tasks completed. Goal achieved.");
          setState(prev => ({ ...prev, isWorking: false }));
        }
        return;
      }

      const task = state.tasks[currentTaskIndex];
      addLog(`Executing task ${currentTaskIndex + 1}: ${task.title}`);
      
      setState(prev => ({
        ...prev,
        tasks: prev.tasks.map((t, i) => i === currentTaskIndex ? { ...t, status: TaskStatus.IN_PROGRESS } : t)
      }));

      try {
        const { result, thought } = await executeTask(state.goal, task, state.tasks);
        
        setState(prev => ({
          ...prev,
          tasks: prev.tasks.map((t, i) => i === currentTaskIndex ? { 
            ...t, 
            status: TaskStatus.COMPLETED,
            result,
            thought
          } : t)
        }));
        
        addLog(`Task ${currentTaskIndex + 1} completed.`);
        setCurrentTaskIndex(prev => prev + 1);
      } catch (error) {
        addLog(`Error executing task ${currentTaskIndex + 1}: ${error}`);
        setState(prev => ({
          ...prev,
          tasks: prev.tasks.map((t, i) => i === currentTaskIndex ? { ...t, status: TaskStatus.FAILED } : t),
          isWorking: false
        }));
      }
    };

    runCurrentTask();
  }, [currentTaskIndex, state.isWorking]);

  const stopAgent = () => {
    setState(prev => ({ ...prev, isWorking: false }));
    addLog("Agent stopped by user.");
  };

  const resetAgent = () => {
    setState({
      goal: '',
      tasks: [],
      isWorking: false,
      logs: [],
    });
    setGoal('');
    setCurrentTaskIndex(-1);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 font-sans selection:bg-indigo-500/30">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-900/50 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight">Astra <span className="text-indigo-400">Agent</span></h1>
          </div>
          <div className="flex items-center gap-4">
            {state.isWorking && (
              <div className="flex items-center gap-2 px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-full">
                <Loader2 className="w-3 h-3 text-indigo-400 animate-spin" />
                <span className="text-xs font-medium text-indigo-400 uppercase tracking-wider">Agent Active</span>
              </div>
            )}
            <button 
              onClick={resetAgent}
              className="p-2 hover:bg-zinc-800 rounded-lg transition-colors text-zinc-400 hover:text-zinc-100"
              title="Reset"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Input & Tasks */}
        <div className="lg:col-span-7 space-y-8">
          {/* Goal Input */}
          <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center gap-2 mb-4 text-zinc-400">
              <Target className="w-4 h-4" />
              <h2 className="text-sm font-medium uppercase tracking-wider">Define Objective</h2>
            </div>
            <div className="flex gap-3">
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                disabled={state.isWorking}
                placeholder="e.g., Plan a 3-day trip to Tokyo focused on tech and sushi..."
                className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all disabled:opacity-50"
              />
              {!state.isWorking ? (
                <button
                  onClick={startAgent}
                  disabled={!goal.trim()}
                  className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-500 px-6 py-3 rounded-xl font-medium flex items-center gap-2 transition-all shadow-lg shadow-indigo-600/20"
                >
                  <Play className="w-4 h-4" />
                  Run
                </button>
              ) : (
                <button
                  onClick={stopAgent}
                  className="bg-red-600 hover:bg-red-500 px-6 py-3 rounded-xl font-medium flex items-center gap-2 transition-all shadow-lg shadow-red-600/20"
                >
                  <Square className="w-4 h-4" />
                  Stop
                </button>
              )}
            </div>
          </section>

          {/* Task List */}
          <section className="space-y-4">
            <div className="flex items-center justify-between px-2">
              <div className="flex items-center gap-2 text-zinc-400">
                <Sparkles className="w-4 h-4" />
                <h2 className="text-sm font-medium uppercase tracking-wider">Execution Plan</h2>
              </div>
              <span className="text-xs text-zinc-500">{state.tasks.length} Tasks</span>
            </div>

            <div className="space-y-3">
              <AnimatePresence mode="popLayout">
                {state.tasks.length === 0 ? (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="bg-zinc-900/30 border border-dashed border-zinc-800 rounded-2xl p-12 flex flex-col items-center justify-center text-center"
                  >
                    <div className="w-12 h-12 bg-zinc-800 rounded-full flex items-center justify-center mb-4">
                      <Target className="w-6 h-6 text-zinc-500" />
                    </div>
                    <p className="text-zinc-500">Enter a goal above to generate a plan.</p>
                  </motion.div>
                ) : (
                  state.tasks.map((task, index) => (
                    <motion.div
                      key={task.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className={cn(
                        "group border rounded-2xl p-5 transition-all",
                        task.status === TaskStatus.IN_PROGRESS 
                          ? "bg-indigo-500/5 border-indigo-500/30 ring-1 ring-indigo-500/20 shadow-lg shadow-indigo-500/5" 
                          : "bg-zinc-900 border-zinc-800 hover:border-zinc-700"
                      )}
                    >
                      <div className="flex items-start gap-4">
                        <div className="mt-1">
                          {task.status === TaskStatus.COMPLETED ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                          ) : task.status === TaskStatus.IN_PROGRESS ? (
                            <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
                          ) : task.status === TaskStatus.FAILED ? (
                            <Circle className="w-5 h-5 text-red-500" />
                          ) : (
                            <Circle className="w-5 h-5 text-zinc-700" />
                          )}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <h3 className={cn(
                              "font-medium",
                              task.status === TaskStatus.COMPLETED && "text-zinc-400 line-through decoration-zinc-600"
                            )}>
                              {task.title}
                            </h3>
                            <span className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest">Task {index + 1}</span>
                          </div>
                          <p className="text-sm text-zinc-500 mb-3">{task.description}</p>
                          
                          {task.thought && (
                            <div className="bg-zinc-950/50 rounded-lg p-3 mb-3 border border-zinc-800/50">
                              <div className="flex items-center gap-2 text-[10px] font-bold text-indigo-400 uppercase tracking-tighter mb-1">
                                <Brain className="w-3 h-3" />
                                Reasoning
                              </div>
                              <p className="text-xs text-zinc-400 italic leading-relaxed">
                                "{task.thought}"
                              </p>
                            </div>
                          )}

                          {task.result && (
                            <div className="bg-zinc-950 rounded-lg p-4 border border-zinc-800">
                              <div className="flex items-center gap-2 text-[10px] font-bold text-emerald-400 uppercase tracking-tighter mb-2">
                                <CheckCircle2 className="w-3 h-3" />
                                Outcome
                              </div>
                              <div className="text-sm text-zinc-300 prose prose-invert max-w-none prose-sm">
                                <Markdown>{task.result}</Markdown>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>
          </section>
        </div>

        {/* Right Column: Console/Logs */}
        <div className="lg:col-span-5">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden flex flex-col h-[calc(100vh-160px)] sticky top-28 shadow-2xl">
            <div className="bg-zinc-800/50 px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-zinc-400" />
                <span className="text-xs font-medium uppercase tracking-widest text-zinc-400">Agent Console</span>
              </div>
              <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                <div className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                <div className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
              </div>
            </div>
            <div 
              ref={scrollRef}
              className="flex-1 p-4 font-mono text-[11px] overflow-y-auto space-y-1.5 scrollbar-thin scrollbar-thumb-zinc-800"
            >
              {state.logs.length === 0 ? (
                <div className="text-zinc-700 italic">Waiting for process initialization...</div>
              ) : (
                state.logs.map((log, i) => (
                  <div key={i} className="flex gap-2">
                    <span className="text-indigo-500/50 shrink-0">›</span>
                    <span className={cn(
                      log.includes("Error") ? "text-red-400" : 
                      log.includes("completed") ? "text-emerald-400" : 
                      "text-zinc-400"
                    )}>
                      {log}
                    </span>
                  </div>
                ))
              )}
              {state.isWorking && (
                <div className="flex items-center gap-2 text-indigo-400">
                  <span className="animate-pulse">_</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-6xl mx-auto px-6 py-8 border-t border-zinc-900 text-center">
        <p className="text-xs text-zinc-600">
          Powered by Gemini 3 Flash • Autonomous Reasoning Engine v2.0
        </p>
      </footer>
    </div>
  );
}
