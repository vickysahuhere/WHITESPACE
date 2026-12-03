import React, { useState, useMemo } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useTasks } from '../../context/TaskContext';
import { Task, TaskColumn, TaskPriority } from '../../types';
import { TaskModal } from './TaskModal';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import {
  CheckSquare,
  Plus,
  Trash2,
  Edit3,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Calendar as CalendarIcon,
  Columns,
  ChevronLeft,
  ChevronRight,
  Clock
} from 'lucide-react';

interface KanbanViewProps {
  onDispatchTask?: (task: Task) => void;
}

const COLUMNS: { id: TaskColumn; title: string }[] = [
  { id: 'queued', title: 'To Do' },
  { id: 'active', title: 'In Progress' },
  { id: 'shipped', title: 'Completed' }
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const KanbanView: React.FC<KanbanViewProps> = ({ onDispatchTask }) => {
  const { activeSpace, activeMember, members } = useWorkspace();
  const { getTasksForSpace, moveTask, deleteTask } = useTasks();

  const [viewMode, setViewMode] = useState<'split' | 'board' | 'calendar'>('split');
  const [assigneeFilter, setAssigneeFilter] = useState<'all' | 'mine'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);
  const [targetColumn, setTargetColumn] = useState<TaskColumn>('queued');
  const [defaultDueDate, setDefaultDueDate] = useState<string>('');
  const [draggedOverCol, setDraggedOverCol] = useState<TaskColumn | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);
  const [calYear, setCalYear] = useState<number>(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState<number>(() => new Date().getMonth());
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);

  const rawSpaceTasks = getTasksForSpace(activeSpace.id);
  const spaceTasks = assigneeFilter === 'mine'
    ? rawSpaceTasks.filter(t => t.assignedTo === activeMember.id)
    : rawSpaceTasks;

  const handleOpenCreate = (col: TaskColumn, dueDateStr: string = '') => {
    setTaskToEdit(null);
    setTargetColumn(col);
    setDefaultDueDate(dueDateStr);
    setModalOpen(true);
  };

  const handleOpenEdit = (task: Task) => {
    setTaskToEdit(task);
    setDefaultDueDate('');
    setModalOpen(true);
  };

  const handleAskWhitty = (task: Task) => {
    if (task.column !== 'active') {
      moveTask(task.id, 'active');
    }
    if (onDispatchTask) {
      onDispatchTask(task);
    }
  };

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleDragOver = (e: React.DragEvent, colId: TaskColumn) => {
    e.preventDefault();
    if (draggedOverCol !== colId) {
      setDraggedOverCol(colId);
    }
  };

  const handleDrop = (e: React.DragEvent, colId: TaskColumn) => {
    e.preventDefault();
    setDraggedOverCol(null);
    const taskId = e.dataTransfer.getData('text/plain');
    if (taskId) {
      moveTask(taskId, colId);
    }
  };

  const getPriorityBadge = (p: TaskPriority) => {
    switch (p) {
      case 'P0':
        return <span className="px-2 py-0.5 bg-[#FF5A1F] text-[#FFFFFF] font-mono font-bold rounded-md text-[10px]">URGENT</span>;
      case 'P1':
        return <span className="px-2 py-0.5 bg-[#FFFFFF] text-[#050507] font-mono font-bold rounded-md text-[10px]">IMPORTANT</span>;
      case 'P2':
        return <span className="px-2 py-0.5 bg-[#16161B] text-[#8A8A98] font-mono font-bold border border-[#2D2D36] rounded-md text-[10px]">NORMAL</span>;
    }
  };

  const calendarDays = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

    const cells: Array<{ dateIso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ dateIso: null, dayNum: null });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const mStr = String(calMonth + 1).padStart(2, '0');
      const dStr = String(day).padStart(2, '0');
      cells.push({ dateIso: `${calYear}-${mStr}-${dStr}`, dayNum: day });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateIso: null, dayNum: null });
    }
    return cells;
  }, [calYear, calMonth]);

  const monthTitle = new Date(calYear, calMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });

  const handlePrevMonth = () => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear(calYear - 1);
    } else {
      setCalMonth(calMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear(calYear + 1);
    } else {
      setCalMonth(calMonth + 1);
    }
  };

  const selectedDateTasks = spaceTasks.filter(t => t.dueDate === selectedDateIso);

  return (
    <div className="flex-1 flex flex-col h-full bg-[#050507] text-[#FFFFFF] select-none overflow-hidden rounded-2xl border border-[#222229]">
      {/* 1. Clean Header Toolbar */}
      <div className="h-12 bg-[#0A0A0D] border-b border-[#222229] px-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckSquare size={16} className="text-[#FF5A1F] shrink-0" />
          <span className="text-sm font-display font-bold tracking-tight text-[#FFFFFF] truncate">
            Tasks &amp; Schedule
          </span>
          <span className="text-xs bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 px-2 py-0.5 rounded-full text-[#FF7847] font-mono font-bold shrink-0">
            {spaceTasks.length}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center bg-[#101014] border border-[#2D2D36] rounded-xl p-0.5 text-[11px]">
            <button
              onClick={() => setAssigneeFilter('all')}
              className={`px-2 py-1 rounded-lg font-semibold transition-colors ${
                assigneeFilter === 'all' ? 'bg-[#FF5A1F] text-[#050507]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setAssigneeFilter('mine')}
              className={`px-2 py-1 rounded-lg font-semibold transition-colors ${
                assigneeFilter === 'mine' ? 'bg-[#FF5A1F] text-[#050507]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'
              }`}
            >
              Mine
            </button>
          </div>

          <div className="flex items-center bg-[#101014] border border-[#2D2D36] rounded-xl p-0.5 text-xs">
            <button
              onClick={() => setViewMode('split')}
              className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 transition-colors ${
                viewMode === 'split' ? 'bg-[#FFFFFF] text-[#050507]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'
              }`}
            >
              <Columns size={12} />
              <span className="hidden sm:inline">Split</span>
            </button>
            <button
              onClick={() => setViewMode('board')}
              className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 transition-colors ${
                viewMode === 'board' ? 'bg-[#FFFFFF] text-[#050507]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'
              }`}
            >
              <CheckSquare size={12} />
              <span className="hidden sm:inline">Tasks</span>
            </button>
            <button
              onClick={() => setViewMode('calendar')}
              className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 transition-colors ${
                viewMode === 'calendar' ? 'bg-[#FFFFFF] text-[#050507]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'
              }`}
            >
              <CalendarIcon size={12} />
              <span className="hidden sm:inline">Calendar</span>
            </button>
          </div>

          <button
            onClick={() => handleOpenCreate('queued', selectedDateIso)}
            className="interactive-press px-3.5 py-1.5 bg-[#FF5A1F] text-[#FFFFFF] font-display font-bold text-xs rounded-xl hover:bg-[#FF7340] flex items-center gap-1.5 transition-all wc-orange-glow"
          >
            <Plus size={14} />
            <span>NEW TASK</span>
          </button>
        </div>
      </div>

      {/* 2. Main Split Content: Tasks Columns + Integrated Calendar */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {(viewMode === 'board' || viewMode === 'split') && (
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 md:grid-cols-3 gap-3 min-h-0 custom-scrollbar">
            {COLUMNS.map(col => {
              const colTasks = spaceTasks.filter(t => t.column === col.id);
              const isOver = draggedOverCol === col.id;

              return (
                <div
                  key={col.id}
                  onDragOver={e => handleDragOver(e, col.id)}
                  onDragLeave={() => setDraggedOverCol(null)}
                  onDrop={e => handleDrop(e, col.id)}
                  className={`flex flex-col bg-[#0A0A0D] border rounded-2xl transition-all overflow-hidden min-h-[240px] ${
                    isOver ? 'border-[#FF5A1F] bg-[#141418] ring-2 ring-[#FF5A1F]/25' : 'border-[#222229]'
                  }`}
                >
                  <div className="px-3.5 py-2.5 bg-[#101014] border-b border-[#222229] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${col.id === 'active' ? 'bg-[#FF5A1F]' : col.id === 'shipped' ? 'bg-[#FFFFFF]' : 'bg-[#6E6E7C]'}`} />
                      <span className="text-xs font-display font-bold text-[#FFFFFF] uppercase tracking-wider">
                        {col.title}
                      </span>
                      <span className="bg-[#16161B] border border-[#2D2D36] px-2 py-0.5 rounded-md text-[11px] text-[#D4D4DD] font-mono font-bold">
                        {colTasks.length}
                      </span>
                    </div>

                    <button
                      onClick={() => handleOpenCreate(col.id)}
                      title={`Add task to ${col.title}`}
                      className="interactive-press p-1 text-[#8A8A98] hover:text-[#FF5A1F] rounded-lg border border-transparent hover:border-[#2D2D36] hover:bg-[#16161B] transition-colors"
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5 custom-scrollbar">
                    {colTasks.length === 0 ? (
                      <div className="h-28 border border-dashed border-[#222229] rounded-xl flex flex-col items-center justify-center text-xs text-[#6E6E7C]">
                        <span>Empty</span>
                        <button
                          onClick={() => handleOpenCreate(col.id)}
                          className="mt-1 text-[#D4D4DD] hover:text-[#FF5A1F] font-medium transition-colors"
                        >
                          + Add Task
                        </button>
                      </div>
                    ) : (
                      colTasks.map(task => {
                        const assignee = members.find(m => m.id === task.assignedTo);

                        return (
                          <div
                            key={task.id}
                            draggable
                            onDragStart={e => handleDragStart(e, task.id)}
                            {...cursorSpotlightProps}
                            className="cursor-spotlight bg-[#111116] border border-[#26262F] hover:border-[#FF5A1F]/50 rounded-2xl p-3 flex flex-col gap-2 transition-all cursor-grab active:cursor-grabbing group hover:bg-[#16161B] wc-top-sheen"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => moveTask(task.id, task.column === 'shipped' ? 'queued' : 'shipped')}
                                  title={task.column === 'shipped' ? 'Reopen task to To Do' : 'Mark Completed'}
                                  className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors shrink-0 ${
                                    task.column === 'shipped'
                                      ? 'bg-[#FF5A1F] border-[#FF7847] text-[#050507]'
                                      : 'bg-[#0A0A0D] border-[#343440] text-[#6E6E7C] hover:border-[#FF5A1F] hover:text-[#FF5A1F]'
                                  }`}
                                >
                                  <CheckCircle2 size={12} />
                                </button>
                                {getPriorityBadge(task.priority)}
                                {assignee && (
                                  <span
                                    title={`Assigned to ${assignee.name}`}
                                    className="bg-[#1A1A22] border border-[#2D2D36] text-[10px] px-1.5 py-0.5 rounded-md text-[#FFFFFF] font-mono font-bold"
                                  >
                                    {assignee.badge}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                                {col.id !== 'queued' && (
                                  <button
                                    onClick={() => moveTask(task.id, col.id === 'shipped' ? 'active' : 'queued')}
                                    title="Move Back"
                                    className="p-1 rounded-md text-[#8A8A98] hover:text-[#FFFFFF] hover:bg-[#1E1E25]"
                                  >
                                    <ArrowLeft size={12} />
                                  </button>
                                )}
                                {col.id !== 'shipped' && (
                                  <button
                                    onClick={() => moveTask(task.id, col.id === 'queued' ? 'active' : 'shipped')}
                                    title="Move Forward"
                                    className="p-1 rounded-md text-[#8A8A98] hover:text-[#FF5A1F] hover:bg-[#1E1E25]"
                                  >
                                    <ArrowRight size={12} />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="text-[13px] font-display font-bold text-[#FFFFFF] leading-snug tracking-tight">
                              {task.title}
                            </div>

                            {task.spec && (
                              <p className="text-xs font-sans text-[#8A8A98] line-clamp-2 leading-relaxed">
                                {task.spec}
                              </p>
                            )}

                            {task.dueDate && (
                              <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#D4D4DD] bg-[#0A0A0D] border border-[#222229] rounded-lg px-2 py-1 w-fit">
                                <CalendarIcon size={11} className="text-[#FF5A1F]" />
                                <span>{task.dueDate}</span>
                                {task.dueTime && (
                                  <>
                                    <Clock size={10} className="text-[#6E6E7C] ml-0.5" />
                                    <span>{task.dueTime}</span>
                                  </>
                                )}
                              </div>
                            )}

                            <div className="pt-2 border-t border-[#222229] flex items-center justify-between gap-2">
                              {col.id !== 'shipped' ? (
                                <button
                                  onClick={() => handleAskWhitty(task)}
                                  title="Ask Whitty AI to help solve or plan this task"
                                  className="interactive-press px-2.5 py-1 bg-[#FFFFFF] hover:bg-[#FF5A1F] hover:text-[#FFFFFF] text-[#050507] font-display font-bold text-[11px] rounded-lg flex items-center gap-1 transition-all"
                                >
                                  <Sparkles size={11} />
                                  <span>Ask Whitty</span>
                                </button>
                              ) : (
                                <div className="flex items-center gap-1 text-xs text-[#FF5A1F] font-display font-bold">
                                  <CheckCircle2 size={13} />
                                  <span>Done</span>
                                </div>
                              )}

                              <div className="flex items-center gap-0.5">
                                <button
                                  onClick={() => handleOpenEdit(task)}
                                  title="Edit Task"
                                  className="p-1.5 text-[#8A8A98] hover:text-[#FFFFFF] rounded-md hover:bg-[#1E1E25] transition-colors"
                                >
                                  <Edit3 size={12} />
                                </button>
                                <button
                                  onClick={() => deleteTask(task.id)}
                                  title="Delete Task"
                                  className="p-1.5 text-[#8A8A98] hover:text-red-400 rounded-md hover:bg-[#1E1E25] transition-colors"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Integrated Calendar Panel */}
        {(viewMode === 'calendar' || viewMode === 'split') && (
          <div
            className={`${
              viewMode === 'split'
                ? 'lg:w-[340px] xl:w-[380px] border-t lg:border-t-0 lg:border-l border-[#222229]'
                : 'flex-1'
            } bg-[#0A0A0D] flex flex-col min-h-0 overflow-hidden shrink-0`}
          >
            <div className="p-3 bg-[#101014] border-b border-[#222229] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <CalendarIcon size={14} className="text-[#FF5A1F]" />
                <span className="text-xs font-display font-bold text-[#FFFFFF]">{monthTitle}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    const now = new Date();
                    setCalYear(now.getFullYear());
                    setCalMonth(now.getMonth());
                    setSelectedDateIso(todayIso);
                  }}
                  className="interactive-press px-2 py-1 rounded-lg bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] hover:border-[#FF5A1F] text-[10px] font-mono font-bold text-[#D4D4DD] hover:text-[#FFFFFF]"
                >
                  Today
                </button>
                <button
                  onClick={handlePrevMonth}
                  className="interactive-press p-1 rounded-lg bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] text-[#D4D4DD] hover:text-[#FFFFFF]"
                >
                  <ChevronLeft size={13} />
                </button>
                <button
                  onClick={handleNextMonth}
                  className="interactive-press p-1 rounded-lg bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] text-[#D4D4DD] hover:text-[#FFFFFF]"
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>

            <div className="p-3 flex-1 overflow-y-auto custom-scrollbar space-y-3">
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-mono font-bold text-[#6E6E7C] uppercase">
                {WEEKDAYS.map(w => (
                  <div key={w} className="py-1">{w}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {calendarDays.map((cell, idx) => {
                  if (!cell.dateIso || cell.dayNum === null) {
                    return <div key={`empty-${idx}`} className="min-h-[52px] rounded-xl bg-[#070709]/60" />;
                  }

                  const dayTasks = spaceTasks.filter(t => t.dueDate === cell.dateIso);
                  const isToday = cell.dateIso === todayIso;
                  const isSelected = cell.dateIso === selectedDateIso;

                  return (
                    <div
                      key={cell.dateIso}
                      onClick={() => setSelectedDateIso(cell.dateIso!)}
                      {...cursorSpotlightProps}
                      className={`cursor-spotlight group min-h-[54px] rounded-xl border p-1.5 cursor-pointer flex flex-col justify-between transition-all ${
                        isSelected
                          ? 'bg-[#16161B] border-[#FFFFFF]'
                          : isToday
                          ? 'bg-[#FF5A1F]/12 border-[#FF5A1F]/65'
                          : 'bg-[#101014] border-[#222229] hover:border-[#FF5A1F]/45'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-[11px] font-mono font-bold ${
                          isToday ? 'text-[#FF5A1F]' : isSelected ? 'text-[#FFFFFF]' : 'text-[#D4D4DD]'
                        }`}>
                          {cell.dayNum}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenCreate('queued', cell.dateIso!);
                          }}
                          title={`Schedule task for ${cell.dateIso}`}
                          className="opacity-0 group-hover:opacity-100 text-[#8A8A98] hover:text-[#FF5A1F] transition-opacity"
                        >
                          <Plus size={11} />
                        </button>
                      </div>

                      {dayTasks.length > 0 && (
                        <div className="space-y-0.5 mt-1">
                          {dayTasks.slice(0, viewMode === 'calendar' ? 3 : 2).map(t => (
                            <div
                              key={t.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenEdit(t);
                              }}
                              title={`${t.title}${t.dueTime ? ` (${t.dueTime})` : ''}`}
                              className={`px-1 py-0.5 rounded text-[9px] truncate font-medium ${
                                t.column === 'shipped'
                                  ? 'bg-[#16161B] text-[#6E6E7C] line-through'
                                  : t.priority === 'P0'
                                  ? 'bg-[#FF5A1F] text-[#FFFFFF] font-bold'
                                  : 'bg-[#16161B] text-[#E4E4E7] border border-[#222229]'
                              }`}
                            >
                              {t.title}
                            </div>
                          ))}
                          {dayTasks.length > (viewMode === 'calendar' ? 3 : 2) && (
                            <div className="text-[9px] text-[#FF7847] font-mono px-1">
                              +{dayTasks.length - (viewMode === 'calendar' ? 3 : 2)}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Selected Day Agenda */}
              <div className="bg-[#101014] border border-[#222229] wc-top-sheen rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-display font-bold text-[#FFFFFF]">
                    {selectedDateIso}
                  </span>
                  <button
                    onClick={() => handleOpenCreate('queued', selectedDateIso)}
                    className="interactive-press px-2 py-1 rounded-lg bg-[#FF5A1F] text-[#FFFFFF] text-[10px] font-bold flex items-center gap-1"
                  >
                    <Plus size={11} /> Add
                  </button>
                </div>

                {selectedDateTasks.length === 0 ? (
                  <div className="text-[11px] text-[#6E6E7C] py-1">
                    No tasks scheduled.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {selectedDateTasks.map(t => (
                      <div
                        key={t.id}
                        onClick={() => handleOpenEdit(t)}
                        {...cursorSpotlightProps}
                        className="cursor-spotlight p-2 rounded-xl bg-[#16161B] border border-[#2D2D36] hover:border-[#FF5A1F] cursor-pointer flex items-center justify-between gap-2 text-xs transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#FFFFFF] truncate">{t.title}</div>
                          <div className="text-[10px] text-[#8A8A98]">
                            {t.column === 'queued' ? 'To Do' : t.column === 'active' ? 'In Progress' : 'Completed'}
                            {t.dueTime ? ` · ${t.dueTime}` : ''}
                          </div>
                        </div>
                        {getPriorityBadge(t.priority)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <TaskModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        taskToEdit={taskToEdit}
        defaultColumn={targetColumn}
        defaultDueDate={defaultDueDate}
      />
    </div>
  );
};
