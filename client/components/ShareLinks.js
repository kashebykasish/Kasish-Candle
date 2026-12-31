'use client';
import { useState } from 'react';
import { Link2, MessageCircle } from 'lucide-react';

export default function ShareLinks({ url, title }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked */ }
  };
  return (
    <div className="flex items-center gap-4 text-[11px] uppercase tracking-widest">
      <span className="text-ink/50">Share</span>
      <a href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 hover:text-gold"><MessageCircle size={14} /> WhatsApp</a>
      <button onClick={copy} className="flex items-center gap-1 hover:text-gold"><Link2 size={14} /> {copied ? 'Copied' : 'Copy link'}</button>
    </div>
  );
}
