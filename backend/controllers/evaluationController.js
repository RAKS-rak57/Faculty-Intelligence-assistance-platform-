const { db } = require('../config/firebase');
const ragService = require('../services/ragService');
const groqService = require('../services/groqService');

/**
 * Previews AI scoring and feedback before final faculty grading.
 */
const getAIPreview = async (req, res) => {
  const { projectId, rubricId } = req.body;

  if (!projectId || !rubricId) {
    return res.status(400).json({ error: 'Project ID and Rubric ID are required' });
  }

  try {
    // 1. Fetch project and rubric details
    const projectDoc = await db.collection('projects').doc(projectId).get();
    const rubricDoc = await db.collection('rubrics').doc(rubricId).get();

    if (!projectDoc.exists || !rubricDoc.exists) {
      return res.status(404).json({ error: 'Project or Rubric not found' });
    }

    const projectData = projectDoc.data();
    const rubricData = rubricDoc.data();

    // 2. Fetch context from the RAG vector store for the project
    // Search for keywords that match each criterion in the rubric
    const searchKeywords = rubricData.criteria.map(c => c.name).join(' ');
    console.log(`[RAG] Searching RAG context for AI grading with query: "${searchKeywords}"`);
    const context = ragService.retrieveContext(searchKeywords, 8);

    // 3. Ask Groq (Llama-3) to grade based on the criteria
    const prompt = `
You are an academic examiner grading a capstone project. Grade the project based on the following criteria and the text context extracted from the project PDF.
For each criterion, assign a score out of 10 and provide brief detailed reasoning.

Rubric Criteria:
${JSON.stringify(rubricData.criteria, null, 2)}

Project Document Context:
${context}

Output your response ONLY as a JSON object in this format:
{
  "scores": {
    "Criterion Name 1": { "score": 8, "reasoning": "reason text" },
    "Criterion Name 2": { "score": 7, "reasoning": "reason text" }
  },
  "overallFeedback": "Overall feedback text."
}`;

    console.log("[AI] Requesting AI grading preview from Groq...");
    let aiResponse;
    try {
      const Groq = require('groq-sdk');
      const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
      const completion = await groq.chat.completions.create({
        messages: [{ role: 'user', content: prompt }],
        model: "llama-3.3-70b-versatile",
        response_format: { type: 'json_object' }
      });
      aiResponse = JSON.parse(completion.choices[0]?.message?.content);
    } catch (err) {
      console.error("AI Preview grading error, sending fallback preview.", err);
      // Fallback preview
      aiResponse = {
        scores: {},
        overallFeedback: "Groq LLM was unable to generate feedback. Please enter manual grades."
      };
      rubricData.criteria.forEach(c => {
        aiResponse.scores[c.name] = { score: 7, reasoning: "Evaluation fallback: Please review manually." };
      });
    }

    res.json({
      success: true,
      data: aiResponse
    });

  } catch (error) {
    console.error("AI Preview error:", error);
    res.status(500).json({ error: 'Failed to generate AI evaluation preview' });
  }
};

/**
 * Submits final grading, calculates the weighted score, and generates viva questions.
 */
const submitEvaluation = async (req, res) => {
  const { projectId, rubricId, scores, aiSuggestedScores, aiFeedback } = req.body;

  if (!projectId || !rubricId || !scores) {
    return res.status(400).json({ error: 'Missing grading parameters' });
  }

  try {
    const projectRef = db.collection('projects').doc(projectId);
    const projectDoc = await projectRef.get();
    const rubricDoc = await db.collection('rubrics').doc(rubricId).get();

    if (!projectDoc.exists || !rubricDoc.exists) {
      return res.status(404).json({ error: 'Project or Rubric not found' });
    }

    const projectData = projectDoc.data();
    const rubricData = rubricDoc.data();

    // 1. Calculate Weighted Score
    // Formula: Final Score = Sum(Criterion Score * Weight / 100)
    let totalScore = 0;
    rubricData.criteria.forEach(criterion => {
      const score = Number(scores[criterion.name]) || 0; // score is out of 10
      totalScore += score * (criterion.weight / 100);
    });

    // Normalize final score to a percentage (since criteria score is out of 10, totalScore will be out of 10)
    // We scale it out of 100 for traditional percentage reporting
    const finalScore = parseFloat((totalScore * 10).toFixed(2));

    // 2. Generate contextual Viva Questions using RAG + Groq
    console.log("[RAG] Retrieving context for viva generation...");
    const vivaContext = ragService.retrieveContext("implementation coding technologies results conclusions system architecture", 6);
    
    let aiVivaQuestions = [];
    try {
      const vivaReport = await groqService.generateVivaQuestions(vivaContext);
      aiVivaQuestions = vivaReport.questions || [];
    } catch (vivaErr) {
      console.error("Failed to generate AI Viva questions:", vivaErr);
      aiVivaQuestions = [
        { question: "Explain the core system architecture of your project.", expectedKeywords: ["architecture", "modules"], difficulty: "medium" },
        { question: "What were the major challenges faced during implementation?", expectedKeywords: ["challenges", "limitations"], difficulty: "medium" }
      ];
    }

    // 3. Save Evaluation to Firestore
    const evalRef = db.collection('evaluations').doc();
    const newEvaluation = {
      evaluationId: evalRef.id,
      projectId,
      projectTitle: projectData.title,
      department: projectData.department,
      evaluatorId: req.user.uid,
      evaluatorName: req.user.name || req.user.email,
      rubricId,
      scores,
      totalScore: finalScore,
      aiSuggestedScores: aiSuggestedScores || {},
      overallFeedback: aiFeedback || '',
      aiVivaQuestions,
      createdAt: new Date().toISOString()
    };

    await evalRef.set(newEvaluation);

    // 4. Update Project status to 'evaluated'
    await projectRef.update({ status: 'evaluated' });

    res.status(201).json({
      success: true,
      message: 'Evaluation submitted and finalized successfully',
      data: newEvaluation
    });

  } catch (error) {
    console.error("Submit evaluation error:", error);
    res.status(500).json({ error: 'Failed to submit evaluation' });
  }
};

/**
 * Gets evaluation details for a project.
 */
const getEvaluationByProject = async (req, res) => {
  const { projectId } = req.params;

  try {
    const evalSnapshot = await db.collection('evaluations')
      .where('projectId', '==', projectId)
      .limit(1)
      .get();

    if (evalSnapshot.empty) {
      return res.status(404).json({ error: 'Evaluation not found for this project' });
    }

    let evaluation = null;
    evalSnapshot.forEach(doc => {
      evaluation = doc.data();
    });

    res.json({ success: true, data: evaluation });
  } catch (error) {
    console.error("Get evaluation error:", error);
    res.status(500).json({ error: 'Failed to retrieve evaluation details' });
  }
};

module.exports = {
  getAIPreview,
  submitEvaluation,
  getEvaluationByProject
};
