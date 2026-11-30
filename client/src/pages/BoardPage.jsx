import Navbar from '../components/Navbar';
import { useAuth } from '../hooks/useAuth';

const COLUMNS = ['Saved', 'Applied', 'OA', 'Interview', 'Offer', 'Rejected'];

export default function BoardPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold text-white">Application Board</h1>
            <p className="text-sm text-slate-400">
              Signed in as {user?.name}. Drag-and-drop Kanban cards arrive in Step 7.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {COLUMNS.map((status) => (
            <section
              key={status}
              className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-200">{status}</h2>
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">
                  0
                </span>
              </div>
              <p className="mt-4 text-xs text-slate-500">No applications yet.</p>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
