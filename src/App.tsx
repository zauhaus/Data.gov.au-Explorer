/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Search, Database, Loader2, AlertCircle, ExternalLink, Filter, ChevronRight, ChevronLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const CKAN_BASE_URL = 'https://data.gov.au/data/api/3/action/';
const DEFAULT_RESOURCE_ID = '5c3914e6-413e-4a2c-b890-bf8efe3eabf2';

interface Record {
  [key: string]: any;
}

interface SearchResult {
  records: Record[];
  total: number;
  fields: { id: string; type: string }[];
}

export default function App() {
  const [query, setQuery] = useState('');
  const [resourceId, setResourceId] = useState(DEFAULT_RESOURCE_ID);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResult | null>(null);
  const [limit, setLimit] = useState(10);
  const [offset, setOffset] = useState(0);
  const [searchMode, setSearchMode] = useState<'simple' | 'sql'>('simple');

  const performSearch = useCallback(async () => {
    if (!resourceId) return;

    setLoading(true);
    setError(null);

    try {
      let url = '';
      if (searchMode === 'simple') {
        const params = new URLSearchParams({
          resource_id: resourceId,
          limit: limit.toString(),
          offset: offset.toString(),
        });
        if (query) params.append('q', query);
        url = `${CKAN_BASE_URL}datastore_search?${params.toString()}`;
      } else {
        // SQL mode for wildcard support
        // Note: CKAN SQL search uses double quotes for table names (resource IDs)
        const sqlQuery = `SELECT * from "${resourceId}" WHERE _full_text @@ to_tsquery('${query || ''}') LIMIT ${limit} OFFSET ${offset}`;
        // Alternatively, if the user specifically wants LIKE wildcards:
        // But _full_text is usually better for general keywords.
        // Let's try a more flexible SQL if they use %
        const isWildcard = query.includes('%') || query.includes('_');
        const finalSql = isWildcard 
          ? `SELECT * from "${resourceId}" WHERE "title" LIKE '${query}' OR "description" LIKE '${query}' LIMIT ${limit} OFFSET ${offset}`
          : `SELECT * from "${resourceId}" WHERE _full_text @@ plainto_tsquery('${query}') LIMIT ${limit} OFFSET ${offset}`;
        
        const params = new URLSearchParams({ sql: finalSql });
        url = `${CKAN_BASE_URL}datastore_search_sql?${params.toString()}`;
      }

      const response = await fetch(url);
      const data = await response.json();

      if (data.success) {
        setResults(data.result);
      } else {
        setError(data.error?.message || 'Failed to fetch data from CKAN');
      }
    } catch (err) {
      setError('An error occurred while connecting to the data service.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [query, resourceId, limit, offset, searchMode]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (query || !results) {
        performSearch();
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [query, limit, offset, searchMode, performSearch]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setOffset(0);
    performSearch();
  };

  return (
    <div className="min-h-screen bg-[#F5F5F4] text-[#141414] font-sans selection:bg-[#141414] selection:text-[#F5F5F4]">
      {/* Header */}
      <header className="border-b border-[#141414]/10 bg-white/80 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#141414] rounded-xl flex items-center justify-center text-white">
              <Database size={20} />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">Data.gov.au Explorer</h1>
              <p className="text-xs text-[#141414]/50 font-mono uppercase tracking-wider">CKAN API Client</p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-4 text-sm font-medium">
            <a 
              href={`https://data.gov.au/dataset/ds-dga-${resourceId}`} 
              target="_blank" 
              rel="noopener noreferrer"
              className="flex items-center gap-1 hover:opacity-70 transition-opacity"
            >
              View Dataset <ExternalLink size={14} />
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-12">
        {/* Search Controls */}
        <section className="mb-12">
          <div className="bg-white rounded-3xl p-8 shadow-sm border border-[#141414]/5">
            <form onSubmit={handleSearch} className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 relative">
                  <label className="block text-[11px] font-bold uppercase tracking-widest text-[#141414]/40 mb-2 ml-1">
                    Search Keywords {searchMode === 'sql' && '(Wildcards supported: % for multiple, _ for single)'}
                  </label>
                  <div className="relative group">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#141414]/30 group-focus-within:text-[#141414] transition-colors" size={20} />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={searchMode === 'sql' ? "e.g. %jones% or survey%" : "Search anything..."}
                      className="w-full bg-[#F5F5F4] border-none rounded-2xl py-4 pl-12 pr-4 focus:ring-2 focus:ring-[#141414] transition-all outline-none text-lg"
                    />
                  </div>
                </div>
                <div className="lg:col-span-4">
                  <label className="block text-[11px] font-bold uppercase tracking-widest text-[#141414]/40 mb-2 ml-1">
                    Resource ID
                  </label>
                  <input
                    type="text"
                    value={resourceId}
                    onChange={(e) => setResourceId(e.target.value)}
                    className="w-full bg-[#F5F5F4] border-none rounded-2xl py-4 px-4 focus:ring-2 focus:ring-[#141414] transition-all outline-none font-mono text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#141414]/5">
                <div className="flex items-center gap-2 bg-[#F5F5F4] p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setSearchMode('simple')}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${searchMode === 'simple' ? 'bg-white shadow-sm text-[#141414]' : 'text-[#141414]/40 hover:text-[#141414]'}`}
                  >
                    Simple Search
                  </button>
                  <button
                    type="button"
                    onClick={() => setSearchMode('sql')}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${searchMode === 'sql' ? 'bg-white shadow-sm text-[#141414]' : 'text-[#141414]/40 hover:text-[#141414]'}`}
                  >
                    SQL Wildcard
                  </button>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#141414]/40 uppercase tracking-tighter">Limit</span>
                    <select 
                      value={limit} 
                      onChange={(e) => setLimit(Number(e.target.value))}
                      className="bg-[#F5F5F4] border-none rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-[#141414] outline-none"
                    >
                      {[5, 10, 25, 50, 100].map(v => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="bg-[#141414] text-white px-8 py-3 rounded-2xl font-bold hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center gap-2"
                  >
                    {loading ? <Loader2 className="animate-spin" size={18} /> : 'Search'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </section>

        {/* Results */}
        <section>
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-red-50 border border-red-100 text-red-600 p-6 rounded-3xl flex items-start gap-4 mb-8"
            >
              <AlertCircle className="shrink-0" />
              <div>
                <h3 className="font-bold">Search Error</h3>
                <p className="text-sm opacity-80">{error}</p>
              </div>
            </motion.div>
          )}

          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold tracking-tight">
              {results ? `Results (${results.total.toLocaleString()})` : 'Search Results'}
            </h2>
            {results && results.total > limit && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setOffset(Math.max(0, offset - limit))}
                  disabled={offset === 0 || loading}
                  className="p-2 rounded-xl bg-white border border-[#141414]/5 hover:bg-[#F5F5F4] disabled:opacity-30 transition-colors"
                >
                  <ChevronLeft size={20} />
                </button>
                <span className="text-sm font-mono font-medium">
                  {Math.floor(offset / limit) + 1} / {Math.ceil(results.total / limit)}
                </span>
                <button
                  onClick={() => setOffset(offset + limit)}
                  disabled={offset + limit >= results.total || loading}
                  className="p-2 rounded-xl bg-white border border-[#141414]/5 hover:bg-[#F5F5F4] disabled:opacity-30 transition-colors"
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <AnimatePresence mode="popLayout">
              {loading && !results && (
                <div className="flex flex-col items-center justify-center py-20 text-[#141414]/20">
                  <Loader2 className="animate-spin mb-4" size={48} />
                  <p className="font-bold uppercase tracking-widest text-sm">Fetching Data...</p>
                </div>
              )}

              {results && results.records.length > 0 ? (
                results.records.map((record, idx) => (
                  <motion.div
                    key={record._id || idx}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="bg-white rounded-2xl p-6 shadow-sm border border-[#141414]/5 hover:border-[#141414]/20 transition-all group"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-lg bg-[#F5F5F4] flex items-center justify-center text-[10px] font-bold text-[#141414]/40">
                          #{offset + idx + 1}
                        </span>
                        <h3 className="font-bold text-lg group-hover:text-[#141414] transition-colors">
                          {record.title || record.name || `Record ${record._id}`}
                        </h3>
                      </div>
                      <div className="flex gap-2">
                        {record.stage && (
                          <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-600 text-[10px] font-bold uppercase tracking-wider">
                            {record.stage}
                          </span>
                        )}
                        {record.subject && (
                          <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-600 text-[10px] font-bold uppercase tracking-wider">
                            {record.subject}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {Object.entries(record)
                        .filter(([key]) => !['_id', '_full_text', 'title', 'name'].includes(key))
                        .map(([key, value]) => (
                          <div key={key} className="space-y-1">
                            <p className="text-[10px] font-bold uppercase tracking-widest text-[#141414]/30">{key.replace(/_/g, ' ')}</p>
                            <p className="text-sm font-medium text-[#141414]/80 truncate" title={String(value)}>
                              {String(value) || <span className="italic opacity-30">null</span>}
                            </p>
                          </div>
                        ))}
                    </div>
                  </motion.div>
                ))
              ) : !loading && results && (
                <div className="bg-white rounded-3xl p-20 text-center border border-dashed border-[#141414]/10">
                  <p className="text-[#141414]/30 font-bold uppercase tracking-widest">No records found matching your criteria</p>
                </div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-6 py-12 border-t border-[#141414]/5 flex flex-col md:flex-row justify-between items-center gap-6 text-[#141414]/40">
        <div className="flex items-center gap-2">
          <Database size={16} />
          <span className="text-xs font-bold uppercase tracking-widest">Data.gov.au Explorer</span>
        </div>
        <p className="text-xs">Powered by CKAN API • Built with React & Tailwind</p>
      </footer>
    </div>
  );
}
