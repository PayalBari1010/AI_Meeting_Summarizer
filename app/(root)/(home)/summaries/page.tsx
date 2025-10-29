import Link from 'next/link';

async function fetchSummaries() {
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000';
  try {
    const res = await fetch(`${backendUrl}/summaries`, { next: { revalidate: 5 } });
    if (!res.ok) return [] as any[];
    const json = await res.json();
    return json.items || [];
  } catch {
    return [] as any[];
  }
}

const SummariesPage = async () => {
  const summaries = await fetchSummaries();
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000';
  
  return (
    <section className="flex size-full flex-col gap-10 text-white">
      <h1 className="text-3xl font-bold">AI Meeting Summaries</h1>

      <div className="space-y-3">
        <h2 className="text-xl font-semibold">Recent Summaries</h2>
        {summaries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-4 rounded-full bg-dark-1 p-4">
              <svg className="size-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="text-gray-300">No summaries yet.</p>
            <p className="text-sm text-gray-400">Record a meeting to generate AI summaries and transcripts.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {summaries.map((s: any) => (
              <div key={s.id} className="rounded-lg bg-dark-1 p-4 transition-colors hover:bg-dark-2">
                <div className="mb-3">
                  <h3 className="mb-1 text-lg font-semibold">{s.title}</h3>
                  <p className="text-xs text-gray-400">{new Date(s.created_at).toLocaleString()}</p>
                </div>
                <div className="flex gap-2">
                  <Link 
                    href={`${backendUrl}${s.pdf_url}`}
                    target="_blank"
                    className="flex-1 rounded bg-blue-600 px-3 py-2 text-center text-sm text-white transition-colors hover:bg-blue-700"
                  >
                    View PDF
                  </Link>
                  <Link 
                    href={`/summaries/${s.id}`}
                    className="flex-1 rounded bg-green-600 px-3 py-2 text-center text-sm text-white transition-colors hover:bg-green-700"
                  >
                    View Details
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default SummariesPage;
