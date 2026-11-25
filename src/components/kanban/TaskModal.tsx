import React, { useState, useEffect } from 'react';
import { Task, TaskPriority, TaskColumn } from '../../types';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useTasks } from '../../context/TaskContext';
import { X, CheckSquare, Calendar } from 'lucide-react';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  taskToEdit?: Task | null;
  defaultColumn?: TaskColumn;
  defaultDueDate?: string;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  taskToEdit,
  defaultColumn = 'queued',
  defaultDueDate = ''
}) => {
  const { activeSpace, members } = useWorkspace();
  const { createTask, updateTask } = useTasks();

  const [title, setTitle] = useState('');
  const [spec, setSpec] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('P1');
  const [column, setColumn] = useState<TaskColumn>(defaultColumn);
  const [assignedTo, setAssignedTo] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>('');
  const [dueTime, setDueTime] = useState<string>('');

  useEffect(() => {
    if (taskToEdit) {
      setTitle(taskToEdit.title);
      setSpec(taskToEdit.spec);
      setPriority(taskToEdit.priority);
      setColumn(taskToEdit.column);
      setAssignedTo(taskToEdit.assignedTo || '');
      setDueDate(taskToEdit.dueDate || '');
      setDueTime(taskToEdit.dueTime || '');
    } else {
      setTitle('');
      setSpec('');
      setPriority('P1');
      setColumn(defaultColumn);
      setAssignedTo(members[0]?.id || '');
      setDueDate(defaultDueDate || '');
      setDueTime('');
    }
  }, [taskToEdit, defaultColumn, defaultDueDate, members, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (taskToEdit) {
      updateTask(taskToEdit.id, {
        title: title.trim(),
        spec: spec.trim(),
        priority,
        column,
        assignedTo: assignedTo || undefined,
        dueDate: dueDate || undefined,
        dueTime: dueTime || undefined
      });
    } else {
      const created = createTask(
        activeSpace.id,
        title.trim(),
        spec.trim(),
        priority,
        assignedTo || undefined,
        dueDate || undefined,
        dueTime || undefined
      );
      if (column !== 'queued') {
        updateTask(created.id, { column });
      }
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-[#050507]/85 backdrop-blur-md flex items-center justify-center z-50 p-4 font-mono select-none animate-fade-in">
      <div className="w-full max-w-lg bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl p-6 shadow-2xl flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#222229]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 flex items-center justify-center text-[#FF5A1F]">
              <CheckSquare size={15} />
            </div>
            <span className="text-xs font-bold tracking-wider text-[#FFFFFF] uppercase">
              {taskToEdit ? 'Edit Task' : 'New Task'} // {activeSpace.name.toUpperCase()}
            </span>
          </div>
          <button onClick={onClose} className="text-[#8A8A98] hover:text-[#FFFFFF] p-1.5 rounded-xl hover:bg-[#1E1E25] transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-[#A8A8B4] uppercase tracking-wider">
              What needs to be taken care of?
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Finish team presentation slides..."
              className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] px-3 py-2 rounded-xl text-xs text-[#FFFFFF] outline-none transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-[#A8A8B4] uppercase tracking-wider">
                Priority
              </label>
              <select
                value={priority}
                onChange={e => setPriority(e.target.value as TaskPriority)}
                className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] px-3 py-2 rounded-xl text-xs text-[#FFFFFF] outline-none transition-colors"
              >
                <option value="P0">Urgent</option>
                <option value="P1">Important</option>
                <option value="P2">Normal</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-[#A8A8B4] uppercase tracking-wider">
                Status
              </label>
              <select
                value={column}
                onChange={e => setColumn(e.target.value as TaskColumn)}
                className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] px-3 py-2 rounded-xl text-xs text-[#FFFFFF] outline-none transition-colors"
              >
                <option value="queued">To Do</option>
                <option value="active">In Progress</option>
                <option value="shipped">Completed</option>
              </select>
            </div>
          </div>

          {/* Calendar Due Date & Time */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-[#A8A8B4] uppercase tracking-wider flex items-center gap-1">
                <Calendar size={11} className="text-[#FF5A1F]" />
                <span>Due Date</span>
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] px-3 py-2 rounded-xl text-xs text-[#FFFFFF] outline-none transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-[#A8A8B4] uppercase tracking-wider">
                Time (Optional)
              </label>
              <input
                type="time"
                value={dueTime}
                onChange={e => setDueTime(e.target.value)}
                className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] px-3 py-2 rounded-xl text-xs text-[#FFFFFF] outline-none transition-colors"
              />
            </div>
          </div>

          {/* Assignee */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-[#A8A8B4] uppercase tracking-wider">
              Assigned To
            </label>
            <select
              value={assignedTo}
              onChange={e => setAssignedTo(e.target.value)}
              className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] px-3 py-2 rounded-xl text-xs text-[#FFFFFF] outline-none transition-colors"
            >
              <option value="">-- Unassigned --</option>
              {members.map(m => (
                <option key={m.id} value={m.id}>
                  [{m.badge}] {m.name}
                </option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-[#A8A8B4] uppercase tracking-wider">
              Task Notes & Details
            </label>
            <textarea
              rows={3}
              value={spec}
              onChange={e => setSpec(e.target.value)}
              placeholder="Steps, acceptance notes, or details for Whitty AI..."
              className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] p-3 rounded-xl text-xs text-[#FFFFFF] font-mono outline-none resize-none transition-colors"
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-3 border-t border-[#222229] mt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-[#2D2D36] rounded-xl hover:bg-[#1E1E25] text-[#8A8A98] hover:text-[#FFFFFF] text-xs font-semibold transition-colors"
            >
              CANCEL
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs rounded-xl border border-[#FF7847] hover:bg-[#FF7340] transition-colors wc-orange-glow"
            >
              {taskToEdit ? 'SAVE TASK' : 'CREATE TASK'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
