import { notFound } from 'next/navigation';

async function fetchSummary(id: string) {
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000';
  try {
    const res = await fetch(`${backendUrl}/summaries/${id}`, { next: { revalidate: 5 } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

type Props = {
  params: { id: string };
};

const SummaryDetailPage = async ({ params }: Props) => {
  const summary = await fetchSummary(params.id);
  
  if (!summary) {
    notFound();
  }

  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000';

  return (
    <section className="flex size-full flex-col gap-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">{summary.title}</h1>
            <p className="text-gray-400">{new Date(summary.created_at).toLocaleString()}</p>
          </div>
          <a
            href={`${backendUrl}${summary.pdf_url}`}
            target="_blank"
            className="rounded bg-blue-600 px-4 py-2 text-white transition-colors hover:bg-blue-700"
          >
            Download PDF
          </a>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Summary Section */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Summary</h2>
            
            <div className="space-y-4">
              <div className="rounded-lg bg-dark-1 p-4">
                <h3 className="mb-2 font-semibold text-green-400">Key Points</h3>
                <p className="whitespace-pre-wrap text-gray-200">{summary.summary['Key Points']}</p>
              </div>
              
              <div className="rounded-lg bg-dark-1 p-4">
                <h3 className="mb-2 font-semibold text-blue-400">Key Decisions</h3>
                <p className="whitespace-pre-wrap text-gray-200">{summary.summary['Key Decisions']}</p>
              </div>
              
              <div className="rounded-lg bg-dark-1 p-4">
                <h3 className="mb-2 font-semibold text-purple-400">Task Assignments</h3>
                <p className="whitespace-pre-wrap text-gray-200">{summary.summary['Task Assignments']}</p>
              </div>
            </div>
          </div>

          {/* Transcription Section */}
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Full Transcription</h2>
            <div className="max-h-96 overflow-y-auto rounded-lg bg-dark-1 p-4">
              <p className="text-sm leading-relaxed text-gray-200 whitespace-pre-wrap">
                {summary.transcription}
              </p>
            </div>
          </div>
        </div>
    </section>
  );
};

export default SummaryDetailPage;
