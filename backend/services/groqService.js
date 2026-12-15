const Groq = require('groq-sdk');
const dotenv = require('dotenv');

dotenv.config();

// Using the fast versatile Llama 3.3 model on Groq
const MODEL = "llama-3.3-70b-versatile";

class GroqService {
  /**
   * Helper to get a fresh Groq client instance using the current environment variables.
   * This prevents module-loading race conditions where the API key is not yet set.
   */
  getClient() {
    return new Groq({
      apiKey: process.env.GROQ_API_KEY || 'fake-key-for-testing',
    });
  }

  /**
   * Evaluates project compliance (e.g. checks if Introduction, Methodology, etc. are present)
   */
  async checkCompliance(projectContext) {
    const groq = this.getClient();
    const prompt = `
You are an expert academic evaluator. Evaluate the following project report context to determine if it meets the structural compliance requirements.
Check for the presence of: Abstract, Introduction, System Architecture, Methodology, and Conclusion.

Context:
${projectContext}

Output your response ONLY as a JSON object in this format:
{
  "readabilityScore": 85,
  "technicalRelevance": 90,
  "structureCheck": {
    "Abstract": true/false,
    "Introduction": true/false,
    "SystemArchitecture": true/false,
    "Methodology": true/false,
    "Conclusion": true/false
  },
  "feedback": "Short feedback summary here."
}`;

    try {
      const chatCompletion = await groq.chat.completions.create({
        messages: [{ role: 'user', content: prompt }],
        model: MODEL,
        response_format: { type: 'json_object' }
      });
      return JSON.parse(chatCompletion.choices[0]?.message?.content);
    } catch (error) {
      console.error("Groq Compliance Check Error:", error);
      throw error;
    }
  }

  /**
   * Generates technical Viva Questions based on the project content.
   */
  async generateVivaQuestions(projectContext) {
    const groq = this.getClient();
    const prompt = `
You are a strict examiner for a Capstone Project Viva. 
Based on the following project context, generate 3 highly specific, technical viva questions to test the students' knowledge on their own implementation. 
Do not ask generic questions.

Context:
${projectContext}

Output your response ONLY as a JSON object containing an array of questions in this format:
{
  "questions": [
    {
      "question": "question text",
      "expectedKeywords": ["keyword1", "keyword2"],
      "difficulty": "medium"
    }
  ]
}`;

    try {
      const chatCompletion = await groq.chat.completions.create({
        messages: [{ role: 'user', content: prompt }],
        model: MODEL,
        response_format: { type: 'json_object' }
      });
      return JSON.parse(chatCompletion.choices[0]?.message?.content);
    } catch (error) {
      console.error("Groq Viva Generation Error:", error);
      throw error;
    }
  }

  /**
   * Generates AI-suggested PO/CO mappings based on rubric criteria.
   */
  async suggestObeMapping(criteriaList, pos, cos) {
    const groq = this.getClient();
    const prompt = `
You are an academic accreditation coordinator.
Please map the following Rubric Criteria to the most relevant Program Outcomes (PO) and Course Outcomes (CO).

Rubric Criteria:
${JSON.stringify(criteriaList, null, 2)}

Program Outcomes (PO):
${JSON.stringify(pos, null, 2)}

Course Outcomes (CO):
${JSON.stringify(cos, null, 2)}

Map each Rubric Criterion to 1 to 3 POs (e.g. ["PO1", "PO2"]) and 1 to 2 COs (e.g. ["CO1"]).
Only map to valid PO keys (PO1 through PO12) and valid CO keys (CO1 through CO5) present in the input.

Output your response ONLY as a JSON object in this format:
{
  "poMappings": {
    "Criterion Name": ["PO1", "PO2"]
  },
  "coMappings": {
    "Criterion Name": ["CO1"]
  }
}`;

    try {
      const chatCompletion = await groq.chat.completions.create({
        messages: [{ role: 'user', content: prompt }],
        model: MODEL,
        response_format: { type: 'json_object' }
      });
      return JSON.parse(chatCompletion.choices[0]?.message?.content);
    } catch (error) {
      console.error("Groq OBE Mapping Suggestion Error:", error);
      throw error;
    }
  }
}

module.exports = new GroqService();
