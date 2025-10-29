import CallList from '@/components/CallList';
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

const PreviousPage = async () => {
  const summaries = await fetchSummaries();
  return (
    <section className="flex size-full flex-col gap-10 text-white">
      <h1 className="text-3xl font-bold">Recordings</h1>

      <CallList type="recordings" />

      <div className="space-y-3">
        <h2 className="text-xl font-semibold">AI Meeting Summaries</h2>
        {summaries.length === 0 ? (
          <p className="text-gray-300">No summaries yet.</p>
        ) : (
          <ul className="space-y-2">
            {summaries.map((s: any) => (
              <li key={s.id} className="flex items-center justify-between rounded-md bg-dark-1 p-3">
                <div>
                  <p className="font-medium">{s.title}</p>
                  <p className="text-xs text-gray-400">{s.created_at}</p>
                </div>
                <div className="flex gap-3">
                  <Link prefetch={false} className="underline" href={process.env.NEXT_PUBLIC_BACKEND_URL ? `${process.env.NEXT_PUBLIC_BACKEND_URL}${s.pdf_url}` : `http://localhost:5000${s.pdf_url}`}>PDF</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

export default PreviousPage;
