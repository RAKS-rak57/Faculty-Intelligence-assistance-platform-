import React, { useState, useEffect } from 'react';
import axios from 'axios';
import AppLayout from '../components/AppLayout';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';
import { GitMerge, Save, CheckCircle, AlertCircle, RefreshCw, Sparkles } from 'lucide-react';

const PO_LIST = ['PO1','PO2','PO3','PO4','PO5','PO6','PO7','PO8','PO9','PO10','PO11','PO12'];
const CO_LIST = ['CO1','CO2','CO3','CO4','CO5'];

const PO_DETAILS = {
  PO1: { name: 'Engineering Knowledge', desc: 'Apply mathematical, scientific, and fundamentals to solve complex problems.' },
  PO2: { name: 'Problem Analysis', desc: 'Identify, formulate, and analyze complex engineering problems.' },
  PO3: { name: 'Design & Development', desc: 'Design solutions for complex problems and system components.' },
  PO4: { name: 'Investigations', desc: 'Conduct investigations of complex problems using research-based methods.' },
  PO5: { name: 'Modern Tool Usage', desc: 'Create, select, and apply appropriate techniques, resources, and modern IT tools.' },
  PO6: { name: 'Engineer & Society', desc: 'Apply reasoning to assess societal, health, safety, legal, and cultural issues.' },
  PO7: { name: 'Environment & Sustainability', desc: 'Understand the impact of professional solutions in societal and environmental contexts.' },
  PO8: { name: 'Ethics', desc: 'Apply ethical principles and commit to professional ethics and responsibilities.' },
  PO9: { name: 'Individual & Team Work', desc: 'Function effectively as an individual, and as a member or leader in diverse teams.' },
  PO10: { name: 'Communication', desc: 'Communicate effectively on complex engineering activities.' },
  PO11: { name: 'Project Management', desc: 'Demonstrate knowledge and understanding of engineering and management principles.' },
  PO12: { name: 'Life-long Learning', desc: 'Recognize the need for, and have the preparation and ability to engage in independent learning.' }
};

const CO_DETAILS = {
  CO1: { name: 'Analyze & Formulate', desc: 'Analyze complex domain problems and formulate requirements.' },
  CO2: { name: 'Design Solutions', desc: 'Design and implement computing systems meeting specific needs.' },
  CO3: { name: 'Tool Integration', desc: 'Select and integrate modern software tools, platforms, and frameworks.' },
  CO4: { name: 'Technical Reporting', desc: 'Document project phases and present findings with professional standards.' },
  CO5: { name: 'Collaborative Execution', desc: 'Collaborate in multi-disciplinary teams to execute project tasks.' }
};

const DEFAULT_CRITERIA = [
  'Problem Definition','Literature Review','Methodology',
  'Innovation','Implementation','Presentation','Documentation'
];

