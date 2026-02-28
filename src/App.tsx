/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Film, Sparkles, Loader2, RefreshCw, ArrowLeft, LogOut, Calendar, Info, Globe, MapPin, Play, X, Image as ImageIcon } from 'lucide-react';
import { getRecommendationsByPreferences, getMovieUpdates, Recommendation, MovieUpdate } from './services/geminiService';
import { motion, AnimatePresence } from 'motion/react';

const GENRES = [
  "Action", "Comedy", "Drama", "Sci-Fi", "Thriller", 
  "Romance", "Horror", "Fantasy", "Mystery", "Adventure"
];

const REGIONS = [
  { id: "Indian Cinema", label: "Indian Cinema", icon: MapPin },
  { id: "Global Cinema", label: "Global Cinema", icon: Globe },
  { id: "India to Global", label: "India to Global (Mix)", icon: Sparkles }
];

const DEFAULT_RECOMMENDATIONS: Recommendation[] = [
  {
    title: "The Godfather",
    year: 1972,
    genre: "Crime, Drama",
    reason: "A cinematic masterpiece that defined the gangster genre.",
    wikipediaTitle: "The Godfather",
    youtubeTrailerId: "UaVTIH8mujA"
  },
  {
    title: "The Shawshank Redemption",
    year: 1994,
    genre: "Drama",
    reason: "A deeply moving story of hope and friendship.",
    wikipediaTitle: "The Shawshank Redemption",
    youtubeTrailerId: "6hB3S9bIaco"
  },
  {
    title: "Pather Panchali",
    year: 1955,
    genre: "Drama",
    reason: "Satyajit Ray's poignant debut that put Indian cinema on the global map.",
    wikipediaTitle: "Pather Panchali",
    youtubeTrailerId: "WwB-M7PzZg0"
  },
  {
    title: "Sholay",
    year: 1975,
    genre: "Action, Adventure",
    reason: "The ultimate Bollywood masala film with iconic characters.",
    wikipediaTitle: "Sholay",
    youtubeTrailerId: "hXzXk8H02k0"
  },
  {
    title: "The Dark Knight",
    year: 2008,
    genre: "Action, Crime",
    reason: "A gritty, complex superhero film with an unforgettable villain.",
    wikipediaTitle: "The Dark Knight",
    youtubeTrailerId: "EXeTwQWrcwY"
  },
  {
    title: "RRR",
    year: 2022,
    genre: "Action, Drama",
    reason: "An epic, high-energy spectacle of friendship and rebellion.",
    wikipediaTitle: "RRR (film)",
    youtubeTrailerId: "NgBoKQy3RGU"
  }
];

type Page = 'login' | 'recommendations' | 'updates';

interface User {
  name: string;
  email: string;
  contact: string;
}

// Helper component to fetch and display movie posters
function MoviePoster({ title, year, className }: { title: string, year?: number, className: string }) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let isMounted = true;
    
    async function fetchPoster() {
      if (!title) {
        setLoading(false);
        setError(true);
        return;
      }

      try {
        // 1. Try iTunes API (Very reliable for global/Hollywood and many Indian movies)
        try {
          const searchTerm = year ? `${title} ${year}` : title;
          const itunesUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(searchTerm)}&entity=movie&limit=1`;
          const itunesRes = await fetch(itunesUrl);
          const itunesData = await itunesRes.json();

          if (!isMounted) return;

          if (itunesData.results && itunesData.results.length > 0) {
            // Replace 100x100 with 600x600 for higher quality
            const highResUrl = itunesData.results[0].artworkUrl100.replace('100x100bb', '600x900bb');
            setImageUrl(highResUrl);
            setLoading(false);
            return;
          }
        } catch (e) {
          console.warn("iTunes API failed, falling back to Wikipedia", e);
        }

        // 2. Fallback to Wikipedia API
        try {
          const wikiSearchUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(title + " film")}&gsrlimit=1&prop=pageimages&format=json&pithumbsize=600&origin=*`;
          const wikiRes = await fetch(wikiSearchUrl);
          const wikiData = await wikiRes.json();
          
          if (!isMounted) return;
          
          const pages = wikiData.query?.pages;
          if (pages) {
            const pageId = Object.keys(pages)[0];
            const thumbnail = pages[pageId]?.thumbnail?.source;
            if (thumbnail) {
              setImageUrl(thumbnail);
              setLoading(false);
              return;
            }
          }
        } catch (e) {
          console.warn("Wikipedia API failed", e);
        }
        
        setError(true);
      } catch (err) {
        if (isMounted) setError(true);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchPoster();
    return () => { isMounted = false; };
  }, [title, year]);

  if (loading) {
    return (
      <div className={`${className} bg-zinc-900 flex items-center justify-center animate-pulse`}>
        <Film className="w-6 h-6 text-zinc-700" />
      </div>
    );
  }

  if (error || !imageUrl) {
    // Final fallback to a seeded placeholder
    return (
      <img 
        src={`https://picsum.photos/seed/${encodeURIComponent(title)}/600/900`}
        alt={title}
        className={className}
        referrerPolicy="no-referrer"
      />
    );
  }

  return (
    <img 
      src={imageUrl}
      alt={title}
      className={className}
      referrerPolicy="no-referrer"
    />
  );
}

