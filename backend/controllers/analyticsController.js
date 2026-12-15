const { db } = require('../config/firebase');
const ExcelJS = require('exceljs');

/**
 * Gets dashboard analytics statistics for the faculty/admin dashboard.
 */
const getDashboardAnalytics = async (req, res) => {
  const department = req.user.department;

  try {
    // 1. Fetch all projects and evaluations for this department
    const projectsSnapshot = await db.collection('projects')
      .where('department', '==', department)
      .get();

    const evalsSnapshot = await db.collection('evaluations')
      .where('department', '==', department)
      .get();

    const projects = [];
    projectsSnapshot.forEach(doc => {
      projects.push(doc.data());
    });

    const evaluations = [];
    evalsSnapshot.forEach(doc => {
      evaluations.push(doc.data());
    });

    // 2. Compute aggregations
    const totalProjects = projects.length;
    const evaluatedProjectsCount = evaluations.length;
    
    let sumScore = 0;
    let highestScore = 0;
    let lowestScore = 100;
    const scoresArray = [];

    evaluations.forEach(ev => {
      const score = ev.totalScore;
      sumScore += score;
      scoresArray.push(score);
      if (score > highestScore) highestScore = score;
      if (score < lowestScore) lowestScore = score;
    });

    const averageScore = evaluatedProjectsCount > 0 ? parseFloat((sumScore / evaluatedProjectsCount).toFixed(2)) : 0;
    if (evaluatedProjectsCount === 0) lowestScore = 0;

    // 3. Identify At-Risk Teams
    // At-Risk Criteria:
    // - Submissions compliance check is failed (readability < 60% or structure check is failing)
    // - OR project has no submissions uploaded but is in progress
    const atRiskTeams = [];

    projects.forEach(project => {
      let isAtRisk = false;
      let riskReason = '';

      const lastSubmission = project.submissions && project.submissions.length > 0
        ? project.submissions[project.submissions.length - 1]
        : null;

      if (!lastSubmission) {
        isAtRisk = true;
        riskReason = 'No milestone PDF submission uploaded yet';
      } else if (lastSubmission.complianceStatus === 'failed') {
        isAtRisk = true;
        riskReason = `Failed PDF compliance check (Readability: ${lastSubmission.complianceReport?.readabilityScore || 0}%)`;
      } else if (lastSubmission.complianceReport && lastSubmission.complianceReport.readabilityScore < 60) {
        isAtRisk = true;
        riskReason = 'Low readability / poor documentation structure';
      }

      if (isAtRisk) {
        atRiskTeams.push({
          projectId: project.projectId,
          title: project.title,
          teamMembers: project.teamMembers,
          status: project.status,
          reason: riskReason
        });
      }
    });

    // 4. Grade distribution (0-50, 51-70, 71-85, 86-100)
    const gradeDistribution = {
      underperform: 0, // < 50
      average: 0,      // 50-70
      good: 0,         // 70-85
      excellent: 0     // 85-100
    };

    scoresArray.forEach(score => {
      if (score < 50) gradeDistribution.underperform++;
      else if (score < 70) gradeDistribution.average++;
      else if (score < 85) gradeDistribution.good++;
      else gradeDistribution.excellent++;
    });

    res.json({
      success: true,
      data: {
        totalProjects,
        evaluatedProjectsCount,
        averageScore,
        highestScore,
        lowestScore,
        atRiskCount: atRiskTeams.length,
        atRiskTeams,
        gradeDistribution
      }
    });

  } catch (error) {
    console.error("Get analytics error:", error);
    res.status(500).json({ error: 'Failed to compute dashboard analytics' });
  }
};

/**
 * Exports final grading sheet as an Excel Spreadsheet.
 */
const exportGradesExcel = async (req, res) => {
  const department = req.user.department;

  try {
    // 1. Fetch evaluations
    const evalsSnapshot = await db.collection('evaluations')
      .where('department', '==', department)
      .get();

    const evaluations = [];
    evalsSnapshot.forEach(doc => {
      evaluations.push(doc.data());
    });

    // 2. Create Workbook
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Grading Report');

    // Define columns
    worksheet.columns = [
      { header: 'Project ID', key: 'projectId', width: 25 },
      { header: 'Project Title', key: 'projectTitle', width: 35 },
      { header: 'Evaluator', key: 'evaluator', width: 25 },
      { header: 'Total Score (%)', key: 'totalScore', width: 15 },
      { header: 'Feedback', key: 'feedback', width: 45 },
      { header: 'Date Evaluated', key: 'date', width: 20 }
    ];

    // Add rows
    evaluations.forEach(ev => {
      worksheet.addRow({
        projectId: ev.projectId,
        projectTitle: ev.projectTitle,
        evaluator: ev.evaluatorName,
        totalScore: ev.totalScore,
        feedback: ev.overallFeedback,
        date: ev.createdAt.split('T')[0]
      });
    });

    // Apply header styling
    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1A365D' } // Navy blue
    };

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename=' + `Grading_Report_${department.replace(/\s+/g, '_')}.xlsx`
    );

    await workbook.xlsx.write(res);
    res.end();

  } catch (error) {
    console.error("Excel export error:", error);
    res.status(500).json({ error: 'Failed to generate Excel spreadsheet' });
  }
};

module.exports = {
  getDashboardAnalytics,
  exportGradesExcel
};
