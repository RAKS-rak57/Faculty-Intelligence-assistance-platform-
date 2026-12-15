const { db } = require('../config/firebase');
const ragService = require('../services/ragService');
const groqService = require('../services/groqService');
const fs = require('fs');
const path = require('path');

// Ensure uploads folder exists locally
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

/**
 * Creates a new project team workspace.
 */
const createProject = async (req, res) => {
  const { title, description, teamMembers } = req.body;

  if (!title) {
    return res.status(400).json({ error: 'Project title is required' });
  }

  try {
    const projectRef = db.collection('projects').doc();
    const newProject = {
      projectId: projectRef.id,
      title,
      description: description || '',
      department: req.user.department,
      ownerUid: req.user.uid,
      teamMembers: teamMembers || [req.user.name || req.user.email],
      status: 'in_progress',
      submissions: [],
      createdAt: new Date().toISOString()
    };

    await projectRef.set(newProject);

    res.status(201).json({
      success: true,
      message: 'Project created successfully',
      data: newProject
    });
  } catch (error) {
    console.error("Create project error:", error);
    res.status(500).json({ error: 'Failed to create project' });
  }
};

/**
 * Uploads a milestone PDF (e.g. abstract, milestone1, final), runs RAG text extraction,
 * and calls the Groq compliance agent.
 */
const uploadMilestone = async (req, res) => {
  const { projectId, stage } = req.body; // stage: 'abstract' | 'milestone1' | 'final'

  if (!projectId || !stage) {
    return res.status(400).json({ error: 'Project ID and stage are required' });
  }

  if (!req.files || !req.files.document) {
    return res.status(400).json({ error: 'No PDF document uploaded' });
  }

  const pdfFile = req.files.document;

  if (path.extname(pdfFile.name).toLowerCase() !== '.pdf') {
    return res.status(400).json({ error: 'Only PDF format is allowed' });
  }

  // Size limit of 10MB
  if (pdfFile.size > 10 * 1024 * 1024) {
    return res.status(400).json({ error: 'File size must be less than 10MB' });
  }

  try {
    // 1. Fetch project from Firestore
    const projectRef = db.collection('projects').doc(projectId);
    const projectDoc = await projectRef.get();

    if (!projectDoc.exists) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Save PDF locally (acting as cloud storage fallback)
    const localFileName = `${projectId}_${stage}_${Date.now()}.pdf`;
    const localFilePath = path.join(UPLOADS_DIR, localFileName);
    
    await pdfFile.mv(localFilePath);
    console.log(`[Storage] Saved file locally at: ${localFilePath}`);

    // 2. Ingest PDF into RAG Vector DB
    console.log(`[RAG] Ingesting ${stage} PDF into Vector store...`);
    const chunksCount = await ragService.ingestPdf(pdfFile.data, projectId);

    // 3. Perform AI Compliance Layout Check
    console.log(`[AI] Checking compliance for ${stage} report...`);
    // Retrieve top 5 most descriptive chunks about general structure
    const searchContext = ragService.retrieveContext("abstract introduction methodology system architecture conclusion references", 5);
    
    let complianceReport = {
      readabilityScore: 50,
      technicalRelevance: 50,
      structureCheck: {
        Abstract: false,
        Introduction: false,
        SystemArchitecture: false,
        Methodology: false,
        Conclusion: false
      },
      feedback: "Failed to connect to the AI engine."
    };

    try {
      complianceReport = await groqService.checkCompliance(searchContext);
    } catch (aiErr) {
      console.error("Groq compliance service down, using default report values.", aiErr);
    }

    // Determine compliance status
    const structureMet = Object.values(complianceReport.structureCheck).filter(val => val === true).length;
    const complianceStatus = structureMet >= 3 ? 'passed' : 'failed';

    const submissionData = {
      stage,
      fileName: pdfFile.name,
      filePath: `/uploads/${localFileName}`, // serve via static files
      uploadedAt: new Date().toISOString(),
      fileSize: pdfFile.size,
      complianceStatus,
      complianceReport
    };

    // 4. Update project submissions in Firestore
    const currentSubmissions = projectDoc.data().submissions || [];
    // Remove previous submission of the same stage if exists
    const updatedSubmissions = currentSubmissions.filter(sub => sub.stage !== stage);
    updatedSubmissions.push(submissionData);

    await projectRef.update({
      submissions: updatedSubmissions,
      status: stage === 'final' ? 'submitted' : 'in_progress'
    });

    res.json({
      success: true,
      message: `Successfully uploaded and evaluated ${stage} PDF.`,
      data: submissionData
    });

  } catch (error) {
    console.error("Upload milestone error:", error);
    res.status(500).json({ error: 'Failed to process milestone upload' });
  }
};

/**
 * Lists projects based on User Role.
 */
const getProjects = async (req, res) => {
  try {
    let querySnapshot;
    
    if (req.user.role === 'student') {
      // Find projects where user is owner OR matches their UID / Name in teamMembers
      querySnapshot = await db.collection('projects')
        .where('ownerUid', '==', req.user.uid)
        .get();
    } else {
      // Faculty/Admin can see all projects in their department
      querySnapshot = await db.collection('projects')
        .where('department', '==', req.user.department)
        .get();
    }

    const projects = [];
    querySnapshot.forEach(doc => {
      projects.push(doc.data());
    });

    res.json({ success: true, data: projects });
  } catch (error) {
    console.error("Get projects error:", error);
    res.status(500).json({ error: 'Failed to retrieve projects' });
  }
};

/**
 * Gets a single project by ID.
 */
const getProjectById = async (req, res) => {
  const { id } = req.params;

  try {
    const projectDoc = await db.collection('projects').doc(id).get();
    if (!projectDoc.exists) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    res.json({ success: true, data: projectDoc.data() });
  } catch (error) {
    console.error("Get project by id error:", error);
    res.status(500).json({ error: 'Failed to retrieve project details' });
  }
};

module.exports = {
  createProject,
  uploadMilestone,
  getProjects,
  getProjectById
};
