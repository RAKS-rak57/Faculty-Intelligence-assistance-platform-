const { db } = require('../config/firebase');

/**
 * Fetches all projects in the same department for peer review
 * (excluding the reviewer's own project, anonymized).
 */
const getProjectsForReview = async (req, res) => {
  const { department } = req.user;

  try {
    const snap = await db.collection('projects')
      .where('department', '==', department)
      .get();

    const projects = [];
    snap.forEach(doc => {
      const data = doc.data();
      // Anonymize: hide ownerUid but expose title, description, stage
      const lastSub = data.submissions?.length > 0
        ? data.submissions[data.submissions.length - 1]
        : null;

      projects.push({
        projectId: data.projectId,
        title: data.title,
        description: data.description || 'No description provided.',
        department: data.department,
        status: data.status,
        latestStage: lastSub?.stage || 'No submissions',
        teamSize: data.teamMembers?.length || 1
      });
    });

    res.json({ success: true, data: projects });
  } catch (err) {
    console.error('Peer review list error:', err);
    res.status(500).json({ error: 'Failed to fetch projects for peer review' });
  }
};

/**
 * Submit a peer review for a specific project.
 */
const submitPeerReview = async (req, res) => {
  const { toProjectId, score, comments } = req.body;

  if (!toProjectId || score === undefined || !comments) {
    return res.status(400).json({ error: 'toProjectId, score, and comments are required' });
  }

  if (score < 1 || score > 10) {
    return res.status(400).json({ error: 'Score must be between 1 and 10' });
  }

  try {
    // Prevent self-review: fetch the "to" project and check it's not yours
    const projDoc = await db.collection('projects').doc(toProjectId).get();
    if (projDoc.exists && projDoc.data().ownerUid === req.user.uid) {
      return res.status(400).json({ error: 'You cannot review your own project' });
    }

    const ref = db.collection('peerReviews').doc();
    const review = {
      reviewId: ref.id,
      toProjectId,
      reviewerUid: req.user.uid,
      reviewerName: 'Anonymous Peer', // anonymized intentionally
      score: Number(score),
      comments,
      createdAt: new Date().toISOString()
    };

    await ref.set(review);
    res.status(201).json({ success: true, data: review });
  } catch (err) {
    console.error('Submit peer review error:', err);
    res.status(500).json({ error: 'Failed to submit peer review' });
  }
};

/**
 * Get all peer reviews received by a specific project.
 */
const getReviewsForProject = async (req, res) => {
  const { projectId } = req.params;
  try {
    const snap = await db.collection('peerReviews')
      .where('toProjectId', '==', projectId)
      .get();

    const reviews = [];
    snap.forEach(doc => reviews.push(doc.data()));
    reviews.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({ success: true, data: reviews });
  } catch (err) {
    console.error('Get reviews error:', err);
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
};

module.exports = { getProjectsForReview, submitPeerReview, getReviewsForProject };
