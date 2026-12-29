'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useApi } from '@/hooks/use-api';
import { apiFailure, type ApiFailure } from '@/lib/api-errors';
import { 
  Settings, 
  Palette, 
  MessageSquare, 
  Code, 
  Save, 
  Check, 
  Copy, 
  ExternalLink,
  Eye,
  Info,
  ShieldCheck,
  Compass
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

interface WidgetConfig {
  primaryColor: string;
  position: string;
  placeholder: string;
  title: string;
  welcomeMessage: string;
  isEnabled: boolean;
  allowedOrigins: string[];
}

export default function WidgetSettingsPage() {
  const api = useApi();
  const [config, setConfig] = useState<WidgetConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiFailure | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const { show: toast } = useToast();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [configRes] = await Promise.all([
        api.get('/widget-admin/config'),
      ]);
      
      setConfig(configRes.data);

    } catch (err) {
      console.error('Failed to fetch widget settings', err);
      setConfig(null);
      setLoadError(apiFailure(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!config) return;
    setSaving(true);
    try {
      const payload: WidgetConfig = {
        primaryColor: config.primaryColor,
        position: config.position,
        placeholder: config.placeholder,
        title: config.title,
        welcomeMessage: config.welcomeMessage,
        isEnabled: config.isEnabled,
        allowedOrigins: config.allowedOrigins,
      };
      await api.put('/widget-admin/config', payload);
      toast('Widget configuration updated successfully');
      
      await fetchData();
    } catch (err) {
      toast(apiFailure(err).detail);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-[#C9A227] border-r-transparent"></div>
      </div>
    );
  }

  if (loadError || !config) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        <div role="alert" className="mx-auto max-w-xl rounded-[14px] border border-[#2A2832] bg-[#1C1B20] p-6 space-y-4">
          <h1 className="font-semibold text-[#F7F3EA]">{loadError?.title ?? 'Widget configuration unavailable'}</h1>
          <p className="text-sm text-[#A5A3AD]">{loadError?.detail ?? 'No configuration was returned.'}</p>
          {loadError?.retryable && <button type="button" onClick={() => void fetchData()} className="rounded-[8px] border border-[#C9A227]/40 px-3 py-2 text-[#DFB943]">Retry</button>}
          <Link href="/dashboard/api-reference#widget" className="block text-sm text-[#DFB943] underline">Read the secure widget integration guide</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-scrollbar min-h-0 flex-1 w-full min-w-0 overflow-y-auto overflow-x-hidden">
    <div className="max-w-6xl mx-auto w-full min-w-0 px-4 py-6 sm:p-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#2A2832] pb-6">
        <div>
          <div className="flex items-center gap-2 text-[#C9A227] mb-1">
            <Compass className="size-4" />
            <span className="text-[11px] font-sans uppercase tracking-wider font-bold">Website &amp; Portal Integration</span>
          </div>
          <h1 className="text-3xl font-bold text-[#F7F3EA] tracking-tight">Website Chat Widget</h1>
          <p className="text-[#8C8A94] mt-1 text-sm">
            Configure appearance for a trusted internal portal integration. Never expose a workspace key in browser code.
          </p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 bg-[#9E1B32] hover:bg-[#BA243F] disabled:opacity-50 text-[#F7F3EA] border border-[#C9A227]/40 px-6 py-2.5 rounded-[10px] font-semibold text-xs uppercase tracking-wider transition-all shadow-lg shadow-[#9E1B32]/25 cursor-pointer active:scale-95"
        >
          {saving ? <div className="h-4 w-4 animate-spin border-2 border-white/30 border-t-white rounded-full" /> : <Save className="w-4 h-4 text-[#C9A227]" />}
          Save Widget Settings
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Settings */}
        <div className="lg:col-span-2 space-y-6">
          {/* Appearance Section */}
          <div className="bg-[#1C1B20] border border-[#2A2832] rounded-[16px] overflow-hidden shadow-xl">
            <div className="p-6 border-b border-[#2A2832] flex items-center gap-3">
              <div className="p-2 bg-[#9E1B32]/15 border border-[#C9A227]/30 rounded-[8px]">
                <Palette className="w-5 h-5 text-[#C9A227]" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#F7F3EA]">Visual Palette &amp; Docking</h2>
                <p className="text-xs text-[#8C8A94]">Configure the launcher accents and viewport docking orientation</p>
              </div>
            </div>
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-mono font-medium uppercase tracking-wider text-[#8C8A94]">Primary Accent</label>
                  <div className="flex gap-3 items-center">
                    <input 
                      type="color" 
                      value={config?.primaryColor || '#9E1B32'}
                      onChange={(e) => setConfig(prev => prev ? {...prev, primaryColor: e.target.value} : null)}
                      className="w-12 h-10 rounded-[8px] border border-[#2A2832] bg-transparent cursor-pointer p-0.5"
                    />
                    <input 
                      type="text" 
                      value={config?.primaryColor || '#9E1B32'}
                      onChange={(e) => setConfig(prev => prev ? {...prev, primaryColor: e.target.value} : null)}
                      className="flex-1 bg-[#151417] border border-[#2A2832] rounded-[8px] px-4 py-2 font-mono text-sm text-[#F7F3EA] focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-mono font-medium uppercase tracking-wider text-[#8C8A94]">Docking Position</label>
                  <select 
                    value={config?.position || 'bottom-right'}
                    onChange={(e) => setConfig(prev => prev ? {...prev, position: e.target.value} : null)}
                    className="w-full bg-[#151417] border border-[#2A2832] rounded-[8px] px-4 py-2.5 text-sm text-[#F7F3EA] focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="bottom-right">Bottom Right (Recommended)</option>
                    <option value="bottom-left">Bottom Left</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Content Section */}
          <div className="bg-[#1C1B20] border border-[#2A2832] rounded-[16px] overflow-hidden shadow-xl">
            <div className="p-6 border-b border-[#2A2832] flex items-center gap-3">
              <div className="p-2 bg-[#9E1B32]/15 border border-[#C9A227]/30 rounded-[8px]">
                <MessageSquare className="w-5 h-5 text-[#C9A227]" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#F7F3EA]">Operational Header &amp; Copy</h2>
                <p className="text-xs text-[#8C8A94]">Define how the console introduces itself to internal operators</p>
              </div>
            </div>
            <div className="p-6 space-y-5">
              <div className="space-y-2">
                <label className="text-xs font-mono font-medium uppercase tracking-wider text-[#8C8A94]">Console Title</label>
                <input 
                  type="text" 
                  value={config?.title || ''}
                  onChange={(e) => setConfig(prev => prev ? {...prev, title: e.target.value} : null)}
                  placeholder="MERIDAS Intelligence"
                  className="w-full bg-[#151417] border border-[#2A2832] rounded-[8px] px-4 py-2.5 text-sm text-[#F7F3EA] focus:outline-none focus:border-[#C9A227]"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-mono font-medium uppercase tracking-wider text-[#8C8A94]">Welcome Dispatch</label>
                <textarea 
                  value={config?.welcomeMessage || ''}
                  onChange={(e) => setConfig(prev => prev ? {...prev, welcomeMessage: e.target.value} : null)}
                  placeholder="Institutional Knowledge Console. Ask any operational query grounded in verified enterprise directives."
                  rows={3}
                  className="w-full bg-[#151417] border border-[#2A2832] rounded-[8px] px-4 py-2.5 text-sm text-[#F7F3EA] focus:outline-none focus:border-[#C9A227] resize-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-mono font-medium uppercase tracking-wider text-[#8C8A94]">Query Field Placeholder</label>
                <input 
                  type="text" 
                  value={config?.placeholder || ''}
                  onChange={(e) => setConfig(prev => prev ? {...prev, placeholder: e.target.value} : null)}
                  placeholder="Query verified operational directives..."
                  className="w-full bg-[#151417] border border-[#2A2832] rounded-[8px] px-4 py-2.5 text-sm text-[#F7F3EA] focus:outline-none focus:border-[#C9A227]"
                />
              </div>
            </div>
          </div>

          {/* Installation Section */}
          <div className="bg-[#1C1B20] border border-[#2A2832] rounded-[16px] overflow-hidden shadow-xl">
            <div className="p-6 border-b border-[#2A2832] flex items-center gap-3">
              <div className="p-2 bg-[#C9A227]/15 border border-[#C9A227]/30 rounded-[8px]">
                <Code className="w-5 h-5 text-[#C9A227]" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#F7F3EA]">Browser Embedding</h2>
                <p className="text-xs text-[#8C8A94]">Use a trusted host server and its existing user authorization.</p>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-[#8C8A94] leading-relaxed">
                Direct public script embedding is not enabled. Use the API reference’s authenticated same-origin host-server example: it includes environment configuration, a secure proxy route, and browser markup.
              </p>
              <div className="flex items-start gap-3 p-4 bg-[#151417] border border-[#C9A227]/30 rounded-[10px]">
                <ShieldCheck className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" />
                <p className="text-xs text-[#8C8A94] leading-relaxed">
                  <strong className="text-[#F7F3EA]">Cryptographic Boundary:</strong> Do not publish your workspace ingress key in a browser or public configuration. Saved origins are not an authorization guarantee.
                </p>
              </div>
              <Link href="/dashboard/api-reference#widget" className="inline-flex items-center gap-2 text-sm font-semibold text-[#DFB943] underline">Open the full integration guide <ExternalLink size={14} /></Link>
            </div>
          </div>
        </div>

        {/* Right Column: Preview & Status */}
        <div className="space-y-6">
          <div className="bg-[#1C1B20] border border-[#2A2832] rounded-[16px] overflow-hidden shadow-xl sticky top-8">
            <div className="p-5 border-b border-[#2A2832] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-1.5 bg-[#9E1B32]/15 border border-[#C9A227]/30 rounded-[6px]">
                  <Eye className="w-4 h-4 text-[#C9A227]" />
                </div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#F7F3EA]">Appearance Preview</h2>
              </div>
              <div className="flex items-center gap-2">
                <span className={"text-[10px] font-mono font-bold uppercase tracking-wider " + (config.isEnabled ? "text-emerald-400" : "text-[#DFB943]")}>{config.isEnabled ? 'Enabled' : 'Disabled'}</span>
              </div>
            </div>
            
            <div className="p-8 aspect-[4/3] bg-[#151417] flex items-center justify-center relative">
              <div className="text-center space-y-3">
                <div className="w-14 h-14 bg-[#1C1B20] rounded-[14px] flex items-center justify-center mx-auto border border-[#2A2832] shadow-inner">
                  <Compass className="w-6 h-6 text-[#C9A227]" />
                </div>
                <p className="text-xs text-[#8C8A94] max-w-[200px] mx-auto leading-relaxed">
                  Appearance configuration preview. A live widget requires installation in a trusted host.
                </p>
              </div>
              
              <div className="absolute inset-0 border border-dashed border-[#2A2832]/60 rounded-[14px] m-4 pointer-events-none"></div>
            </div>

            <div className="p-4 bg-[#151417] border-t border-[#2A2832]">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#8C8A94] font-medium">Console Availability</span>
                <button 
                  onClick={() => setConfig(prev => prev ? {...prev, isEnabled: !prev.isEnabled} : null)}
                  className={`px-3 py-1 rounded-[6px] text-[10px] font-mono font-bold transition-all cursor-pointer ${
                    config?.isEnabled 
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' 
                      : 'bg-[#9E1B32]/20 text-[#DFB943] border border-[#9E1B32]/50'
                  }`}
                >
                  {config?.isEnabled ? 'ENABLED' : 'DISABLED'}
                </button>
              </div>
            </div>
          </div>
          
          <div className="bg-gradient-to-br from-[#9E1B32]/15 to-transparent border border-[#C9A227]/30 rounded-[16px] p-6 space-y-4">
            <h3 className="font-semibold text-sm text-[#F7F3EA] flex items-center gap-2">
              <ExternalLink className="w-4 h-4 text-[#C9A227]" />
              Need Direct System Integration?
            </h3>
            <p className="text-xs text-[#8C8A94] leading-relaxed">
              Query MERIDAS programmatically from Python, Go, Node.js, or enterprise API gateways using our verified Evidence Verification endpoints.
            </p>
            <Link 
              href="/dashboard/api-reference#widget"
              className="block text-center w-full py-2.5 bg-[#151417] hover:bg-[#1C1B20] text-[#C9A227] rounded-[8px] text-xs font-sans font-bold uppercase tracking-wider transition-all border border-[#C9A227]/30"
            >
              View API Documentation →
            </Link>
          </div>
        </div>
      </div>
    </div>
    </div>
  );
}
