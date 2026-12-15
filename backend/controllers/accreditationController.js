const { db } = require('../config/firebase');

const PO_LIST = ['PO1','PO2','PO3','PO4','PO5','PO6','PO7','PO8','PO9','PO10','PO11','PO12'];

/**
 * Get PO/CO mapping for the department.
 * Auto-seeds default mapping if none exists.
 */
const getMapping = async (req, res) => {
  const { department } = req.user;
  try {
    const snap = await db.collection('accreditation')
      .where('department', '==', department)
      .limit(1)
      .get();

    if (!snap.empty) {
      let mapping = null;
      snap.forEach(doc => { mapping = doc.data(); });
      return res.json({ success: true, data: mapping });
    }

    // Seed default mapping
    const ref = db.collection('accreditation').doc();
    const defaultMapping = {
      mappingId: ref.id,
      department,
      poMappings: {
        'Problem Definition': ['PO1', 'PO2'],
        'Literature Review':  ['PO1', 'PO3'],
        'Methodology':        ['PO3', 'PO5'],
        'Innovation':         ['PO3', 'PO4'],
        'Implementation':     ['PO5', 'PO6'],
        'Presentation':       ['PO9', 'PO10'],
        'Documentation':      ['PO9', 'PO12']
      },
      coMappings: {
        'Problem Definition': ['CO1'],
        'Literature Review':  ['CO1', 'CO2'],
        'Methodology':        ['CO2', 'CO3'],
        'Innovation':         ['CO3'],
        'Implementation':     ['CO3', 'CO4'],
        'Presentation':       ['CO5'],
        'Documentation':      ['CO5']
      },
      updatedAt: new Date().toISOString()
    };
    await ref.set(defaultMapping);
    res.json({ success: true, data: defaultMapping });
  } catch (err) {
    console.error('Get mapping error:', err);
    res.status(500).json({ error: 'Failed to fetch OBE mapping' });
  }
};

/**
 * Save updated PO/CO mappings.
 */
const saveMapping = async (req, res) => {
  const { department } = req.user;
  const { poMappings, coMappings } = req.body;

  if (!poMappings) return res.status(400).json({ error: 'poMappings is required' });

  try {
    const snap = await db.collection('accreditation')
      .where('department', '==', department)
      .limit(1)
      .get();

    const updates = {
      poMappings,
      coMappings: coMappings || {},
      updatedAt: new Date().toISOString()
    };

    if (!snap.empty) {
      snap.forEach(async doc => {
        await doc.ref.update(updates);
      });
    } else {
      const ref = db.collection('accreditation').doc();
      await ref.set({ mappingId: ref.id, department, ...updates });
    }

    res.json({ success: true, message: 'OBE mapping saved', data: updates });
  } catch (err) {
    console.error('Save mapping error:', err);
    res.status(500).json({ error: 'Failed to save OBE mapping' });
  }
};

/**
 * Compute PO attainment levels by cross-referencing
 * evaluations → criterion scores → PO mappings.
 */
const getAttainment = async (req, res) => {
  const { department } = req.user;

  try {
    // 1. Get mappings
    const mapSnap = await db.collection('accreditation')
      .where('department', '==', department)
      .limit(1)
      .get();

    if (mapSnap.empty) {
      return res.json({ success: true, data: { attainment: [], message: 'No mapping configured yet' } });
    }

    let poMappings = {};
    mapSnap.forEach(doc => { poMappings = doc.data().poMappings || {}; });

    // 2. Get all evaluations
    const evalSnap = await db.collection('evaluations')
      .where('department', '==', department)
      .get();

    if (evalSnap.empty) {
      return res.json({ success: true, data: { attainment: [], message: 'No evaluations yet' } });
    }

    // 3. Aggregate: for each PO, average the scores of criteria mapped to it
    const poScoreAccumulator = {};
    PO_LIST.forEach(po => { poScoreAccumulator[po] = { total: 0, count: 0 }; });

    evalSnap.forEach(doc => {
      const ev = doc.data();
      const scores = ev.scores || {};
      Object.entries(poMappings).forEach(([criterion, pos]) => {
        const criterionScore = scores[criterion];
        if (criterionScore !== undefined) {
          pos.forEach(po => {
            poScoreAccumulator[po].total += Number(criterionScore);
            poScoreAccumulator[po].count += 1;
          });
        }
      });
    });

    // 4. Build attainment array (scaled out of 3 per OBE convention: 0-3 scale)
    const attainment = PO_LIST.map(po => {
      const { total, count } = poScoreAccumulator[po];
      const avgScore = count > 0 ? total / count : 0; // out of 10
      const attainLevel = parseFloat(((avgScore / 10) * 3).toFixed(2)); // scale to 0-3
      return { po, attainLevel, avgScore: parseFloat(avgScore.toFixed(2)), count };
    }).filter(item => item.count > 0);

    res.json({ success: true, data: { attainment } });
  } catch (err) {
    console.error('Attainment error:', err);
    res.status(500).json({ error: 'Failed to compute PO attainment' });
  }
};

const groqService = require('../services/groqService');

const PO_DETAILS = {
  PO1: { name: 'Engineering Knowledge', desc: 'Apply mathematical, scientific, and engineering fundamentals to solve complex problems.' },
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

/**
 * AI-assisted PO/CO mapping suggestion.
 */
const suggestObeMapping = async (req, res) => {
  const { department } = req.user;
  try {
    const rubricSnap = await db.collection('rubrics')
      .where('department', '==', department)
      .limit(1)
      .get();
    
    let criteriaList = [];
    if (!rubricSnap.empty) {
      rubricSnap.forEach(doc => {
        criteriaList = doc.data().criteria || [];
      });
    } else {
      criteriaList = [
        { name: 'Problem Definition', description: 'Problem identification, scoping and requirements gathering.' },
        { name: 'Literature Review', description: 'Review of existing literature, systems and comparative study.' },
        { name: 'Methodology', description: 'Proposed system design, architecture, flow and steps.' },
        { name: 'Innovation', description: 'Uniqueness, novelty and research contributions.' },
        { name: 'Implementation', description: 'Coding, technologies used, database and software integration.' },
        { name: 'Presentation', description: 'Visual slides, explanation, and answering examiner questions.' },
        { name: 'Documentation', description: 'Formatting, report writing, language and figures.' }
      ];
    }

    const aiSuggestions = await groqService.suggestObeMapping(criteriaList, PO_DETAILS, CO_DETAILS);
    res.json({ success: true, data: aiSuggestions });
  } catch (err) {
    console.error('Suggest mapping error:', err);
    res.status(500).json({ error: 'Failed to generate AI mapping suggestions' });
  }
};

module.exports = { getMapping, saveMapping, getAttainment, suggestObeMapping, PO_DETAILS, CO_DETAILS };
