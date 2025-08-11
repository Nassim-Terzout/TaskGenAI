'use client';

import { useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';

type Task = {
  id: number;
  task: string;
  summary: string;
  deadline: string;
};

type SavedPage = {
  id: number;
  title: string;
  tasks: Task[];
  dateIssued: string;
  hardDeadline?: string;
  detail?: string;
};

export default function Home() {
  const [objective, setObjective] = useState('');
  const [hardDeadline, setHardDeadline] = useState(() => {
    // default to 2 weeks from today as ISO date string
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [detail, setDetail] = useState<'broad' | 'mild' | 'heavy'>('mild');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [savedPages, setSavedPages] = useState<SavedPage[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem('savedPages');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [activePageId, setActivePageId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (savedPages.length > 0) {
      localStorage.setItem('savedPages', JSON.stringify(savedPages));
    } else {
      localStorage.removeItem('savedPages');
    }
  }, [savedPages]);

  const handleGenerate = async () => {
    if (!objective.trim()) {
      setError('Please enter an objective.');
      return;
    }
    if (!hardDeadline) {
      setError('Please enter a hard deadline.');
      return;
    }
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/generateTasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ objective, hardDeadline, detail }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to generate tasks');
      }

      if (!Array.isArray(data.tasks)) {
        throw new Error('Invalid tasks data');
      }

      const tasksWithIds: Task[] = data.tasks.map((t: any, i: number) => ({
        id: i + 1,
        task: t.task,
        summary: t.summary,
        deadline: t.deadline,
      }));

      setTasks(tasksWithIds);
      setLoading(false);
      setActivePageId(null);
    } catch (err: any) {
      setError(err.message || 'Error generating tasks');
      setLoading(false);
    }
  };

  const handleSavePage = () => {
    if (!objective.trim()) {
      setError('Please enter an objective before saving.');
      return;
    }
    if (tasks.length === 0) {
      setError('No tasks to save.');
      return;
    }

    const newPage: SavedPage = {
      id: Date.now(),
      title: objective.length > 30 ? objective.slice(0, 30) + '...' : objective,
      tasks,
      dateIssued: new Date().toISOString(),
      hardDeadline,
      detail,
    };

    setSavedPages((prev) => [newPage, ...prev]);
    setActivePageId(newPage.id);
    setError(null);
  };

  const handleLoadPage = (id: number) => {
    const page = savedPages.find((p) => p.id === id);
    if (!page) return;
    setActivePageId(id);
    setObjective(page.title);
    setTasks(page.tasks);
    if (page.hardDeadline) setHardDeadline(page.hardDeadline);
    if (page.detail) setDetail(page.detail as 'broad' | 'mild' | 'heavy');
    setError(null);
  };

  const handleDeletePage = (id: number) => {
    setSavedPages((prev) => prev.filter((p) => p.id !== id));
    if (activePageId === id) {
      setActivePageId(null);
      setObjective('');
      setTasks([]);
      setHardDeadline(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
      setDetail('mild');
    }
  };

  return (
    <div className="flex min-h-screen bg-[#0a0a0a] text-gray-100 font-sans">
      {/* Sidebar */}
      <aside className="w-72 bg-[#111] p-4 overflow-y-auto border-r border-gray-700">
        <h2 className="text-xl font-bold mb-4">Saved Pages</h2>
        {savedPages.length === 0 && (
          <p className="text-gray-400 italic">No saved pages yet.</p>
        )}
        <ul>
          {savedPages.map((page) => (
            <li
              key={page.id}
              className={`flex justify-between items-center mb-2 p-2 rounded cursor-pointer ${
                activePageId === page.id
                  ? 'bg-cyan-600 text-white'
                  : 'hover:bg-cyan-700 text-gray-300'
              }`}
              onClick={() => handleLoadPage(page.id)}
            >
              <div>
                <p className="truncate max-w-[180px] font-semibold">{page.title}</p>
                <p className="text-xs text-gray-400">
                  Generated:{' '}
                  {format(parseISO(page.dateIssued), 'EEEE MMMM do yyyy')}
                </p>
                <p className="text-xs text-gray-400">
                  Hard deadline:{' '}
                  {page.hardDeadline
                    ? format(parseISO(page.hardDeadline), 'MMMM do yyyy')
                    : 'N/A'}
                </p>
                <p className="text-xs text-gray-400 capitalize">
                  Detail level: {page.detail ?? 'mild'}
                </p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeletePage(page.id);
                }}
                className="text-red-500 hover:text-red-700 font-bold"
                aria-label="Delete saved page"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-8">
        <h1 className="text-4xl font-bold text-center mb-6 drop-shadow-lg">
          <span className="text-grey-400">Objective to Task Generator</span>
        </h1>

        <div className="mb-4 flex flex-col sm:flex-row gap-4 justify-center">
          <textarea
            rows={3}
            className="flex-1 bg-[#111] text-gray-100 border border-gray-600 rounded p-3 resize-none placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
            placeholder="Enter your objective here..."
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            spellCheck={false}
            disabled={loading}
          />
          <div className="flex flex-col gap-3 w-48">
            <label className="font-semibold" htmlFor="hardDeadline">
              Hard Deadline
            </label>
            <input
              type="date"
              id="hardDeadline"
              value={hardDeadline}
              onChange={(e) => setHardDeadline(e.target.value)}
              className="bg-[#111] border border-gray-600 rounded p-2 text-gray-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
              disabled={loading}
            />

            <label className="font-semibold" htmlFor="detail">
              Detail Level
            </label>
            <select
              id="detail"
              value={detail}
              onChange={(e) =>
                setDetail(e.target.value as 'broad' | 'mild' | 'heavy')
              }
              className="bg-[#111] border border-gray-600 rounded p-2 text-gray-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
              disabled={loading}
            >
              <option value="broad">Broad (few steps)</option>
              <option value="mild">Mild (moderate steps)</option>
              <option value="heavy">Heavy (detailed steps)</option>
            </select>
          </div>
        </div>

        <div className="flex gap-4 mb-6 justify-center">
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700 px-6 py-3 rounded text-white font-semibold disabled:opacity-50 transition"
          >
            {loading ? 'Generating...' : 'Generate Tasks'}
          </button>
          <button
            onClick={handleSavePage}
            disabled={loading || tasks.length === 0}
            className="bg-green-600 hover:bg-green-700 px-6 py-3 rounded text-white font-semibold disabled:opacity-50 transition"
          >
            Save Page
          </button>
        </div>

        {error && (
          <p className="text-red-500 font-mono text-center mb-4">{error}</p>
        )}

        {tasks.length > 0 && (
          <div className="overflow-x-auto">
            <table className="table-fixed w-full border border-gray-700 bg-[#1a1a1a] rounded-md shadow-md">
              <thead>
                <tr className="bg-[#222] text-left text-gray-200 uppercase tracking-wide select-none">
                  <th className="px-4 py-3 border border-gray-600 w-1/3">Task</th>
                  <th className="px-4 py-3 border border-gray-600 w-1/2">Summary</th>
                  <th className="px-4 py-3 border border-gray-600 w-1/5">Deadline</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => {
                  let formattedDeadline = task.deadline;
                  try {
                    formattedDeadline = format(
                      parseISO(task.deadline),
                      'EEEE MMMM do yyyy'
                    );
                  } catch {}
                  return (
                    <tr
                      key={task.id}
                      className="even:bg-[#2a2a2a] odd:bg-[#1f1f1f] text-gray-100"
                    >
                      <td className="border border-gray-600 px-3 py-2 align-top">
                        {task.task}
                      </td>
                      <td className="border border-gray-600 px-3 py-2 align-top whitespace-pre-wrap">
                        {task.summary}
                      </td>
                      <td className="border border-gray-600 px-3 py-2 align-top">
                        {formattedDeadline}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
