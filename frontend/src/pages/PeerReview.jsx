import React, { useState, useEffect } from 'react';
import axios from 'axios';
import AppLayout from '../components/AppLayout';
import { BookOpen, Star, MessageSquare, CheckCircle, ChevronDown, ChevronUp } from 'lucide-react';

const StarRating = ({ value, onChange, disabled }) => (
  <div className="flex gap-1">
    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
      <button
        key={n}
        type="button"
        disabled={disabled}
        onClick={() => onChange && onChange(n)}
        className={`w-7 h-7 rounded-lg text-xs font-bold border transition-all ${
          n <= value
            ? 'bg-indigo-500 text-white border-indigo-400'
            : 'bg-slate-800 text-gray-500 border-slate-700 hover:border-indigo-400 hover:text-indigo-400'
        } ${disabled ? 'cursor-default' : 'cursor-pointer'}`}
      >
        {n}
      </button>
    ))}
  </div>
);

const PeerReview = () => {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [myProjectId, setMyProjectId] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [reviews, setReviews] = useState({}); // projectId -> [reviews]
  const [submittedTo, setSubmittedTo] = useState(new Set());

  // Form state per project (keyed by projectId)
  const [formState, setFormState] = useState({});

  const fetchData = async () => {
    try {
      const myProj = await axios.get('/api/projects');
      const my = myProj.data.data?.[0];
      if (my) setMyProjectId(my.projectId);

      const res = await axios.get('/api/peer-review/projects');
      setProjects(res.data.data || []);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const loadReviews = async (projectId) => {
    if (reviews[projectId]) return;
    try {
      const res = await axios.get(`/api/peer-review/received/${projectId}`);
      setReviews(prev => ({ ...prev, [projectId]: res.data.data || [] }));
    } catch (err) { console.error(err); }
  };

  const toggleExpand = (projectId) => {
    if (expanded === projectId) {
      setExpanded(null);
    } else {
      setExpanded(projectId);
      loadReviews(projectId);
    }
  };

  const handleFormChange = (projectId, field, value) => {
    setFormState(prev => ({
      ...prev,
      [projectId]: { ...prev[projectId], [field]: value }
    }));
  };

  const handleSubmitReview = async (e, projectId) => {
    e.preventDefault();
    const { score, comments } = formState[projectId] || {};
    if (!score || !comments?.trim()) {
      alert('Please provide a score and comments.');
      return;
    }

    try {
      await axios.post('/api/peer-review', {
        toProjectId: projectId,
        score: Number(score),
        comments,
      });
      setSubmittedTo(prev => new Set([...prev, projectId]));
      loadReviews(projectId);
    } catch (err) {
      alert(err.response?.data?.error || 'Submission failed.');
    }
  };

  const avgRating = (projectReviews) => {
    if (!projectReviews?.length) return null;
    const avg = projectReviews.reduce((s, r) => s + r.score, 0) / projectReviews.length;
    return avg.toFixed(1);
  };

  if (loading) return (
    <AppLayout>
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-indigo-500" />
      </div>
    </AppLayout>
  );

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <BookOpen className="text-indigo-400" size={26} /> Peer Review Workspace
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Anonymously review other teams' projects and receive structured feedback.
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div className="glass-container rounded-xl p-4 border border-slate-800">
            <p className="text-xs text-gray-500 font-medium">Total Projects</p>
            <p className="text-3xl font-extrabold text-white mt-1">{projects.length}</p>
          </div>
          <div className="glass-container rounded-xl p-4 border border-slate-800">
            <p className="text-xs text-gray-500 font-medium">Reviews Given</p>
            <p className="text-3xl font-extrabold text-indigo-400 mt-1">{submittedTo.size}</p>
          </div>
          <div className="glass-container rounded-xl p-4 border border-slate-800 col-span-2 sm:col-span-1">
            <p className="text-xs text-gray-500 font-medium">Your Reviews Received</p>
            <p className="text-3xl font-extrabold text-emerald-400 mt-1">
              {myProjectId ? (reviews[myProjectId]?.length || '—') : '—'}
            </p>
          </div>
        </div>

        {/* Project List */}
        <div className="space-y-4">
          {projects.length === 0 && (
            <div className="glass-container rounded-2xl p-8 text-center text-gray-500">
              No other projects in the department to review yet.
            </div>
          )}

          {projects.map(proj => {
            const isOwn = proj.projectId === myProjectId;
            const isExpanded = expanded === proj.projectId;
            const hasSubmitted = submittedTo.has(proj.projectId);
            const projReviews = reviews[proj.projectId];
            const rating = avgRating(projReviews);
            const form = formState[proj.projectId] || {};

            return (
              <div key={proj.projectId} className="glass-container rounded-2xl border border-slate-800 overflow-hidden">
                {/* Project Header Row */}
                <button
                  onClick={() => toggleExpand(proj.projectId)}
                  className="w-full flex items-center justify-between p-5 text-left hover:bg-white/3 transition-all"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-white">{proj.title}</h3>
                      {isOwn && (
                        <span className="text-[10px] px-2 py-0.5 bg-violet-500/10 text-violet-400 border border-violet-500/20 rounded-full font-semibold">
                          Your Project
                        </span>
                      )}
                      {rating && (
                        <span className="text-[10px] px-2 py-0.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-full font-semibold">
                          ⭐ {rating}/10
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 mt-1 truncate">{proj.description}</p>
                    <div className="flex gap-3 mt-2 text-[10px] text-gray-500">
                      <span>👥 {proj.teamSize} member{proj.teamSize !== 1 ? 's' : ''}</span>
                      <span>📄 Latest: {proj.latestStage}</span>
                    </div>
                  </div>
                  <div className="flex-shrink-0 ml-4 text-gray-500">
                    {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </div>
                </button>

                {/* Expanded Review Panel */}
                {isExpanded && (
                  <div className="border-t border-slate-800 p-5 space-y-6">
                    {/* Review form (not for own project) */}
                    {!isOwn && (
                      hasSubmitted ? (
                        <div className="flex items-center gap-2 text-emerald-400 text-sm font-semibold p-3 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
                          <CheckCircle size={16} /> Review submitted! Thank you for your feedback.
                        </div>
                      ) : (
                        <form onSubmit={(e) => handleSubmitReview(e, proj.projectId)} className="space-y-4">
                          <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                            <Star size={13} className="text-yellow-400" /> Submit Peer Review
                          </h4>
                          <div>
                            <label className="text-xs text-gray-500 mb-2 block">Score (1-10)</label>
                            <StarRating
                              value={form.score || 0}
                              onChange={val => handleFormChange(proj.projectId, 'score', val)}
                            />
                          </div>
                          <div>
                            <label className="text-xs text-gray-500 mb-2 block">Constructive Comments</label>
                            <textarea
                              required
                              rows={3}
                              value={form.comments || ''}
                              onChange={e => handleFormChange(proj.projectId, 'comments', e.target.value)}
                              placeholder="What did you like? What could be improved? Be specific and constructive."
                              className="w-full px-4 py-3 rounded-xl glass-input text-sm resize-none"
                            />
                          </div>
                          <button
                            type="submit"
                            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl transition-all"
                          >
                            Submit Anonymous Review
                          </button>
                        </form>
                      )
                    )}

                    {/* Received reviews section (visible to all, useful for own project) */}
                    <div>
                      <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5 mb-3">
                        <MessageSquare size={13} className="text-indigo-400" /> Community Feedback ({projReviews?.length || 0})
                      </h4>
                      {!projReviews ? (
                        <p className="text-xs text-gray-500">Loading feedback...</p>
                      ) : projReviews.length === 0 ? (
                        <p className="text-xs text-gray-500">No reviews yet. Be the first to review!</p>
                      ) : (
                        <div className="space-y-3">
                          {projReviews.map((rev, idx) => (
                            <div key={idx} className="glass-card rounded-xl p-4 border border-slate-800 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] text-gray-500">Anonymous Peer</span>
                                <span className="text-xs font-bold text-indigo-400">{rev.score}/10</span>
                              </div>
                              <p className="text-xs text-gray-300 leading-relaxed">"{rev.comments}"</p>
                              <p className="text-[10px] text-gray-600">{new Date(rev.createdAt).toLocaleString()}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
};

export default PeerReview;
