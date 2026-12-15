import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import AppLayout from '../components/AppLayout';
import { 
  FileText, Plus, CheckCircle, XCircle, AlertTriangle, 
  UploadCloud, Users, Award, Terminal
} from 'lucide-react';

const StudentDashboard = () => {
  const { userProfile, logout } = useAuth();
  const [project, setProject] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [loading, setLoading] = useState(true);

  // New project creation state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [memberInput, setMemberInput] = useState('');

  // Upload states
  const [uploadStage, setUploadStage] = useState('abstract');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState('');

  const fetchProjectData = async () => {
    try {
      const res = await axios.get('/api/projects');
      if (res.data.data && res.data.data.length > 0) {
        const proj = res.data.data[0];
        setProject(proj);
        
        // If project is evaluated, get grading scores
        if (proj.status === 'evaluated') {
          const evalRes = await axios.get(`/api/evaluations/project/${proj.projectId}`);
          setEvaluation(evalRes.data.data);
        }
      }
    } catch (err) {
      console.error("Failed to load project:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjectData();
  }, []);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const teamMembers = memberInput.split(',').map(m => m.trim()).filter(Boolean);
      teamMembers.unshift(userProfile.name || userProfile.email); // Add owner

      const res = await axios.post('/api/projects', {
        title,
        description,
        teamMembers
      });
      setProject(res.data.data);
    } catch (err) {
      console.error(err);
      alert("Failed to initialize workspace.");
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;

    setUploading(true);
    setUploadMessage('');

    const formData = new FormData();
    formData.append('projectId', project.projectId);
    formData.append('stage', uploadStage);
    formData.append('document', selectedFile);

    try {
      const res = await axios.post('/api/projects/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setUploadMessage(`Successfully evaluated ${uploadStage}!`);
      fetchProjectData(); // Refresh project data
    } catch (err) {
      console.error(err);
      setUploadMessage(err.response?.data?.error || "Upload failed. Verify PDF structure.");
    } finally {
      setUploading(false);
      setSelectedFile(null);
    }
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

  return (
    <AppLayout>
    <div className="py-8 px-4 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Cloud Submission Workspace</h1>
        <p className="text-sm text-gray-400 mt-1">{userProfile?.department} Department</p>
      </div>
      <main className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {!project ? (
          /* NO PROJECT INITIALIZED YET - CREATION VIEW */
          <div className="lg:col-span-3 glass-container rounded-2xl p-8 max-w-2xl mx-auto w-full shadow-2xl">
            <div className="text-center mb-8">
              <div className="inline-flex p-3 bg-indigo-500/10 rounded-xl text-indigo-400 mb-3">
                <Plus size={28} />
              </div>
              <h2 className="text-2xl font-bold text-white">Initialize Project Workspace</h2>
              <p className="text-gray-400 mt-1 text-sm">Set up your team and submit milestone documents for AI assessment.</p>
            </div>

            <form onSubmit={handleCreateProject} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Project Title</label>
                <input 
                  type="text" 
                  required 
                  className="w-full px-4 py-3 rounded-xl glass-input text-sm"
                  placeholder="e.g. Cloud-Enabled Academic Project Assessment System"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Description / Abstract Summary</label>
                <textarea 
                  rows={3}
                  className="w-full px-4 py-3 rounded-xl glass-input text-sm"
                  placeholder="Brief summary of the goals and outcomes..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Team Members (comma-separated names)</label>
                <div className="relative">
                  <Users className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                  <input 
                    type="text" 
                    className="w-full pl-11 pr-4 py-3 rounded-xl glass-input text-sm"
                    placeholder="Alice Cooper, Bob Marley"
                    value={memberInput}
                    onChange={(e) => setMemberInput(e.target.value)}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-600 hover:to-violet-600 text-white font-semibold rounded-xl text-sm transition-all"
              >
                Create Team Workspace
              </button>
            </form>
          </div>
        ) : (
          /* PROJECT WORKSPACE ACTIVE */
          <>
            {/* Left 2 Cols: Submission Vault and RAG Compliance Logs */}
            <div className="lg:col-span-2 space-y-8">
              {/* Submission Form */}
              <div className="glass-container rounded-2xl p-6 shadow-xl">
                <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-4">
                  <UploadCloud size={20} className="text-indigo-400" />
                  Cloud Object Document Vault
                </h2>

                <form onSubmit={handleFileUpload} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">Milestone Stage</label>
                      <select 
                        className="w-full px-3 py-2.5 rounded-xl glass-input text-sm appearance-none bg-slate-900 cursor-pointer"
                        value={uploadStage}
                        onChange={(e) => setUploadStage(e.target.value)}
                      >
                        <option value="abstract">Project Abstract</option>
                        <option value="milestone1">Milestone 1 Report</option>
                        <option value="final">Final Dissertation PDF</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">Select PDF Document</label>
                      <input 
                        type="file" 
                        required
                        accept=".pdf"
                        onChange={(e) => setSelectedFile(e.target.files[0])}
                        className="w-full text-xs text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-600/10 file:text-indigo-400 hover:file:bg-indigo-600/20 cursor-pointer"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={uploading}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-sm transition-all flex items-center justify-center gap-2"
                  >
                    {uploading ? 'Processing & OCR compliance check...' : 'Upload & Analyze Document'}
                  </button>
                </form>

                {uploadMessage && (
                  <p className="mt-3 text-sm text-center font-medium text-indigo-300">{uploadMessage}</p>
                )}
              </div>

              {/* Ingested Submissions Logs */}
              <div className="glass-container rounded-2xl p-6 shadow-xl">
                <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-4">
                  <FileText size={20} className="text-indigo-400" />
                  Submission History & RAG Compliance Logs
                </h2>

                {project.submissions.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    No documents uploaded. Please upload a milestone PDF.
                  </div>
                ) : (
                  <div className="space-y-6">
                    {project.submissions.map((sub, idx) => (
                      <div key={idx} className="glass-card rounded-xl p-5 border border-slate-800">
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <span className="px-3 py-1 bg-indigo-500/10 text-indigo-400 text-xs font-semibold rounded-full capitalize">
                              {sub.stage} Report
                            </span>
                            <h3 className="text-sm font-semibold text-white mt-1.5">{sub.fileName}</h3>
                            <p className="text-xs text-gray-500">Uploaded on {new Date(sub.uploadedAt).toLocaleString()}</p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {sub.complianceStatus === 'passed' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-500/10 text-emerald-400 text-xs font-semibold rounded-full border border-emerald-500/20">
                                <CheckCircle size={14} /> Passed Compliance
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-500/10 text-red-400 text-xs font-semibold rounded-full border border-red-500/20">
                                <XCircle size={14} /> Refactor Required
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Compliance Report Details */}
                        {sub.complianceReport && (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-800/80">
                            <div>
                              <p className="text-xs text-gray-500">Readability Score</p>
                              <p className="text-lg font-bold text-white">{sub.complianceReport.readabilityScore || 0}%</p>
                            </div>
                            <div>
                              <p className="text-xs text-gray-500">Technical Score</p>
                              <p className="text-lg font-bold text-white">{sub.complianceReport.technicalRelevance || 0}%</p>
                            </div>
                            <div className="md:col-span-3">
                              <p className="text-xs text-gray-500 mb-1">Layout Section Checklists</p>
                              <div className="flex flex-wrap gap-2.5">
                                {sub.complianceReport.structureCheck && Object.entries(sub.complianceReport.structureCheck).map(([sec, checked], sIdx) => (
                                  <span 
                                    key={sIdx} 
                                    className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded ${
                                      checked 
                                        ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/10' 
                                        : 'bg-red-500/10 text-red-300 border border-red-500/10'
                                    }`}
                                  >
                                    {checked ? '✓' : '✗'} {sec}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <div className="md:col-span-3">
                              <p className="text-xs text-gray-500">AI Layout Feedback Suggestion</p>
                              <p className="text-xs text-gray-300 mt-1 italic">"{sub.complianceReport.feedback}"</p>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right 1 Col: Project Metadata, Grading Card, Viva Question Cards */}
            <div className="space-y-8">
              {/* Workspace details */}
              <div className="glass-container rounded-2xl p-6 shadow-xl">
                <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                  <Users className="text-indigo-400" size={20} />
                  Workspace Details
                </h2>
                <div className="space-y-3">
                  <div>
                    <p className="text-xs text-gray-500">Project Title</p>
                    <p className="text-sm font-semibold text-white">{project.title}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Description</p>
                    <p className="text-xs text-gray-300">{project.description || 'No description provided.'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Team Members</p>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {project.teamMembers.map((mem, idx) => (
                        <span key={idx} className="text-xs bg-slate-800 px-2.5 py-1 rounded-md text-gray-300">
                          {mem}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Grading card (displays score if evaluated) */}
              <div className="glass-container rounded-2xl p-6 shadow-xl">
                <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                  <Award className="text-indigo-400" size={20} />
                  Academic Grading
                </h2>

                {project.status !== 'evaluated' || !evaluation ? (
                  <div className="text-center py-6 text-gray-400 flex flex-col items-center justify-center gap-2 text-xs">
                    <AlertTriangle size={24} className="text-yellow-500" />
                    <span>Project grading is pending final faculty evaluation.</span>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="text-center py-4 bg-indigo-500/10 border border-indigo-500/20 rounded-xl">
                      <p className="text-xs text-indigo-300 font-medium">Weighted Total Score</p>
                      <p className="text-4xl font-extrabold text-white mt-1">{evaluation.totalScore}%</p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500 mb-1.5">Rubric Grades Breakdowns</p>
                      <div className="space-y-2">
                        {evaluation.scores && Object.entries(evaluation.scores).map(([crit, val], cIdx) => (
                          <div key={cIdx} className="flex justify-between items-center text-xs">
                            <span className="text-gray-400">{crit}</span>
                            <span className="font-semibold text-white">{val} / 10</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-800">
                      <p className="text-xs text-gray-500">Examiner Feedback</p>
                      <p className="text-xs text-gray-300 mt-1 italic">"{evaluation.overallFeedback || 'No feedback left.'}"</p>
                    </div>

                    {/* AI Generated Viva Card */}
                    {evaluation.aiVivaQuestions && evaluation.aiVivaQuestions.length > 0 && (
                      <div className="pt-4 border-t border-slate-800">
                        <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                          <Terminal size={14} /> Assigned Viva Question Bank
                        </h3>
                        <div className="space-y-2">
                          {evaluation.aiVivaQuestions.map((q, idx) => (
                            <div key={idx} className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800 text-xs">
                              <p className="text-gray-300 font-medium">Q{idx+1}: {q.question}</p>
                              <div className="flex items-center gap-1.5 mt-1.5 text-[10px]">
                                <span className="text-slate-500">Expected:</span>
                                <span className="text-slate-400">{q.expectedKeywords.join(', ')}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
    </AppLayout>
  );
};

export default StudentDashboard;
