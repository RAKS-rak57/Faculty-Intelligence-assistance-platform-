import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import AppLayout from '../components/AppLayout';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { 
  FileText, CheckCircle, AlertTriangle, 
  Award, Download, Star, BarChart3 
} from 'lucide-react';

const FacultyDashboard = () => {
  const { userProfile, logout } = useAuth();
  const [projects, setProjects] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  // Selected project for grading modal
  const [selectedProject, setSelectedProject] = useState(null);
  const [rubric, setRubric] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPreview, setAiPreview] = useState(null);
  const [grades, setGrades] = useState({});
  const [overallFeedback, setOverallFeedback] = useState('');
  const [gradingSuccess, setGradingSuccess] = useState('');

  const fetchFacultyData = async () => {
    try {
      const projRes = await axios.get('/api/projects');
      setProjects(projRes.data.data);

      const analRes = await axios.get('/api/analytics');
      setAnalytics(analRes.data.data);

      const rubRes = await axios.get('/api/rubrics');
      setRubric(rubRes.data.data);
    } catch (err) {
      console.error("Failed to load faculty portal data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFacultyData();
  }, []);

  const openGradingModal = (proj) => {
    setSelectedProject(proj);
    setAiPreview(null);
    setGradingSuccess('');
    setOverallFeedback('');
    
    // Pre-populate input scores with 8 as default
    const initialGrades = {};
    if (rubric && rubric.criteria) {
      rubric.criteria.forEach(crit => {
        initialGrades[crit.name] = 8;
      });
    }
    setGrades(initialGrades);
  };

  const triggerAIPreview = async () => {
    if (!selectedProject || !rubric) return;
    setAiLoading(true);
    setAiPreview(null);
    try {
      const res = await axios.post('/api/evaluations/preview', {
        projectId: selectedProject.projectId,
        rubricId: rubric.rubricId
      });
      setAiPreview(res.data.data);
      
      // Auto fill form with AI suggested scores
      const newGrades = { ...grades };
      if (res.data.data.scores) {
        Object.entries(res.data.data.scores).forEach(([crit, detail]) => {
          newGrades[crit] = detail.score;
        });
      }
      setGrades(newGrades);
      setOverallFeedback(res.data.data.overallFeedback || '');
    } catch (err) {
      console.error(err);
      alert("AI preview failed. Ensure Groq API Key is active.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleGradeChange = (critName, val) => {
    setGrades({
      ...grades,
      [critName]: Number(val)
    });
  };

  const submitFinalGrades = async (e) => {
    e.preventDefault();
    if (!selectedProject || !rubric) return;

    try {
      const aiSuggestedOnly = {};
      if (aiPreview && aiPreview.scores) {
        Object.entries(aiPreview.scores).forEach(([crit, detail]) => {
          aiSuggestedOnly[crit] = detail.score;
        });
      }

      await axios.post('/api/evaluations', {
        projectId: selectedProject.projectId,
        rubricId: rubric.rubricId,
        scores: grades,
        aiSuggestedScores: aiSuggestedOnly,
        aiFeedback: overallFeedback
      });

      setGradingSuccess("Grades and viva questions saved successfully!");
      fetchFacultyData(); // Refresh analytics & projects list
      setTimeout(() => {
        setSelectedProject(null);
      }, 1500);
    } catch (err) {
      console.error(err);
      alert("Failed to submit grades.");
    }
  };

  const exportGrades = () => {
    window.open('/api/analytics/export', '_blank');
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="min-h-screen flex items-center justify-center">
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-indigo-500"></div>
        </div>
      </AppLayout>
    );
  }

  // Formatting data for Recharts Bar Chart
  const chartData = analytics ? [
    { name: 'Fail (<50)', count: analytics.gradeDistribution.underperform },
    { name: 'Average (50-70)', count: analytics.gradeDistribution.average },
    { name: 'Good (70-85)', count: analytics.gradeDistribution.good },
    { name: 'Excellent (>85)', count: analytics.gradeDistribution.excellent },
  ] : [];

  return (
    <AppLayout>
    <div className="py-8 px-4 sm:px-6 lg:px-8">
      {/* Page Title + Export */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Faculty Assessment Portal</h1>
          <p className="text-xs text-gray-400 mt-1">{userProfile?.department} Department</p>
        </div>
        <button 
          onClick={exportGrades} 
          className="flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl transition-all shadow-md shadow-indigo-500/10"
        >
          <Download size={14} /> Export Excel
        </button>
      </div>

      <main className="space-y-8">
        {/* KPI Scoreboard Row */}
        {analytics && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="glass-container rounded-xl p-5 shadow-lg border border-slate-800">
              <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold">Total Teams</p>
              <p className="text-3xl font-extrabold text-white mt-1">{analytics.totalProjects}</p>
            </div>
            <div className="glass-container rounded-xl p-5 shadow-lg border border-slate-800">
              <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold">Evaluated</p>
              <p className="text-3xl font-extrabold text-indigo-400 mt-1">{analytics.evaluatedProjectsCount}</p>
            </div>
            <div className="glass-container rounded-xl p-5 shadow-lg border border-slate-800">
              <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold">Class Avg (%)</p>
              <p className="text-3xl font-extrabold text-emerald-400 mt-1">{analytics.averageScore}%</p>
            </div>
            <div className="glass-container rounded-xl p-5 shadow-lg border border-slate-800">
              <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold">Highest Score</p>
              <p className="text-3xl font-extrabold text-white mt-1">{analytics.highestScore}%</p>
            </div>
            <div className="glass-container rounded-xl p-5 col-span-2 lg:col-span-1 shadow-lg border border-slate-800 flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold">At-Risk Teams</p>
                <p className="text-3xl font-extrabold text-red-400 mt-1">{analytics.atRiskCount}</p>
              </div>
              <AlertTriangle className={analytics.atRiskCount > 0 ? "text-red-400 animate-bounce" : "text-gray-600"} size={28} />
            </div>
          </div>
        )}

        {/* Dashboard Grid: Left: Analytics Charts / Right: At-Risk Alerts */}
        {analytics && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 glass-container rounded-2xl p-6 shadow-xl">
              <h2 className="text-lg font-bold text-white mb-4">Class Grade Performance Index</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155' }} />
                    <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-container rounded-2xl p-6 shadow-xl space-y-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <AlertTriangle className="text-yellow-500" size={20} />
                At-Risk Academic Teams
              </h2>
              <div className="space-y-3 overflow-y-auto max-h-64 pr-2">
                {analytics.atRiskTeams.length === 0 ? (
                  <p className="text-gray-500 text-xs py-4 text-center">All teams comply with structural formatting standards.</p>
                ) : (
                  analytics.atRiskTeams.map((team, idx) => (
                    <div key={idx} className="bg-red-950/20 border border-red-500/20 rounded-xl p-3 text-xs">
                      <div className="flex justify-between items-center font-bold text-red-300">
                        <span>{team.title}</span>
                        <span className="text-[10px] uppercase bg-red-500/10 px-1.5 py-0.5 rounded">{team.status}</span>
                      </div>
                      <p className="text-gray-400 mt-1 text-[11px]">Members: {team.teamMembers.join(', ')}</p>
                      <p className="text-red-400 mt-2 font-medium">⚠️ {team.reason}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Project workspace tables */}
        <div className="glass-container rounded-2xl p-6 shadow-xl">
          <h2 className="text-lg font-bold text-white mb-4">Project Submissions & Grading Status</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-300">
              <thead className="text-xs uppercase text-gray-500 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-4">Team</th>
                  <th className="py-3 px-4">Compliance status</th>
                  <th className="py-3 px-4">Milestone</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {projects.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-gray-500">No project workspaces initialized.</td>
                  </tr>
                ) : (
                  projects.map((proj, idx) => {
                    const lastSub = proj.submissions && proj.submissions.length > 0
                      ? proj.submissions[proj.submissions.length - 1]
                      : null;

                    return (
                      <tr key={idx} className="hover:bg-slate-800/20 transition-all">
                        <td className="py-4 px-4 font-medium text-white">{proj.title}</td>
                        <td className="py-4 px-4 text-xs text-gray-400">{proj.teamMembers.join(', ')}</td>
                        <td className="py-4 px-4">
                          {lastSub ? (
                            lastSub.complianceStatus === 'passed' ? (
                              <span className="text-emerald-400 text-xs font-semibold flex items-center gap-1">✓ Passed</span>
                            ) : (
                              <span className="text-red-400 text-xs font-semibold flex items-center gap-1">✗ Failed</span>
                            )
                          ) : (
                            <span className="text-gray-500 text-xs">No Uploads</span>
                          )}
                        </td>
                        <td className="py-4 px-4 capitalize text-xs">
                          {lastSub ? lastSub.stage : 'None'}
                        </td>
                        <td className="py-4 px-4">
                          <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            proj.status === 'evaluated' 
                              ? 'bg-emerald-500/10 text-emerald-400' 
                              : 'bg-yellow-500/10 text-yellow-400'
                          }`}>
                            {proj.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          {lastSub ? (
                            <button
                              onClick={() => openGradingModal(proj)}
                              className="px-3 py-1.5 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white text-xs font-bold rounded-lg border border-indigo-500/20 transition-all"
                            >
                              Evaluate
                            </button>
                          ) : (
                            <button disabled className="px-3 py-1.5 bg-gray-800 text-gray-500 text-xs rounded-lg cursor-not-allowed">
                              Evaluate
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Grading Modal */}
      {selectedProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto glass-container rounded-2xl p-6 shadow-2xl space-y-6 border border-slate-700">
            <div className="flex justify-between items-start border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">{selectedProject.title}</h3>
                <p className="text-xs text-gray-400">Team: {selectedProject.teamMembers.join(', ')}</p>
              </div>
              <button 
                onClick={() => setSelectedProject(null)} 
                className="text-gray-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>

            {/* AI Grading Assistance trigger */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Star size={16} className="text-yellow-500" />
                  AI-Assisted Assessment Engine (Llama 3.3)
                </h4>
                <p className="text-xs text-gray-400 mt-1">Extracts context from PDF reports to suggest grading scores and reasoning.</p>
              </div>

              <button
                onClick={triggerAIPreview}
                disabled={aiLoading}
                className="px-4 py-2 bg-gradient-to-r from-violet-500 to-indigo-500 hover:from-violet-600 hover:to-indigo-600 text-white text-xs font-semibold rounded-xl transition-all flex items-center gap-1.5 shadow-md shadow-violet-500/10 disabled:opacity-50"
              >
                {aiLoading ? 'Analyzing PDF...' : 'Trigger AI Review'}
              </button>
            </div>

            {/* Form */}
            <form onSubmit={submitFinalGrades} className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Form Col: Rubric inputs */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-white border-b border-slate-800/80 pb-2">Manual Grading Input (Scores / 10)</h4>
                
                {rubric && rubric.criteria.map((crit, idx) => (
                  <div key={idx} className="flex justify-between items-center gap-4 bg-slate-900/40 p-2.5 rounded-lg border border-slate-800/60">
                    <div>
                      <span className="text-xs font-semibold text-white block">{crit.name}</span>
                      <span className="text-[10px] text-gray-500">Weight: {crit.weight}%</span>
                    </div>
                    <input 
                      type="number"
                      min={0}
                      max={10}
                      required
                      value={grades[crit.name] || ''}
                      onChange={(e) => handleGradeChange(crit.name, e.target.value)}
                      className="w-16 px-2 py-1.5 rounded-lg glass-input text-sm text-center"
                    />
                  </div>
                ))}
              </div>

              {/* Right Form Col: AI Suggested feedback / Preview info */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-white border-b border-slate-800/80 pb-2">AI-Assisted Suggestions</h4>
                
                {!aiPreview ? (
                  <div className="h-48 border border-dashed border-slate-800 rounded-xl flex items-center justify-center text-xs text-gray-500 text-center px-4">
                    {aiLoading ? 'Executing RAG analysis & Groq LLM assessment...' : 'Click "Trigger AI Review" to load automated suggestions.'}
                  </div>
                ) : (
                  <div className="space-y-4 bg-indigo-950/15 border border-indigo-500/10 rounded-xl p-4 max-h-[300px] overflow-y-auto">
                    <div>
                      <p className="text-xs font-semibold text-indigo-300">Suggested Scores Breakdown</p>
                      <div className="space-y-1.5 mt-2">
                        {Object.entries(aiPreview.scores).map(([crit, detail], sIdx) => (
                          <div key={sIdx} className="text-xs bg-slate-900/60 p-2 rounded border border-slate-800/60">
                            <div className="flex justify-between font-bold text-gray-300">
                              <span>{crit}</span>
                              <span className="text-indigo-300">{detail.score}/10</span>
                            </div>
                            <p className="text-gray-400 text-[10px] mt-0.5">{detail.reasoning}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-indigo-300">AI Feedback Recommendation</p>
                      <p className="text-xs text-gray-300 mt-1 italic">"{aiPreview.overallFeedback}"</p>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Examiner Grading Remarks</label>
                  <textarea 
                    rows={3}
                    required
                    className="w-full px-4 py-3 rounded-xl glass-input text-sm"
                    placeholder="Enter final comments and observations..."
                    value={overallFeedback}
                    onChange={(e) => setOverallFeedback(e.target.value)}
                  />
                </div>
              </div>

              <div className="md:col-span-2 border-t border-slate-800 pt-4 flex justify-between items-center">
                {gradingSuccess && (
                  <span className="text-xs font-semibold text-emerald-400">✓ {gradingSuccess}</span>
                )}
                <div className="flex gap-3 ml-auto">
                  <button 
                    type="button"
                    onClick={() => setSelectedProject(null)}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl transition-all"
                  >
                    Finalize Assessment & Generate Viva
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </AppLayout>
  );
};

export default FacultyDashboard;
