import React, { useState, useEffect } from 'react';
import axios from 'axios';
import AppLayout from '../components/AppLayout';
import { 
  Settings, Plus, Trash2, Save, CheckCircle, AlertTriangle, Sparkles, Upload 
} from 'lucide-react';

const RubricConfig = () => {
  const [rubric, setRubric] = useState(null);
  const [title, setTitle] = useState('');
  const [criteria, setCriteria] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');

  // AI Ingestor File State
  const [fileToUpload, setFileToUpload] = useState(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [uploading, setUploading] = useState(false);

  const fetchRubric = async () => {
    try {
      const res = await axios.get('/api/rubrics');
      if (res.data.data) {
        setRubric(res.data.data);
        setTitle(res.data.data.title);
        setCriteria(res.data.data.criteria);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRubric();
  }, []);

  const handleAddCriterion = () => {
    setCriteria([
      ...criteria,
      { name: 'New Criterion', weight: 10, description: '' }
    ]);
  };

  const handleRemoveCriterion = (idx) => {
    const updated = criteria.filter((_, i) => i !== idx);
    setCriteria(updated);
  };

  const handleCriterionChange = (idx, field, val) => {
    const updated = [...criteria];
    if (field === 'weight') {
      updated[idx][field] = Number(val) || 0;
    } else {
      updated[idx][field] = val;
    }
    setCriteria(updated);
  };

  // Calculate sum of weights
  const totalWeight = criteria.reduce((sum, item) => sum + (item.weight || 0), 0);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaveSuccess('');
    setSaveError('');

    if (totalWeight !== 100) {
      setSaveError(`Weights must sum to exactly 100%. Current sum: ${totalWeight}%`);
      return;
    }

    try {
      await axios.post('/api/rubrics', {
        title,
        criteria
      });
      setSaveSuccess("Rubric saved and activated successfully!");
      fetchRubric();
    } catch (err) {
      console.error(err);
      setSaveError(err.response?.data?.error || "Failed to configure rubric.");
    }
  };

  // PDF Ingestor File Handler
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFileToUpload(file);
      setSelectedFileName(file.name);
      setSaveSuccess('');
      setSaveError('');
    }
  };

  // Trigger Llama 3.3 AI PDF Extraction
  const triggerAiIngest = async () => {
    if (!fileToUpload) return;
    setUploading(true);
    setSaveError('');
    setSaveSuccess('');

    const formData = new FormData();
    formData.append('file', fileToUpload);

    try {
      const res = await axios.post('/api/rubrics/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data.success && res.data.data) {
        const { title: extractedTitle, criteria: extractedCriteria } = res.data.data;
        setTitle(extractedTitle || '');
        setCriteria(extractedCriteria || []);
        setSaveSuccess('✨ AI has successfully analyzed your syllabus guidelines and populated the rubric editor! Please review, adjust weights if needed, and click "Save & Activate".');
        setFileToUpload(null);
        setSelectedFileName('');
      }
    } catch (err) {
      console.error(err);
      setSaveError(err.response?.data?.error || 'Failed to extract rubric schema from PDF. Make sure it contains clear, readable text guidelines.');
    } finally {
      setUploading(false);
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
      <div className="p-6 lg:p-8 max-w-4xl mx-auto space-y-6">

        {/* Card */}
        <div className="glass-container rounded-2xl p-6 sm:p-8 shadow-xl">
          <div className="flex justify-between items-start border-b border-slate-800 pb-4 mb-6">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-indigo-500/10 rounded-xl text-indigo-400">
                <Settings size={20} />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">Rubric Configuration</h2>
                <p className="text-xs text-gray-400">Customize criteria and weight distribution or use AI to ingest them from documents.</p>
              </div>
            </div>
          </div>

          {saveError && (
            <div className="mb-6 p-4 bg-red-950/40 border border-red-500/30 rounded-xl flex items-center gap-3 text-red-300 text-xs">
              <AlertTriangle className="flex-shrink-0" size={16} />
              <span>{saveError}</span>
            </div>
          )}

          {saveSuccess && (
            <div className="mb-6 p-4 bg-emerald-950/40 border border-emerald-500/30 rounded-xl flex items-center gap-3 text-emerald-300 text-xs">
              <CheckCircle className="flex-shrink-0" size={16} />
              <span>{saveSuccess}</span>
            </div>
          )}

          {/* AI Syllabus / Rubric Ingestor Card */}
          <div className="mb-8 p-5 bg-indigo-950/10 border border-indigo-500/10 rounded-2xl space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-indigo-500/10 rounded-xl text-indigo-400">
                <Sparkles size={16} className="text-yellow-400" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">AI Syllabus & Evaluation Ingestor</h3>
                <p className="text-[11px] text-gray-400">Upload an official syllabus or guidelines PDF. Llama 3.3 will extract and automatically map the criteria scheme.</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
              <input 
                type="file" 
                accept=".pdf"
                id="rubric-pdf-upload"
                className="hidden" 
                onChange={handleFileChange}
              />
              <label 
                htmlFor="rubric-pdf-upload"
                className="w-full sm:w-auto text-center px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl border border-slate-700/60 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Upload size={14} />
                {selectedFileName ? 'Change PDF' : 'Select Guidelines PDF'}
              </label>
              
              {selectedFileName && (
                <span className="text-xs text-indigo-300 font-semibold truncate max-w-[200px] flex-1 text-center sm:text-left">
                  📁 {selectedFileName}
                </span>
              )}

              <button
                type="button"
                onClick={triggerAiIngest}
                disabled={!fileToUpload || uploading}
                className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-violet-500/15"
              >
                {uploading ? 'Analyzing Structure...' : '✨ Populate Rubric Editor'}
              </button>
            </div>
          </div>

          <div className="border-t border-slate-800/80 pt-6 mb-6">
            <span className="text-[10px] uppercase font-bold text-gray-500 tracking-widest block mb-4">Rubric Details & Criteria Editor</span>
          </div>

          <form onSubmit={handleSave} className="space-y-6">
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Rubric Scheme Name</label>
              <input 
                type="text" 
                required 
                className="w-full px-4 py-3 rounded-xl glass-input text-sm"
                placeholder="e.g. Capstone Evaluation Rubric"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            {/* Criteria Editor Table */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-bold text-white">Evaluation Criteria & Weights</h3>
                <button
                  type="button"
                  onClick={handleAddCriterion}
                  className="flex items-center gap-1 px-3 py-1.5 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white text-xs font-bold rounded-lg border border-indigo-500/20 transition-all"
                >
                  <Plus size={14} /> Add Criterion
                </button>
              </div>

              <div className="space-y-3">
                {criteria.map((crit, idx) => (
                  <div key={idx} className="glass-card rounded-xl p-4 border border-slate-800/80 flex flex-col sm:flex-row gap-4 items-center">
                    <div className="w-full sm:flex-1">
                      <input 
                        type="text" 
                        required
                        className="w-full px-3 py-2 rounded-lg glass-input text-xs font-semibold"
                        placeholder="Criterion Name"
                        value={crit.name}
                        onChange={(e) => handleCriterionChange(idx, 'name', e.target.value)}
                      />
                    </div>

                    <div className="w-full sm:w-28 flex items-center gap-2">
                      <input 
                        type="number" 
                        required
                        min={0}
                        max={100}
                        className="w-full px-3 py-2 rounded-lg glass-input text-xs text-center"
                        placeholder="%"
                        value={crit.weight}
                        onChange={(e) => handleCriterionChange(idx, 'weight', e.target.value)}
                      />
                      <span className="text-xs text-gray-500">%</span>
                    </div>

                    <div className="w-full sm:flex-1">
                      <input 
                        type="text" 
                        className="w-full px-3 py-2 rounded-lg glass-input text-xs"
                        placeholder="Short description..."
                        value={crit.description || ''}
                        onChange={(e) => handleCriterionChange(idx, 'description', e.target.value)}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveCriterion(idx)}
                      className="p-2 bg-slate-800/80 hover:bg-red-950/40 text-gray-500 hover:text-red-400 rounded-lg transition-all"
                      title="Remove"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Total Indicator footer */}
            <div className="flex justify-between items-center border-t border-slate-800 pt-6">
              <div className="text-xs">
                <span className="text-gray-500">Weight Balance Indicator: </span>
                <span className={`font-bold ${totalWeight === 100 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {totalWeight}% / 100%
                </span>
              </div>

              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl transition-all shadow-md shadow-indigo-500/10"
              >
                <Save size={14} /> Save & Activate Rubric
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppLayout>
  );
};

export default RubricConfig;
