import { SearchBarWrapper } from '@/components/search/SearchBarWrapper';

export default function HomePage() {
  return (
    <main className="min-h-screen">
      {/* Hero Section with Search */}
      <section className="bg-gradient-to-b from-slate-900 to-slate-800">
        <div className="container mx-auto px-4 py-20">
          <h1 className="text-4xl md:text-6xl font-bold text-white text-center mb-4">
            Find Your Next Movie
          </h1>
          <p className="text-slate-300 text-center mb-8 text-lg">
            Discover which OTT platform has your favorite Bollywood & regional movies
          </p>
          <SearchBarWrapper />
        </div>
      </section>

      {/* Info Section */}
      <section className="container mx-auto px-4 py-12">
        <div className="grid md:grid-cols-3 gap-8 text-center">
          <div className="p-6">
            <div className="text-4xl mb-4">Search</div>
            <h3 className="text-xl font-semibold mb-2">By Title or Director</h3>
            <p className="text-slate-600">
              Fast autocomplete search helps you find any movie instantly
            </p>
          </div>
          <div className="p-6">
            <div className="text-4xl mb-4">Discover</div>
            <h3 className="text-xl font-semibold mb-2">OTT Availability</h3>
            <p className="text-slate-600">
              See which platforms stream the movie - Netflix, Prime, Hotstar, and more
            </p>
          </div>
          <div className="p-6">
            <div className="text-4xl mb-4">Track</div>
            <h3 className="text-xl font-semibold mb-2">Daily Updates</h3>
            <p className="text-slate-600">
              Our data is updated daily so you always know where to watch
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
