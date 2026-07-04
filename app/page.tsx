import ChatInterface from '@/components/ChatInterface';

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-grid bg-grid opacity-40" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[560px] w-[900px] -translate-x-1/2 rounded-full bg-signal-teal/10 blur-[120px]" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-5 pb-10 pt-8 sm:px-8">
        <header className="flex items-center justify-between border-b border-ink-700 pb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-signal-teal/40 bg-signal-teal/10">
              <span className="font-mono text-xs font-medium text-signal-teal">CR</span>
            </div>
            <div>
              <p className="font-display text-lg font-semibold leading-none tracking-tight text-paper">
                Dossier
              </p>
              <p className="font-mono text-[11px] leading-none text-ink-600 mt-1">
                AI Company Research Assistant
              </p>
            </div>
          </div>
          <div className="hidden items-center gap-2 font-mono text-[11px] text-ink-600 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-signal-teal animate-blink" />
            serper.dev + openrouter live
          </div>
        </header>

        <section className="pb-6 pt-8">
          <h1 className="font-display text-3xl font-semibold leading-tight text-paper sm:text-4xl">
            Give it a name.{' '}
            <span className="text-signal-teal">Or a URL.</span>
            <br />
            It builds the dossier.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-600 sm:text-[15px]">
            Crawls the company&rsquo;s site, cross-references public search results, drafts
            an AI analysis of products and pain points, maps out competitors, and hands you
            a downloadable PDF — all from a single line of input.
          </p>
        </section>

        <ChatInterface />
      </div>
    </main>
  );
}
