import { useState, useEffect } from 'react';
import { useServerlessFetch } from '../lib/hooks';
import { DashboardHeader } from '../components/DashboardHeader';
import {
  RefreshCw,
  ExternalLink,
  CheckCircle,
  XCircle,
  AlertTriangle,
} from 'lucide-react';

interface FreeModel {
  id: string;
  provider: string;
  name: string;
  context: number;
  contextDisplay: string;
  reasoning: boolean;
  tools: boolean;
  firstSeen: string;
  expiredAt: string | null;
  agenticIndex: number | null;
}

function BoolIcon({ value }: { value: boolean }) {
  return value ? (
    <CheckCircle className="w-4 h-4 text-green-500" />
  ) : (
    <XCircle className="w-4 h-4 text-gray-300" />
  );
}

export function FreeModelsPage() {
  const [models, setModels] = useState<FreeModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<string>('');

  const { run: fetchModels } = useServerlessFetch(async () => {
    const res = await fetch('/api/free-models');
    if (!res.ok) throw new Error(`API ${res.status}`);
    return res.json();
  });

  useEffect(() => {
    void (async () => {
      try {
        const result = await fetchModels();
        if (result?.error) {
          setError(result.error);
        } else {
          setModels(result?.models || []);
          setLastRefresh(new Date().toLocaleTimeString());
        }
      } catch (err) {
        setError(String(err));
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeModels = models.filter((m) => !m.expiredAt);
  const expiredModels = models.filter((m) => m.expiredAt);
  const scoredCount = activeModels.filter((m) => m.agenticIndex != null).length;

  const handleRefresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchModels();
      if (result?.error) setError(result.error);
      else {
        setModels(result?.models || []);
        setLastRefresh(new Date().toLocaleTimeString());
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <DashboardHeader />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">OpenRouter Free Models</h1>
            <p className="text-sm text-gray-500 mt-1">
              Top-tier free models (≥200k context, frontier labs) · ranked by Agentic Index
              {scoredCount > 0 && ` · ${scoredCount}/${activeModels.length} scored`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {lastRefresh && (
              <span className="text-xs text-gray-400">Updated {lastRefresh}</span>
            )}
            <button
              onClick={handleRefresh}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <a
          href="https://freellm.net"
          target="_blank"
          rel="noopener noreferrer"
          className="mb-6 block rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50 via-white to-cyan-50 p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">Free model directory</div>
              <h2 className="mt-1 text-lg font-semibold text-gray-900">FreeLLM.net</h2>
              <p className="mt-1 text-sm text-gray-600">Browse free LLM providers and model options beyond OpenRouter.</p>
            </div>
            <div className="inline-flex items-center gap-2 self-start rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white sm:self-center">
              Open FreeLLM
              <ExternalLink className="h-4 w-4" />
            </div>
          </div>
        </a>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {loading ? (
          <div className="p-12 text-center text-gray-400">Loading...</div>
        ) : (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">#</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Agentic Index</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Model</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Provider</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Context</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Reasoning</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Tools</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">First Seen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {activeModels.map((model, idx) => (
                    <tr key={model.id} className={`hover:bg-gray-50 ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
                      <td className="px-4 py-3 text-sm text-gray-400 font-mono">{idx + 1}</td>
                      <td className="px-4 py-3 text-right">
                        {model.agenticIndex != null ? (
                          <span className="text-sm font-bold text-gray-900 font-mono">{model.agenticIndex.toFixed(1)}</span>
                        ) : (
                          <span className="text-sm text-gray-300">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <a
                          href={`https://openrouter.ai/${model.id.replace(':free', '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-blue-600 hover:text-blue-800 hover:underline inline-flex items-center gap-1"
                        >
                          {model.name}
                          <ExternalLink className="w-3 h-3 opacity-50" />
                        </a>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">{model.provider}</td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-right font-mono">{model.contextDisplay}</td>
                      <td className="px-4 py-3 text-center"><BoolIcon value={model.reasoning} /></td>
                      <td className="px-4 py-3 text-center"><BoolIcon value={model.tools} /></td>
                      <td className="px-4 py-3 text-xs text-gray-400 text-right">
                        {model.firstSeen ? new Date(model.firstSeen).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {expiredModels.length > 0 && (
          <div className="mt-8 bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-500" />
                Expired / No Longer Free
              </h2>
              <p className="text-xs text-gray-500 mt-1">These models were previously free but are now paid or removed</p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Model</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Provider</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Context</th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Reasoning</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Expired At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {expiredModels.map((model) => (
                    <tr key={model.id} className="bg-gray-50 hover:bg-gray-100">
                      <td className="px-4 py-3 text-sm text-gray-400 line-through">{model.name}</td>
                      <td className="px-4 py-3 text-sm text-gray-400">{model.provider}</td>
                      <td className="px-4 py-3 text-sm text-gray-400 text-right font-mono">{model.contextDisplay}</td>
                      <td className="px-4 py-3 text-center"><BoolIcon value={model.reasoning} /></td>
                      <td className="px-4 py-3 text-xs text-gray-400 text-right">
                        {model.expiredAt ? new Date(model.expiredAt).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="mt-6 text-center text-xs text-gray-400">
          Data sourced from OpenRouter API · Agentic Index from Artificial Analysis · Tracked by Hermes Agent cron job · All models verified to support OpenAI-style tool/function calling
        </div>
      </main>
    </>
  );
}