export default function App() {
  const [page, setPage] = useState<Page>('login');
  const [user, setUser] = useState<User | null>(null);

  // Recommendations State
  const [selectedGenre, setSelectedGenre] = useState<string>(GENRES[0]);
  const [selectedRegion, setSelectedRegion] = useState<string>(REGIONS[2].id);
  const [recommendations, setRecommendations] = useState<Recommendation[]>(DEFAULT_RECOMMENDATIONS);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [errorRecs, setErrorRecs] = useState<string | null>(null);

  // Updates State
  const [updates, setUpdates] = useState<MovieUpdate[]>([]);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [errorUpdates, setErrorUpdates] = useState<string | null>(null);

  // Trailer Modal State
  const [activeTrailerId, setActiveTrailerId] = useState<string | null>(null);

  // Login Handlers
  const handleLogin = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = formData.get('name') as string;
    const email = formData.get('email') as string;
    const contact = formData.get('contact') as string;

    if (!name || !email || !contact) {
      alert("Please fill in all fields.");
      return;
    }
    
    if (!email.includes('@')) {
      alert("Please enter a valid email address.");
      return;
    }
    if (contact.length < 10) {
      alert("Please enter a valid contact number.");
      return;
    }

    setUser({ name, email, contact });
    setPage('recommendations');
  };

  const handleLogout = () => {
    setUser(null);
    setPage('login');
  };

  // Recommendations Handlers
  const handleGetRecommendations = async () => {
    setLoadingRecs(true);
    setErrorRecs(null);
    try {
      const recs = await getRecommendationsByPreferences(selectedGenre, selectedRegion);
      setRecommendations(recs);
    } catch (err) {
      setErrorRecs("Failed to fetch recommendations. Please try again.");
      console.error(err);
    } finally {
      setLoadingRecs(false);
    }
  };

  const handleReset = () => {
    setSelectedGenre(GENRES[0]);
    setSelectedRegion(REGIONS[2].id);
    setRecommendations(DEFAULT_RECOMMENDATIONS);
    setErrorRecs(null);
  };

  // Updates Handlers
  const fetchUpdates = async () => {
    if (updates.length > 0) return; // Already fetched
    setLoadingUpdates(true);
    setErrorUpdates(null);
    try {
      const data = await getMovieUpdates();
      setUpdates(data);
    } catch (err) {
      setErrorUpdates("Failed to fetch updates.");
      console.error(err);
    } finally {
      setLoadingUpdates(false);
    }
  };

  useEffect(() => {
    if (page === 'updates') {
      fetchUpdates();
    }
  }, [page]);

  // Swipe Handlers
  const handleDragEnd = (e: any, { offset, velocity }: any) => {
    const swipe = offset.x;
    if (swipe < -100 && page === 'recommendations') {
      setPage('updates');
    } else if (swipe > 100 && page === 'updates') {
      setPage('recommendations');
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 font-sans selection:bg-indigo-500/30 overflow-hidden flex flex-col">
      {/* Header */}
      {page !== 'login' && (
        <header className="border-b border-zinc-800/50 bg-zinc-900/50 backdrop-blur-xl z-20 shrink-0">
          <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {page === 'updates' && (
                <button 
                  onClick={() => setPage('recommendations')}
                  className="p-2 -ml-2 rounded-lg hover:bg-zinc-800 transition-colors text-zinc-400 hover:text-zinc-100"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30">
                <Film className="w-5 h-5 text-indigo-400" />
              </div>
              <div>
                <h1 className="text-xl font-semibold tracking-tight">CineMatch AI</h1>
                <p className="text-xs text-zinc-400 font-medium">
                  {page === 'recommendations' ? 'India to Global Recommendations' : 'Upcoming Movie Updates'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="hidden sm:block text-right">
                <p className="text-sm font-medium text-zinc-200">{user?.name}</p>
                <p className="text-xs text-zinc-500">{user?.email}</p>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
          
          {/* Navigation Tabs (Visual indicator for swiping) */}
          <div className="max-w-6xl mx-auto px-6 flex gap-6 border-t border-zinc-800/30 pt-2">
            <button 
              onClick={() => setPage('recommendations')}
              className={`pb-2 text-sm font-medium transition-colors border-b-2 ${page === 'recommendations' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
            >
              Recommendations
            </button>
            <button 
              onClick={() => setPage('updates')}
              className={`pb-2 text-sm font-medium transition-colors border-b-2 ${page === 'updates' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
            >
              Upcoming Updates
            </button>
          </div>
        </header>
      )}

      <AnimatePresence mode="wait">
        {page === 'login' && (
          <motion.div 
            key="login"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="flex-1 flex items-center justify-center p-6"
          >
            <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-8 shadow-2xl">
              <div className="flex justify-center mb-6">
                <div className="w-16 h-16 rounded-2xl bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30">
                  <Film className="w-8 h-8 text-indigo-400" />
                </div>
              </div>
              <h2 className="text-2xl font-bold text-center mb-2">Welcome to CineMatch</h2>
              <p className="text-zinc-400 text-center text-sm mb-8">Sign in to get personalized movie recommendations from India to Global.</p>
              
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-1">Full Name</label>
                  <input 
                    type="text" 
                    name="name" 
                    required
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-2.5 text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all"
                    placeholder="John Doe"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-1">Email Address</label>
                  <input 
                    type="email" 
                    name="email" 
                    required
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-2.5 text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all"
                    placeholder="john@example.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-1">Contact Number</label>
                  <input 
                    type="tel" 
                    name="contact" 
                    required
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-2.5 text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all"
                    placeholder="+1 (555) 000-0000"
                  />
                </div>
                <button 
                  type="submit"
                  className="w-full bg-indigo-500 hover:bg-indigo-600 text-white font-medium py-2.5 rounded-lg transition-colors mt-6"
                >
                  Continue
                </button>
              </form>
            </div>
          </motion.div>
        )}

        {page === 'recommendations' && (
          <motion.div
            key="recommendations"
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -50 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={handleDragEnd}
            className="flex-1 overflow-y-auto"
          >
            <main className="max-w-6xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left Column: Preferences */}
              <div className="lg:col-span-7 space-y-8">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <h2 className="text-2xl font-semibold tracking-tight">Tell us what you like</h2>
                    <p className="text-zinc-400 text-sm">Select your preferred genre and region to get tailored matches.</p>
                  </div>
                  <button
                    onClick={handleReset}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Reset
                  </button>
                </div>

                {/* Genre Selection */}
                <div className="space-y-4">
                  <h3 className="text-lg font-medium text-zinc-200">1. Choose a Genre</h3>
                  <div className="flex flex-wrap gap-2">
                    {GENRES.map((genre) => (
                      <button
                        key={genre}
                        onClick={() => setSelectedGenre(genre)}
                        className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                          selectedGenre === genre 
                            ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/25' 
                            : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 border border-zinc-800'
                        }`}
                      >
                        {genre}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Region Selection */}
                <div className="space-y-4">
                  <h3 className="text-lg font-medium text-zinc-200">2. Choose a Region</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {REGIONS.map((region) => {
                      const Icon = region.icon;
                      const isSelected = selectedRegion === region.id;
                      return (
                        <button
                          key={region.id}
                          onClick={() => setSelectedRegion(region.id)}
                          className={`flex flex-col items-center justify-center p-4 rounded-xl border transition-all ${
                            isSelected
                              ? 'bg-indigo-500/10 border-indigo-500 text-indigo-400'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                          }`}
                        >
                          <Icon className={`w-6 h-6 mb-2 ${isSelected ? 'text-indigo-400' : 'text-zinc-500'}`} />
                          <span className="text-sm font-medium">{region.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right Column: Recommendations */}
              <div className="lg:col-span-5 relative">
                <div className="sticky top-6 space-y-6">
                  <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl shadow-black/20">
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <h2 className="text-xl font-semibold tracking-tight flex items-center gap-2">
                          <Sparkles className="w-5 h-5 text-indigo-400" />
                          Your Matches
                        </h2>
                        <p className="text-xs text-zinc-400 mt-1">Powered by Gemini AI</p>
                      </div>
                      
                      <button
                        onClick={handleGetRecommendations}
                        disabled={loadingRecs}
                        className="bg-indigo-500 hover:bg-indigo-600 disabled:bg-zinc-800 disabled:text-zinc-500 text-white px-4 py-2 rounded-lg font-medium text-sm transition-colors flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                      >
                        {loadingRecs ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Analyzing...
                          </>
                        ) : (
                          'Get Matches'
                        )}
                      </button>
                    </div>

                    {errorRecs && (
                      <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-sm mb-6">
                        {errorRecs}
                      </div>
                    )}

                    <div className="space-y-4">
                      {recommendations.length === 0 && !loadingRecs && !errorRecs && (
                        <div className="text-center py-12 px-4 border border-dashed border-zinc-800 rounded-xl">
                          <div className="w-12 h-12 bg-zinc-800/50 rounded-full flex items-center justify-center mx-auto mb-3">
                            <Film className="w-6 h-6 text-zinc-500" />
                          </div>
                          <p className="text-zinc-400 text-sm">
                            Select your genre and region, then click "Get Matches" to see your personalized recommendations.
                          </p>
                        </div>
                      )}

                      {recommendations.map((rec, idx) => (
                        <div 
                          key={idx}
                          className="group relative bg-zinc-950 border border-zinc-800/80 rounded-xl p-4 hover:border-indigo-500/50 transition-colors flex gap-4"
                        >
                          <div className="relative shrink-0">
                            <MoviePoster 
                              title={rec.title}
                              year={rec.year}
                              className="w-16 h-24 object-cover rounded-lg bg-zinc-900 shadow-md"
                            />
                            {rec.youtubeTrailerId && (
                              <button 
                                onClick={() => setActiveTrailerId(rec.youtubeTrailerId)}
                                className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-lg"
                                title="Watch 30s Glimpse"
                              >
                                <div className="w-8 h-8 bg-indigo-500 rounded-full flex items-center justify-center shadow-lg">
                                  <Play className="w-4 h-4 text-white ml-0.5" />
                                </div>
                              </button>
                            )}
                          </div>
                          <div className="flex-1">
                            <div className="flex justify-between items-start gap-2 mb-1">
                              <h3 className="font-semibold text-zinc-100 leading-tight">
                                {rec.title} <span className="text-zinc-500 font-normal text-sm">({rec.year})</span>
                              </h3>
                            </div>
                            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-zinc-800 text-zinc-300 mb-2">
                              {rec.genre}
                            </span>
                            <p className="text-xs text-zinc-400 leading-relaxed line-clamp-3">
                              {rec.reason}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </main>
          </motion.div>
        )}

        {page === 'updates' && (
          <motion.div
            key="updates"
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 50 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={handleDragEnd}
            className="flex-1 overflow-y-auto"
          >
            <main className="max-w-6xl mx-auto px-6 py-8">
              <div className="flex items-center justify-between mb-8">
                <div className="space-y-1">
                  <h2 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
                    <Calendar className="w-6 h-6 text-indigo-400" />
                    Upcoming Releases
                  </h2>
                  <p className="text-zinc-400 text-sm">The most anticipated movies from India to Global, powered by Google Search.</p>
                </div>
                <button
                  onClick={fetchUpdates}
                  disabled={loadingUpdates}
                  className="bg-zinc-800 hover:bg-zinc-700 disabled:bg-zinc-900 disabled:text-zinc-600 text-zinc-200 px-4 py-2 rounded-lg font-medium text-sm transition-colors flex items-center gap-2"
                >
                  {loadingUpdates ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  Refresh
                </button>
              </div>

              {errorUpdates && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-sm mb-6">
                  {errorUpdates}
                </div>
              )}

              {loadingUpdates && updates.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
                  <Loader2 className="w-8 h-8 animate-spin mb-4 text-indigo-500" />
                  <p>Searching the web for upcoming movies...</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {updates.map((movie, idx) => (
                    <div key={idx} className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden hover:border-indigo-500/30 transition-colors group flex flex-col">
                      <div className="relative h-64 overflow-hidden bg-zinc-950">
                        <MoviePoster 
                          title={movie.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-zinc-900 via-zinc-900/40 to-transparent" />
                        <div className="absolute bottom-4 left-4 right-4 flex justify-between items-end">
                          <div>
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-indigo-500/90 text-white backdrop-blur-sm mb-2">
                              {movie.releaseDate}
                            </span>
                            <h3 className="text-xl font-bold text-white leading-tight">{movie.title}</h3>
                          </div>
                          {movie.youtubeTrailerId && (
                            <button 
                              onClick={() => setActiveTrailerId(movie.youtubeTrailerId)}
                              className="w-10 h-10 bg-indigo-500 hover:bg-indigo-400 rounded-full flex items-center justify-center shadow-lg transition-colors shrink-0"
                              title="Watch 30s Glimpse"
                            >
                              <Play className="w-5 h-5 text-white ml-0.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="p-5 flex-1 flex flex-col">
                        <div className="flex items-start gap-2 mb-2">
                          <Info className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                          <p className="text-sm text-zinc-400 leading-relaxed flex-1">
                            {movie.synopsis}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </main>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Trailer Modal */}
      <AnimatePresence>
        {activeTrailerId && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm"
          >
            <div className="relative w-full max-w-4xl aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl border border-zinc-800">
              <button 
                onClick={() => setActiveTrailerId(null)}
                className="absolute top-4 right-4 z-10 w-10 h-10 bg-black/50 hover:bg-black/80 rounded-full flex items-center justify-center text-white transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
              <iframe
                width="100%"
                height="100%"
                src={`https://www.youtube.com/embed/${activeTrailerId}?autoplay=1&end=30&controls=0&modestbranding=1`}
                title="Movie Trailer"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full"
              ></iframe>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