const Accreditation = () => {
  const [criteria, setCriteria] = useState(DEFAULT_CRITERIA);
  const [mapping, setMapping] = useState(null);
  const [attainment, setAttainment] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [attainMsg, setAttainMsg] = useState('');

  // AI Suggestion State
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState('');

  // Local editable state for PO & CO mappings
  const [poMappings, setPoMappings] = useState({});
  const [coMappings, setCoMappings] = useState({});
  const [activeTab, setActiveTab] = useState('mapping'); // 'mapping' | 'attainment'

  const fetchData = async () => {
    setLoading(true);
    try {
      const [mapRes, attainRes, rubricRes] = await Promise.all([
        axios.get('/api/accreditation/mapping'),
        axios.get('/api/accreditation/attainment'),
        axios.get('/api/rubrics').catch(() => ({ data: { data: null } })) // catch if not configured yet
      ]);

      const mapData = mapRes.data.data;
      setMapping(mapData);
      setPoMappings(mapData.poMappings || {});
      setCoMappings(mapData.coMappings || {});

      const rubricData = rubricRes.data.data;
      if (rubricData && rubricData.criteria && rubricData.criteria.length > 0) {
        setCriteria(rubricData.criteria.map(c => c.name));
      } else if (mapData.poMappings && Object.keys(mapData.poMappings).length > 0) {
        setCriteria(Object.keys(mapData.poMappings));
      }

      const attainData = attainRes.data.data;
      if (attainData.attainment) {
        setAttainment(attainData.attainment);
      }
      if (attainData.message) {
        setAttainMsg(attainData.message);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const togglePO = (criterion, po) => {
    setPoMappings(prev => {
      const current = prev[criterion] || [];
      const updated = current.includes(po)
        ? current.filter(p => p !== po)
        : [...current, po];
      return { ...prev, [criterion]: updated };
    });
    setSaved(false);
    setAiNotice('');
  };

  const toggleCO = (criterion, co) => {
    setCoMappings(prev => {
      const current = prev[criterion] || [];
      const updated = current.includes(co)
        ? current.filter(c => c !== co)
        : [...current, co];
      return { ...prev, [criterion]: updated };
    });
    setSaved(false);
    setAiNotice('');
  };

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      await axios.post('/api/accreditation/mapping', {
        poMappings,
        coMappings,
      });
      setSaved(true);
      setAiNotice('');
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error(err);
      alert('Failed to save mapping.');
    } finally {
      setSaving(false);
    }
  };

  const handleAiSuggest = async () => {
    setAiLoading(true);
    setAiNotice('');
    try {
      const res = await axios.post('/api/accreditation/suggest');
      if (res.data.success && res.data.data) {
        const { poMappings: suggestedPOs, coMappings: suggestedCOs } = res.data.data;
        setPoMappings(suggestedPOs || {});
        setCoMappings(suggestedCOs || {});
        setAiNotice('✨ Llama 3 has analyzed your rubric criteria and suggested optimal mappings! Review below and click "Save Mapping" to activate.');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to generate AI mapping suggestions.');
    } finally {
      setAiLoading(false);
    }
  };

  const refreshAttainment = async () => {
    setRefreshing(true);
    try {
      const res = await axios.get('/api/accreditation/attainment');
      if (res.data.data.attainment) setAttainment(res.data.data.attainment);
      if (res.data.data.message) setAttainMsg(res.data.data.message);
    } catch (err) {
      console.error(err);
    } finally {
      setRefreshing(false);
    }
  };

  // Radar chart data (normalized 0-3 for OBE)
  const radarData = PO_LIST.map(po => {
    const found = attainment.find(a => a.po === po);
    return {
      po,
      attainLevel: found?.attainLevel || 0,
      fullName: PO_DETAILS[po]?.name || ''
    };
  });

  if (loading) return (
    <AppLayout>
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-indigo-500" />
      </div>
    </AppLayout>
  );

  return (
    <AppLayout>
      <div className="p-6 lg:p-8 max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
              <GitMerge className="text-indigo-400" size={26} /> OBE Accreditation Hub
            </h1>
            <p className="text-sm text-gray-400 mt-1">
              Map rubric criteria to Program Outcomes (PO) and Course Outcomes (CO), then visualize department-wide attainment.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 flex-shrink-0">
            <button
              onClick={handleAiSuggest}
              disabled={aiLoading || saving}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl transition-all disabled:opacity-50 shadow-lg shadow-indigo-500/15 border border-indigo-400/20"
            >
              <Sparkles size={14} className={aiLoading ? 'animate-spin text-yellow-300' : 'text-yellow-300'} />
              {aiLoading ? 'AI Mapping...' : 'AI Suggest Mapping'}
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl transition-all disabled:opacity-50 shadow-md shadow-indigo-500/10"
            >
              {saved ? <CheckCircle size={15} /> : <Save size={15} />}
              {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Mapping'}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-800 pb-4">
          {[
            { id: 'mapping',    label: '🗺️ PO/CO Mapping & AI Configurator' },
            { id: 'attainment', label: '📊 PO Attainment' },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeTab === t.id
                  ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                  : 'text-gray-500 hover:text-gray-300 bg-white/3'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* MAPPING TAB */}
        {activeTab === 'mapping' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-400">
              <p>Click on PO/CO codes to toggle the mapping. Hover over any bubble to view its full academic definition.</p>
              <div className="flex items-center gap-1.5 text-[10px] text-gray-500">
                <span className="w-2 h-2 rounded bg-indigo-500" /> Active PO
                <span className="w-2 h-2 rounded bg-violet-500 ml-2" /> Active CO
              </div>
            </div>

            {aiNotice && (
              <div className="p-4 bg-indigo-950/40 border border-indigo-500/30 rounded-xl text-xs text-indigo-200 flex items-start gap-2.5 animate-pulse">
                <Sparkles className="text-yellow-400 flex-shrink-0 mt-0.5" size={16} />
                <span>{aiNotice}</span>
              </div>
            )}

            <div className="overflow-x-auto glass-container rounded-2xl border border-slate-800/80 shadow-xl">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/40">
                    <th className="py-3 px-4 text-gray-500 font-semibold uppercase tracking-wider w-44">Criterion</th>
                    <th className="py-3 px-4 text-indigo-400 font-semibold uppercase tracking-wider">Program Outcomes (PO) - Hover to View Name</th>
                    <th className="py-3 px-4 text-violet-400 font-semibold uppercase tracking-wider">Course Outcomes (CO) - Hover to View Name</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {criteria.map(criterion => (
                    <tr key={criterion} className="hover:bg-white/2 transition-all">
                      <td className="py-4 px-4 font-bold text-white text-xs">{criterion}</td>

                      {/* PO Toggle Buttons */}
                      <td className="py-4 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {PO_LIST.map(po => {
                            const active = (poMappings[criterion] || []).includes(po);
                            const details = PO_DETAILS[po] || { name: '', desc: '' };
                            return (
                              <button
                                key={po}
                                type="button"
                                onClick={() => togglePO(criterion, po)}
                                title={`${po}: ${details.name}\n\nDescription: ${details.desc}`}
                                className={`px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold border transition-all cursor-help ${
                                  active
                                    ? 'bg-indigo-500 text-white border-indigo-400 shadow-md shadow-indigo-500/20'
                                    : 'bg-slate-800 text-gray-500 border-slate-700 hover:border-indigo-400 hover:text-indigo-300'
                                }`}
                              >
                                {po}
                              </button>
                            );
                          })}
                        </div>
                      </td>

                      {/* CO Toggle Buttons */}
                      <td className="py-4 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {CO_LIST.map(co => {
                            const active = (coMappings[criterion] || []).includes(co);
                            const details = CO_DETAILS[co] || { name: '', desc: '' };
                            return (
                              <button
                                key={co}
                                type="button"
                                onClick={() => toggleCO(criterion, co)}
                                title={`${co}: ${details.name}\n\nDescription: ${details.desc}`}
                                className={`px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold border transition-all cursor-help ${
                                  active
                                    ? 'bg-violet-500 text-white border-violet-400 shadow-md shadow-violet-500/20'
                                    : 'bg-slate-800 text-gray-500 border-slate-700 hover:border-violet-400 hover:text-violet-300'
                                }`}
                              >
                                {co}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mapping Summary */}
            <div className="glass-container rounded-2xl p-5 border border-slate-800 shadow-lg">
              <h3 className="text-sm font-bold text-white mb-3">Active PO Mapping Summary</h3>
              <div className="flex flex-wrap gap-2">
                {PO_LIST.map(po => {
                  const mapped = criteria.filter(c => (poMappings[c] || []).includes(po));
                  const details = PO_DETAILS[po] || { name: '', desc: '' };
                  return (
                    <div
                      key={po}
                      title={`${po}: ${details.name}\n\nDescription: ${details.desc}`}
                      className={`px-3 py-2.5 rounded-xl border text-[10px] font-bold transition-all cursor-help ${
                        mapped.length > 0
                          ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300'
                          : 'bg-slate-800/40 border-slate-800/80 text-gray-600'
                      }`}
                    >
                      <span className="block text-[11px] font-extrabold">{po}</span>
                      <span className="text-[9px] font-medium opacity-80 block truncate max-w-[120px]">{details.name}</span>
                      {mapped.length > 0 && (
                        <span className="mt-1 inline-block bg-indigo-500/20 px-1.5 py-0.5 rounded text-[8px] uppercase">
                          {mapped.length} mapped
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ATTAINMENT TAB */}
        {activeTab === 'attainment' && (
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <p className="text-xs text-gray-500">
                Attainment levels are computed from evaluated project scores mapped to each PO (0–3 OBE scale).
              </p>
              <button
                onClick={refreshAttainment}
                disabled={refreshing}
                className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-all border border-slate-700 shadow"
              >
                <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
                Refresh
              </button>
            </div>

            {attainment.length === 0 ? (
              <div className="glass-container rounded-2xl p-8 text-center text-gray-500">
                <AlertCircle className="mx-auto mb-3 text-yellow-500" size={32} />
                <p>{attainMsg || 'No evaluations completed yet. Attainment will appear after grading.'}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Radar Chart */}
                <div className="glass-container rounded-2xl p-6 border border-slate-800 shadow-xl">
                  <h3 className="text-sm font-bold text-white mb-4">PO Attainment Radar</h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={radarData}>
                        <PolarGrid stroke="#1e293b" />
                        <PolarAngleAxis dataKey="po" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                        <PolarRadiusAxis angle={30} domain={[0, 3]} tick={{ fill: '#64748b', fontSize: 9 }} />
                        <Radar name="Attainment" dataKey="attainLevel" stroke="#6366f1" fill="#6366f1" fillOpacity={0.3} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 11 }}
                          formatter={(v, name, props) => [`${v} / 3.0`, `Attainment (${props.payload.fullName})`]}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Bar Chart */}
                <div className="glass-container rounded-2xl p-6 border border-slate-800 shadow-xl">
                  <h3 className="text-sm font-bold text-white mb-4">PO Attainment Levels (0–3 Scale)</h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={attainment} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                        <XAxis type="number" domain={[0, 3]} stroke="#94a3b8" fontSize={10} />
                        <YAxis type="category" dataKey="po" stroke="#94a3b8" fontSize={10} width={35} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 11 }}
                          formatter={(v, name, props) => [`${v} / 3.0`, `${PO_DETAILS[props.payload.po]?.name || 'Attainment'}`]}
                        />
                        <Bar dataKey="attainLevel" fill="#6366f1" radius={[0, 4, 4, 0]}
                          label={{ position: 'right', fontSize: 10, fill: '#94a3b8', formatter: v => v.toFixed(1) }}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Table view */}
                <div className="lg:col-span-2 glass-container rounded-2xl p-5 border border-slate-800 shadow-xl">
                  <h3 className="text-sm font-bold text-white mb-4">Detailed Program Outcomes Attainment</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="text-gray-500 uppercase tracking-wider border-b border-slate-800 bg-slate-900/20">
                        <tr>
                          <th className="py-3 px-4">PO Code</th>
                          <th className="py-3 px-4">Program Outcome Name & Description</th>
                          <th className="py-3 px-4 text-center">Avg Score (/10)</th>
                          <th className="py-3 px-4 text-center">Attainment Level (/3)</th>
                          <th className="py-3 px-4 text-center">No. of Evaluations</th>
                          <th className="py-3 px-4 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {attainment.map(a => {
                          const details = PO_DETAILS[a.po] || { name: '', desc: '' };
                          return (
                            <tr key={a.po} className="hover:bg-white/2 transition-all" title={details.desc}>
                              <td className="py-4 px-4 font-extrabold text-white text-sm">{a.po}</td>
                              <td className="py-4 px-4">
                                <span className="font-bold text-gray-200 block">{details.name}</span>
                                <span className="text-[10px] text-gray-500 leading-relaxed block mt-0.5">{details.desc}</span>
                              </td>
                              <td className="py-4 px-4 text-center text-gray-300 font-semibold">{a.avgScore}</td>
                              <td className="py-4 px-4 text-center font-bold text-indigo-400 text-sm">{a.attainLevel}</td>
                              <td className="py-4 px-4 text-center text-gray-400">{a.count}</td>
                              <td className="py-4 px-4 text-center">
                                <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                  a.attainLevel >= 2.5 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                  : a.attainLevel >= 1.5 ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                                  : 'bg-red-500/10 text-red-400 border border-red-500/20'
                                }`}>
                                  {a.attainLevel >= 2.5 ? 'Met' : a.attainLevel >= 1.5 ? 'Partially Met' : 'Not Met'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default Accreditation;
