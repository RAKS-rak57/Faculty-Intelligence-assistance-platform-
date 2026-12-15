const { db } = require('../config/firebase');

/** Create a new task for a project */
const createTask = async (req, res) => {
  const { projectId, title, assignedTo, dueDate } = req.body;
  if (!projectId || !title) return res.status(400).json({ error: 'projectId and title are required' });

  try {
    const ref = db.collection('tasks').doc();
    const task = {
      taskId: ref.id,
      projectId,
      title,
      assignedTo: assignedTo || 'Unassigned',
      status: 'todo',
      dueDate: dueDate || null,
      createdAt: new Date().toISOString()
    };
    await ref.set(task);
    res.status(201).json({ success: true, data: task });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create task' });
  }
};

/** Get all tasks for a project */
const getTasksByProject = async (req, res) => {
  const { projectId } = req.params;
  try {
    const snap = await db.collection('tasks').where('projectId', '==', projectId).get();
    const tasks = [];
    snap.forEach(doc => tasks.push(doc.data()));
    res.json({ success: true, data: tasks });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch tasks' });
  }
};

/** Update task status */
const updateTask = async (req, res) => {
  const { taskId } = req.params;
  const { status, title, assignedTo, dueDate } = req.body;
  try {
    const ref = db.collection('tasks').doc(taskId);
    const updates = {};
    if (status) updates.status = status;
    if (title) updates.title = title;
    if (assignedTo) updates.assignedTo = assignedTo;
    if (dueDate !== undefined) updates.dueDate = dueDate;
    await ref.update(updates);
    const updated = await ref.get();
    res.json({ success: true, data: updated.data() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update task' });
  }
};

/** Delete a task */
const deleteTask = async (req, res) => {
  const { taskId } = req.params;
  try {
    await db.collection('tasks').doc(taskId).delete();
    res.json({ success: true, message: 'Task deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete task' });
  }
};

module.exports = { createTask, getTasksByProject, updateTask, deleteTask };
