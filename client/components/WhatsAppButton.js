'use client';
import { MessageCircle } from 'lucide-react';

export default function WhatsAppButton({ number, message = 'Hello KASHÉ, I would like some help.' }) {
  const digits = String(number || '').replace(/\D/g, '');
  if (!digits) return null; // hidden until the admin sets a WhatsApp number
  return (
    <a href={`https://wa.me/${digits}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp"
      className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-espresso text-gold shadow-xl transition hover:scale-105">
      <MessageCircle size={26} />
    </a>
  );
}
