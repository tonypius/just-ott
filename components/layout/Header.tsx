import Link from 'next/link';

export function Header() {
  return (
    <header className="border-b">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between">
        <Link href="/" className="text-2xl font-bold text-primary">
          JustOTT
        </Link>
        <nav className="flex gap-6">
          <Link href="/" className="text-sm font-medium hover:text-primary transition-colors">
            Home
          </Link>
          <Link href="/search" className="text-sm font-medium hover:text-primary transition-colors">
            Search
          </Link>
        </nav>
      </div>
    </header>
  );
}
