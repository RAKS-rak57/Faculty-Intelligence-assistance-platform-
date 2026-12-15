const { db } = require('../config/firebase');

/**
 * Gets the active rubric for a department.
 */
const getActiveRubric = async (req, res) => {
  const department = req.user.department;

  try {
    const rubricSnapshot = await db.collection('rubrics')
      .where('department', '==', department)
      .where('isActive', '==', true)
      .limit(1)
      .get();

    if (rubricSnapshot.empty) {
      // Create a default rubric if none exists
      const defaultRubricRef = db.collection('rubrics').doc();
      const defaultRubric = {
        rubricId: defaultRubricRef.id,
        title: "Default Academic Capstone Rubric",
        department,
        criteria: [
          { name: "Problem Definition", weight: 15, description: "Clarity of project goals and objectives." },
          { name: "Literature Review", weight: 10, description: "Analysis of existing work and references." },
          { name: "Methodology", weight: 20, description: "Core algorithms, data flow, and technologies." },
          { name: "Innovation", weight: 20, description: "Creativity, unique selling points, and research element." },
          { name: "Implementation", weight: 15, description: "Coding quality, database schema, and interface design." },
          { name: "Presentation", weight: 10, description: "Viva response, slide layout, and explanation." },
          { name: "Documentation", weight: 10, description: "Formatting layout compliance, formatting structure." }
        ],
        isActive: true,
        createdAt: new Date().toISOString()
      };
      
      await defaultRubricRef.set(defaultRubric);
      return res.json({ success: true, data: defaultRubric });
    }

    let activeRubric = null;
    rubricSnapshot.forEach(doc => {
      activeRubric = doc.data();
    });

    res.json({ success: true, data: activeRubric });
  } catch (error) {
    console.error("Get active rubric error:", error);
    res.status(500).json({ error: 'Failed to retrieve department rubric' });
  }
};

const pdfParse = require('pdf-parse');
const groqService = require('../services/groqService');

/**
 * Creates/Updates a rubric structure for the department.
 */
const updateRubric = async (req, res) => {
  const { title, criteria } = req.body;
  const department = req.user.department;

  if (!title || !criteria || !Array.isArray(criteria)) {
    return res.status(400).json({ error: 'Title and criteria array are required' });
  }

  // Calculate sum of weights
  const totalWeight = criteria.reduce((sum, item) => sum + (Number(item.weight) || 0), 0);
  if (totalWeight !== 100) {
    return res.status(400).json({ error: `Total rubric criteria weights must sum up to exactly 100%. Current sum: ${totalWeight}%` });
  }

  try {
    // Deactivate previous active rubrics for this department
    const batch = db.batch();
    const activeRubrics = await db.collection('rubrics')
      .where('department', '==', department)
      .where('isActive', '==', true)
      .get();
      
    activeRubrics.forEach(doc => {
      batch.update(doc.ref, { isActive: false });
    });

    // Create new active rubric
    const newRubricRef = db.collection('rubrics').doc();
    const newRubric = {
      rubricId: newRubricRef.id,
      title,
      department,
      criteria,
      isActive: true,
      createdAt: new Date().toISOString()
    };

    batch.set(newRubricRef, newRubric);
    await batch.commit();

    res.status(201).json({
      success: true,
      message: 'Rubric configured successfully',
      data: newRubric
    });
  } catch (error) {
    console.error("Update rubric error:", error);
    res.status(500).json({ error: 'Failed to save rubric configuration' });
  }
};

/**
 * Uploads a rubric document (PDF) and extracts rubric criteria using Llama 3.3.
 */
const uploadAndParseRubric = async (req, res) => {
  if (!req.files || !req.files.file) {
    return res.status(400).json({ error: 'No rubric document uploaded' });
  }

  const file = req.files.file;

  try {
    // 1. Extract text from PDF
    const parsedPdf = await pdfParse(file.data);
    const pdfText = parsedPdf.text;

    if (!pdfText || pdfText.trim().length === 0) {
      return res.status(400).json({ error: 'Uploaded document is empty or could not be read' });
    }

    // 2. Query Llama 3 via Groq to extract the rubric structure
    const prompt = `
You are an expert academic registrar. Your task is to extract a grading rubric structure from the following syllabus or evaluation guidelines document.

Document Text:
${pdfText.slice(0, 8000)}

Instructions:
1. Extract the Title of the rubric. If not clear, generate a professional title (e.g., "Capstone Project Evaluation Schema").
2. Extract the individual grading criteria, their percentage weights, and a brief description.
3. CRITICAL: The weights of the criteria MUST sum up to exactly 100%. If the document's weights do not sum to 100%, or if some weights are missing, you MUST mathematically normalize or adjust them so their sum is exactly 100%.
4. Output your response ONLY as a JSON object in this format:
{
  "title": "Extracted Rubric Title",
  "criteria": [
    { "name": "Criterion Name", "weight": 20, "description": "Short description of what is evaluated" }
  ]
}`;

    const groq = groqService.getClient();
    const chatCompletion = await groq.chat.completions.create({
      messages: [{ role: 'user', content: prompt }],
      model: "llama-3.3-70b-versatile",
      response_format: { type: 'json_object' }
    });

    const parsedData = JSON.parse(chatCompletion.choices[0]?.message?.content);

    // Double check weight sum on the backend and adjust if needed
    if (parsedData && Array.isArray(parsedData.criteria)) {
      let totalWeight = parsedData.criteria.reduce((sum, c) => sum + (Number(c.weight) || 0), 0);
      if (totalWeight !== 100 && parsedData.criteria.length > 0) {
        // Normalize
        parsedData.criteria = parsedData.criteria.map(c => {
          c.weight = Math.round(((c.weight || 0) / totalWeight) * 100) || 10;
          return c;
        });
        // Ensure exact 100% due to rounding errors
        let newSum = parsedData.criteria.reduce((sum, c) => sum + c.weight, 0);
        if (newSum !== 100 && parsedData.criteria.length > 0) {
          parsedData.criteria[0].weight += (100 - newSum);
        }
      }
    }

    res.json({ success: true, data: parsedData });
  } catch (err) {
    console.error('Upload rubric error:', err);
    res.status(500).json({ error: 'Failed to analyze and extract rubric from the uploaded document' });
  }
};

module.exports = {
  getActiveRubric,
  updateRubric,
  uploadAndParseRubric
};
