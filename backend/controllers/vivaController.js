const { db } = require('../config/firebase');
const Groq = require('groq-sdk');
const dotenv = require('dotenv');
dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const MODEL = 'llama-3.3-70b-versatile';

/**
 * Evaluate a student's viva answer using Groq Llama-3.
 * Scores the answer out of 10 and provides feedback.
 */
const evaluateAnswer = async (req, res) => {
  const { projectId, question, expectedKeywords, studentAnswer } = req.body;

  if (!projectId || !question || !studentAnswer) {
    return res.status(400).json({ error: 'projectId, question, and studentAnswer are required' });
  }

  const prompt = `
You are a strict academic viva examiner evaluating a student's verbal answer.

Question: "${question}"
Expected Keywords/Concepts: ${JSON.stringify(expectedKeywords || [])}
Student Answer: "${studentAnswer}"

Evaluate how well the student answered based on technical accuracy, clarity, and use of expected concepts.
Output ONLY as a JSON object:
{
  "score": 7.5,
  "percentage": 75,
  "strengths": "Brief strengths noted",
  "improvements": "Specific improvement suggestions",
  "verdict": "Good" 
}
Where verdict is one of: "Excellent", "Good", "Satisfactory", "Needs Improvement"
`;

  try {
    const completion = await groq.chat.completions.create({
      messages: [{ role: 'user', content: prompt }],
      model: MODEL,
      response_format: { type: 'json_object' }
    });

    const result = JSON.parse(completion.choices[0]?.message?.content);

    // Save practice session to Firestore
    const ref = db.collection('vivaPractice').doc();
    const session = {
      practiceId: ref.id,
      projectId,
      uid: req.user.uid,
      question,
      expectedKeywords: expectedKeywords || [],
      studentAnswer,
      aiScore: result.score || 0,
      aiPercentage: result.percentage || 0,
      aiFeedback: result.improvements || '',
      strengths: result.strengths || '',
      verdict: result.verdict || 'Satisfactory',
      createdAt: new Date().toISOString()
    };
    await ref.set(session);

    res.json({ success: true, data: session });
  } catch (err) {
    console.error('Viva evaluation error:', err);
    res.status(500).json({ error: 'Failed to evaluate answer' });
  }
};

/**
 * Fetch all past viva practice sessions for a project.
 */
const getVivaHistory = async (req, res) => {
  const { projectId } = req.params;
  try {
    const snap = await db.collection('vivaPractice')
      .where('projectId', '==', projectId)
      .where('uid', '==', req.user.uid)
      .get();

    const sessions = [];
    snap.forEach(doc => sessions.push(doc.data()));
    // Sort newest first
    sessions.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({ success: true, data: sessions });
  } catch (err) {
    console.error('Viva history error:', err);
    res.status(500).json({ error: 'Failed to fetch viva history' });
  }
};

module.exports = { evaluateAnswer, getVivaHistory };
