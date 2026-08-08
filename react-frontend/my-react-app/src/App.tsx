import React, { useState, useEffect } from "react";

const API_BASE = "http://127.0.0.1:8000";

interface TaskItem {
  id: string;
  fileName: string;
  status: "PENDING" | "STARTED" | "SUCCESS" | "FAILED";
  downloadUrl: string | null;
  uploadedAt: string;
}

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [watermarkText, setWatermarkText] = useState("CONFIDENTIAL");
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  // Handle PDF Upload
  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return alert("Please select a PDF file!");

    const formData = new FormData();
    formData.append("file", file);
    formData.append("watermark_text", watermarkText);

    setIsUploading(true);
    try {
      const res = await fetch(`${API_BASE}/upload-watermark/`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Upload failed");

      const newTask: TaskItem = {
        id: data.task_id,
        fileName: file.name,
        status: "PENDING",
        downloadUrl: null,
        uploadedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setTasks((prev) => [newTask, ...prev]);
      setFile(null);
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    } finally {
      setIsUploading(false);
    }
  };

  // Poll status for all active tasks every 2 seconds
  useEffect(() => {
    const interval = setInterval(async () => {
      const pendingTasks = tasks.filter(
        (t) => t.status === "PENDING" || t.status === "STARTED"
      );

      if (pendingTasks.length === 0) return;

      for (const task of pendingTasks) {
        try {
          const res = await fetch(`${API_BASE}/tasks/${task.id}`);
          const data = await res.json();

          if (data.status === "SUCCESS") {
            setTasks((prev) =>
              prev.map((t) =>
                t.id === task.id
                  ? {
                      ...t,
                      status: "SUCCESS",
                      downloadUrl: `${API_BASE}${data.download_url}`,
                    }
                  : t
              )
            );
          } else if (data.status === "FAILURE") {
            setTasks((prev) =>
              prev.map((t) =>
                t.id === task.id ? { ...t, status: "FAILED" } : t
              )
            );
          }
        } catch (err) {
          console.error("Polling error:", err);
        }
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [tasks]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-8 font-sans selection:bg-indigo-500 selection:text-white">
      <div className="max-w-5xl mx-auto space-y-10">
        
        {/* Header Section */}
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              PDF Watermarker
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Distributed Task Queue built with FastAPI, RabbitMQ & Celery
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-400 bg-emerald-950/50 border border-emerald-800/60 px-3 py-1.5 rounded-full w-fit">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
            System Operational
          </div>
        </header>

        {/* Upload Card */}
        <div className="bg-slate-900/80 backdrop-blur border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xl space-y-6">
          <h2 className="text-lg font-semibold text-slate-200">Upload New Document</h2>

          <form onSubmit={handleUpload} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Custom File Upload Box */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Select Document (.PDF)
                </label>
                <div className="relative border-2 border-dashed border-slate-700 hover:border-indigo-500 rounded-xl p-4 transition-colors text-center bg-slate-950/40 group">
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-300 group-hover:text-indigo-400 transition-colors">
                      {file ? file.name : "Click or drag & drop PDF here"}
                    </p>
                    <p className="text-xs text-slate-500">Maximum file size: 5 MB</p>
                  </div>
                </div>
              </div>

              {/* Watermark Input */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Watermark Text
                </label>
                <input
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  placeholder="e.g. CONFIDENTIAL"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition"
                />
              </div>

            </div>

            <button
              type="submit"
              disabled={isUploading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-600 font-semibold py-3 px-6 rounded-xl shadow-lg shadow-indigo-600/20 hover:shadow-indigo-500/30 transition-all duration-200 flex items-center justify-center gap-2"
            >
              {isUploading ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Dispatching to Queue...</span>
                </>
              ) : (
                <span>Submit Job to Queue</span>
              )}
            </button>
          </form>
        </div>

        {/* Processing Jobs Table */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-200">Processing Tasks</h2>
            <span className="text-xs text-slate-500">Auto-polling every 2s</span>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800 text-xs font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">File</th>
                    <th className="px-6 py-4">Task ID</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {tasks.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-slate-500">
                        <p className="text-base font-medium">No active tasks</p>
                        <p className="text-xs text-slate-600 mt-1">Upload a PDF above to observe Celery background processing.</p>
                      </td>
                    </tr>
                  ) : (
                    tasks.map((task) => (
                      <tr key={task.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-medium text-slate-200">{task.fileName}</p>
                          <p className="text-xs text-slate-500">{task.uploadedAt}</p>
                        </td>
                        <td className="px-6 py-4">
                          <code className="bg-slate-950 px-2.5 py-1 rounded-md text-xs font-mono text-indigo-300 border border-slate-800">
                            {task.id.slice(0, 8)}...{task.id.slice(-4)}
                          </code>
                        </td>
                        <td className="px-6 py-4">
                          {task.status === "PENDING" && (
                            <span className="inline-flex items-center gap-1.5 bg-amber-500/10 text-amber-400 border border-amber-500/20 px-3 py-1 rounded-full text-xs font-medium">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                              In Queue
                            </span>
                          )}
                          {task.status === "SUCCESS" && (
                            <span className="inline-flex items-center gap-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1 rounded-full text-xs font-medium">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                              Completed
                            </span>
                          )}
                          {task.status === "FAILED" && (
                            <span className="inline-flex items-center gap-1.5 bg-rose-500/10 text-rose-400 border border-rose-500/20 px-3 py-1 rounded-full text-xs font-medium">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
                              Failed
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right">
                          {task.downloadUrl ? (
                            <a
                              href={task.downloadUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-md shadow-emerald-600/20 transition-all"
                            >
                              Download
                            </a>
                          ) : (
                            <span className="text-slate-600 text-xs font-mono">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}