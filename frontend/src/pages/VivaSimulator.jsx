import React, { useState, useEffect } from 'react';
import axios from 'axios';
import AppLayout from '../components/AppLayout';
import { Mic2, Send, ChevronRight, Star, AlertCircle, History, TrendingUp } from 'lucide-react';

const VERDICT_CONFIG = {
  Excellent:         { color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/25' },
  Good:              { color: 'text-indigo-400',  bg: 'bg-indigo-500/10 border-indigo-500/25' },
  Satisfactory:      { color: 'text-yellow-400',  bg: 'bg-yellow-500/10 border-yellow-500/25' },
  'Needs Improvement': { color: 'text-red-400',   bg: 'bg-red-500/10 border-red-500/25' },
};

const VivaSimulator = () => {
  const [project, setProject] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [result, setResult] = useState(null);
  const [tab, setTab] = useState('practice'); // 'practice' | 'history'

  const fetchData = async () => {
    try {
      const projRes = await axios.get('/api/projects');
      if (projRes.data.data?.length > 0) {
        const proj = projRes.data.data[0];
        setProject(proj);

        if (proj.status === 'evaluated') {
          const evalRes = await axios.get(`/api/evaluations/project/${proj.projectId}`);
          setEvaluation(evalRes.data.data);

          const histRes = await axios.get(`/api/viva/history/${proj.projectId}`);
          setHistory(histRes.data.data || []);
        }
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const questions = evaluation?.aiVivaQuestions || [];
  const currentQ = questions[currentQIdx];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentQ || !answer.trim()) return;
    setEvaluating(true);
    setResult(null);

    try {
      const res = await axios.post('/api/viva/evaluate', {
        projectId: project.projectId,
        question: currentQ.question,
        expectedKeywords: currentQ.expectedKeywords || [],
        studentAnswer: answer,
      });
      setResult(res.data.data);
      setHistory(prev => [res.data.data, ...prev]);
    } catch (err) {
      console.error(err);
      alert('Evaluation failed. Check backend connection.');
    } finally {
      setEvaluating(false);
    }
  };

  const nextQuestion = () => {
    setCurrentQIdx(prev => (prev + 1) % questions.length);
    setAnswer('');
    setResult(null);
  };

  const avgScore = history.length > 0
    ? (history.reduce((s, h) => s + (h.aiScore || 0), 0) / history.length).toFixed(1)
    : null;

  if (loading) return (
    <AppLayout>
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-indigo-500" />
      </div>
    </AppLayout>
  );

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
              <Mic2 className="text-indigo-400" size={26} /> AI Viva Simulator
            </h1>
            <p className="text-sm text-gray-400 mt-1">Practice your project viva with AI-generated questions and instant feedback.</p>
          </div>
          {avgScore && (
            <div className="glass-container rounded-xl px-5 py-3 border border-indigo-500/20 text-center">
              <p className="text-xs text-gray-500">Avg Practice Score</p>
              <p className="text-2xl font-extrabold text-indigo-400">{avgScore}<span className="text-sm text-gray-500">/10</span></p>
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-800 pb-4">
          {['practice', 'history'].map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold capitalize transition-all ${
                tab === t
                  ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                  : 'text-gray-500 hover:text-gray-300 bg-white/3'
              }`}
            >
              {t === 'practice' ? '🎤 Practice Mode' : '📋 Session History'}
            </button>
          ))}
        </div>

        {/* No project / not evaluated yet */}
        {!project && (
          <div className="glass-container rounded-2xl p-8 text-center text-gray-500">
            <AlertCircle className="mx-auto mb-3 text-yellow-500" size={32} />
            <p>Create and submit a project from the Dashboard first.</p>
          </div>
        )}

        {project && !evaluation && (
          <div className="glass-container rounded-2xl p-8 text-center text-gray-500">
            <AlertCircle className="mx-auto mb-3 text-yellow-500" size={32} />
            <p>Your project hasn't been evaluated by a faculty member yet.</p>
            <p className="text-xs mt-2">Viva questions are generated after final grading is submitted.</p>
          </div>
        )}

        {/* Practice Mode */}
        {tab === 'practice' && evaluation && questions.length > 0 && (
          <div className="space-y-6">
            {/* Question Navigator */}
            <div className="flex gap-2 flex-wrap">
              {questions.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => { setCurrentQIdx(idx); setAnswer(''); setResult(null); }}
                  className={`w-9 h-9 rounded-xl text-xs font-bold border transition-all ${
                    idx === currentQIdx
                      ? 'bg-indigo-500 text-white border-indigo-400'
                      : 'bg-slate-800 text-gray-400 border-slate-700 hover:border-indigo-500/40'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>

            {/* Question Card */}
            <div className="glass-container rounded-2xl p-6 border border-indigo-500/15 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                      Question {currentQIdx + 1} of {questions.length}
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                      currentQ.difficulty === 'hard' ? 'text-red-400 bg-red-500/10 border-red-500/20'
                      : currentQ.difficulty === 'medium' ? 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20'
                      : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                    }`}>
                      {currentQ.difficulty || 'medium'}
                    </span>
                  </div>
                  <p className="text-base font-semibold text-white leading-relaxed">
                    {currentQ.question}
                  </p>
                </div>
              </div>

              {/* Expected Keywords (hint toggle) */}
              <details className="group">
                <summary className="text-xs text-indigo-400 cursor-pointer select-none hover:text-indigo-300 font-medium list-none flex items-center gap-1">
                  <ChevronRight size={12} className="group-open:rotate-90 transition-transform" />
                  Show expected concepts (hint)
                </summary>
                <div className="mt-2 flex flex-wrap gap-1.5 pt-2">
                  {(currentQ.expectedKeywords || []).map((kw, i) => (
                    <span key={i} className="text-[11px] px-2.5 py-1 bg-indigo-500/10 text-indigo-300 border border-indigo-500/15 rounded-full">
                      {kw}
                    </span>
                  ))}
                </div>
              </details>

              {/* Answer Input */}
              {!result ? (
                <form onSubmit={handleSubmit} className="space-y-3 pt-2 border-t border-slate-800">
                  {/* Helpful Tip */}
                  <div className="p-3.5 bg-indigo-500/5 border border-indigo-500/10 rounded-xl text-xs text-gray-400 space-y-1">
                    <p className="font-bold text-indigo-300">💡 Tip for a High Score:</p>
                    <p>Provide a detailed, structured technical response. Weave in the expected concepts shown in the hint box above to score higher.</p>
                    <p className="pt-1 text-[10px] text-gray-500 italic">Example structure: "To handle [concept], we implemented [method] which allowed us to achieve [result]..."</p>
                  </div>

                  <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider block">Your Answer</label>
                  <textarea
                    rows={5}
                    required
                    value={answer}
                    onChange={e => setAnswer(e.target.value)}
                    placeholder="Type your detailed technical answer here..."
                    className="w-full px-4 py-3 rounded-xl glass-input text-sm resize-none"
                  />
                  <button
                    type="submit"
                    disabled={evaluating}
                    className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-600 hover:to-violet-600 text-white text-sm font-semibold rounded-xl transition-all disabled:opacity-50"
                  >
                    <Send size={15} />
                    {evaluating ? 'Evaluating with Llama 3...' : 'Submit Answer for AI Grading'}
                  </button>
                </form>
              ) : (
                /* Result Card */
                <div className={`mt-4 p-5 rounded-2xl border ${VERDICT_CONFIG[result.verdict]?.bg || 'bg-slate-900 border-slate-800'} space-y-4`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-400 uppercase tracking-wider">AI Assessment Verdict</p>
                      <p className={`text-xl font-extrabold mt-0.5 ${VERDICT_CONFIG[result.verdict]?.color || 'text-white'}`}>
                        {result.verdict}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-400">Score</p>
                      <p className="text-3xl font-extrabold text-white">
                        {result.aiScore}<span className="text-sm text-gray-500">/10</span>
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs font-semibold text-emerald-400 mb-1">✓ Strengths</p>
                      <p className="text-xs text-gray-300 leading-relaxed">{result.strengths}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-yellow-400 mb-1">⚡ Improvements</p>
                      <p className="text-xs text-gray-300 leading-relaxed">{result.aiFeedback}</p>
                    </div>
                  </div>

                  <button
                    onClick={nextQuestion}
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-all"
                  >
                    Next Question →
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* History Mode */}
        {tab === 'history' && (
          <div className="space-y-4">
            {history.length === 0 ? (
              <div className="glass-container rounded-2xl p-8 text-center text-gray-500">
                <History className="mx-auto mb-3" size={32} />
                <p>No practice sessions yet. Start practicing above!</p>
              </div>
            ) : (
              history.map((session, idx) => {
                const cfg = VERDICT_CONFIG[session.verdict] || {};
                return (
                  <div key={idx} className="glass-container rounded-2xl p-5 border border-slate-800 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <p className="text-sm font-semibold text-white leading-snug flex-1">{session.question}</p>
                      <div className={`flex-shrink-0 px-3 py-1 rounded-xl text-xs font-bold border ${cfg.bg || ''} ${cfg.color || ''}`}>
                        {session.aiScore}/10 · {session.verdict}
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 italic border-l-2 border-indigo-500/30 pl-3">
                      "{session.studentAnswer?.slice(0, 200)}..."
                    </p>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div><span className="text-gray-500">Strengths: </span><span className="text-gray-300">{session.strengths}</span></div>
                      <div><span className="text-gray-500">Improve: </span><span className="text-gray-300">{session.aiFeedback}</span></div>
                    </div>
                    <p className="text-[10px] text-gray-600">{new Date(session.createdAt).toLocaleString()}</p>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default VivaSimulator;
