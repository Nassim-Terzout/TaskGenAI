'use client';

import { useState } from 'react';

type TaskRow = {
  id: number;
  task: string;
  summary: string;
  deadline: string;
};

type SavedPage = {
  id: number;
  title: string;
  tasks: TaskRow[];
};

export default function Home() {
  const [objective, setObjective] = useState('');
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedPages, setSavedPages] = useState<SavedPage[]>([]);
  const [activePageId, setActivePageId] = useState<number | null>(null);

  const handleGenerate = async () => {
    if (!objective.trim()) {
      setError('Please enter an objective');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/generateTasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ objective }),
      });

      const data = await response.json();

      if (!data?.tasks || !Array.isArray(data.tasks)) {
        throw new Error('Invalid response from API');
      }

      const tasksWithId = data.tasks.map((task: any, idx: number) => ({
        id: idx + 1,
        task: task.task,
        summary: task.summary,
        deadline: task.deadline,
      }));

      setTasks(tasksWithId);
      setActivePageId(null); // Clear active page because we just generated new tasks
    } catch (err: any) {
      setError(err.message || 'Error generating tasks');
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSavePage = () => {
    if (!objective.trim() || tasks.length === 0) return;
    const newPage: SavedPage = {
      id: Date.now(),
      title: objective.length > 30 ? objective.slice(0, 30) + '...' : objective,
      tasks,
    };
    setSavedPages(prev => [newPage, ...prev]);
    setActivePageId(newPage.id);
    setObjective('');
    setTasks([]);
  };

  const handleDeletePage = (id: number) => {
    setSavedPages(prev => prev.filter(page => page.id !== id));
    if (activePageId === id) {
      setActivePageId(null);
      setTasks([]);
      setObjective('');
    }
  };

  const handleSelectPage = (id: number) => {
    const page = savedPages.find(p => p.id === id);
    if (!page) return;
    setActivePageId(id);
    setTasks(page.tasks);
    setObjective(page.title);
  };

  return (
    <div className="flex min-h-screen bg-[#0a0a0a] text-gray-100 font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-[#111] border-r border-gray-800 p-4 flex flex-col">
        <h2 className="text-xl font-bold mb-4 text-cyan-400">Saved Pages</h2>
        <div className="flex-grow overflow-y-auto">
          {savedPages.length === 0 && <p className="text-gray-500">No saved pages yet.</p>}
          <ul>
            {savedPages.map(page => (
              <li
                key={page.id}
                className={`flex justify-between items-center p-2 rounded cursor-pointer select-none
                  ${activePageId === page.id ? 'bg-cyan-700' : 'hover:bg-cyan-900'}`}
                onClick={() => handleSelectPage(page.id)}
              >
                <span className="truncate max-w-[12rem]">{page.title}</span>
                <button
                  onClick={e => {
                    e.stopPropagation();
                    handleDeletePage(page.id);
                  }}
                  className="text-red-500 hover:text-red-700 font-bold ml-2"
                  aria-label={`Delete saved page ${page.title}`}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>

        <button
          onClick={handleSavePage}
          disabled={tasks.length === 0 || !objective.trim()}
          className="mt-4 bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-2 rounded font-semibold"
        >
          Save Current Steps
        </button>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-8 max-w-5xl mx-auto">
        <h1 className="text-4xl font-bold text-center mb-4 drop-shadow-lg">
          <span className="text-cyan-400">Objective to Task List</span>
        </h1>

        <div className="max-w-3xl mx-auto mb-6">
          <textarea
            className="w-full p-3 rounded bg-[#111] text-gray-100 border border-gray-700 resize-none focus:outline-none focus:ring-2 focus:ring-cyan-400"
            rows={3}
            placeholder="Enter your objective..."
            value={objective}
            onChange={e => setObjective(e.target.value)}
            spellCheck={false}
          />
          {error && <p className="text-red-500 mt-2">{error}</p>}

          <div className="flex justify-center mt-4">
            <button
              onClick={handleGenerate}
              disabled={loading}
              className="bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-2 rounded font-semibold"
            >
              {loading ? 'Generating...' : 'Generate Tasks'}
            </button>
          </div>
        </div>

        {tasks.length > 0 && (
          <div className="overflow-x-auto max-w-3xl mx-auto">
            <table className="table-fixed w-full border border-gray-700 bg-[#1a1a1a] rounded-md shadow-md">
              <thead>
                <tr className="bg-[#222] text-left text-gray-200 uppercase tracking-wide select-none">
                  <th className="px-4 py-3 border border-gray-600 w-1/3">Task</th>
                  <th className="px-4 py-3 border border-gray-600 w-1/3">Summary of Task</th>
                  <th className="px-4 py-3 border border-gray-600 w-1/3">Deadline</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map(({ id, task, summary, deadline }) => (
                  <tr key={id} className="even:bg-[#2a2a2a] odd:bg-[#1f1f1f]">
                    <td className="border border-gray-600 px-3 py-2 align-top whitespace-pre-wrap text-gray-100">
                      {task}
                    </td>
                    <td className="border border-gray-600 px-3 py-2 align-top whitespace-pre-wrap text-gray-100">
                      {summary}
                    </td>
                    <td className="border border-gray-600 px-3 py-2 align-top whitespace-pre-wrap text-gray-100">
                      {deadline}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}





