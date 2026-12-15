const express = require('express');
const router = express.Router();

const { verifyToken, authorizeRoles } = require('../middleware/auth');
const authController = require('../controllers/authController');
const projectController = require('../controllers/projectController');
const rubricController = require('../controllers/rubricController');
const evaluationController = require('../controllers/evaluationController');
const analyticsController = require('../controllers/analyticsController');
const tasksController = require('../controllers/tasksController');
const vivaController = require('../controllers/vivaController');
const peerReviewController = require('../controllers/peerReviewController');
const accreditationController = require('../controllers/accreditationController');

// 1. Auth Profile Syncer
router.post('/auth/sync', authController.syncProfile);
router.get('/auth/profile', verifyToken, authController.getProfile);

// 2. Project Ingestion Pipeline
router.post('/projects', verifyToken, projectController.createProject);
router.post('/projects/upload', verifyToken, projectController.uploadMilestone);
router.get('/projects', verifyToken, projectController.getProjects);
router.get('/projects/:id', verifyToken, projectController.getProjectById);

// 3. Rubric Setup
router.get('/rubrics', verifyToken, rubricController.getActiveRubric);
router.post('/rubrics', verifyToken, authorizeRoles(['faculty', 'admin']), rubricController.updateRubric);
router.post('/rubrics/upload', verifyToken, authorizeRoles(['faculty', 'admin']), rubricController.uploadAndParseRubric);

// 4. Evaluation and Viva Engine
router.post('/evaluations/preview', verifyToken, authorizeRoles(['faculty', 'admin']), evaluationController.getAIPreview);
router.post('/evaluations', verifyToken, authorizeRoles(['faculty', 'admin']), evaluationController.submitEvaluation);
router.get('/evaluations/project/:projectId', verifyToken, evaluationController.getEvaluationByProject);

// 5. Analytics and PDF/Excel Exports
router.get('/analytics', verifyToken, authorizeRoles(['faculty', 'admin']), analyticsController.getDashboardAnalytics);
router.get('/analytics/export', verifyToken, authorizeRoles(['faculty', 'admin']), analyticsController.exportGradesExcel);

// 6. Team Task Workspace
router.post('/tasks', verifyToken, tasksController.createTask);
router.get('/tasks/:projectId', verifyToken, tasksController.getTasksByProject);
router.patch('/tasks/:taskId', verifyToken, tasksController.updateTask);
router.delete('/tasks/:taskId', verifyToken, tasksController.deleteTask);

// 7. AI Viva Simulator
router.post('/viva/evaluate', verifyToken, vivaController.evaluateAnswer);
router.get('/viva/history/:projectId', verifyToken, vivaController.getVivaHistory);

// 8. Peer Review
router.get('/peer-review/projects', verifyToken, peerReviewController.getProjectsForReview);
router.post('/peer-review', verifyToken, peerReviewController.submitPeerReview);
router.get('/peer-review/received/:projectId', verifyToken, peerReviewController.getReviewsForProject);

// 9. OBE Accreditation Mapping
router.get('/accreditation/mapping', verifyToken, authorizeRoles(['faculty', 'admin']), accreditationController.getMapping);
router.post('/accreditation/mapping', verifyToken, authorizeRoles(['faculty', 'admin']), accreditationController.saveMapping);
router.get('/accreditation/attainment', verifyToken, authorizeRoles(['faculty', 'admin']), accreditationController.getAttainment);
router.post('/accreditation/suggest', verifyToken, authorizeRoles(['faculty', 'admin']), accreditationController.suggestObeMapping);

module.exports = router;
