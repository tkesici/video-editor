import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { useEditorStore } from '../store/editorStore';

export const ShortcutsModal: React.FC = () => {
  const { language, shortcutsModalOpen, setShortcutsModalOpen } = useEditorStore();
  if (!shortcutsModalOpen) return null;

  const items = [
    ['Space / K', language === 'tr' ? 'Oynat / Duraklat' : 'Play / Pause'],
    ['J / L', language === 'tr' ? 'Yavaşlat / Hızlandır (0.5x / 1x / 2x)' : 'Shuttle Speed'],
    ['← / → (Shift: 5x)', language === 'tr' ? '1 Kare (Shift ile 5 Kare) Geri / İleri' : 'Step 1 (or 5) Frames'],
    ['↑ / ↓', language === 'tr' ? 'Önceki / Sonraki Kesim Noktasına Atla' : 'Previous / Next Edit Point'],
    ['Home / End', language === 'tr' ? 'Başa / Sona Git' : 'Jump to Start / End'],
    ['V / C', language === 'tr' ? 'Seçim Aracı / Jilet Kesme Aracı' : 'Select Tool / Razor Tool'],
    ['S / Ctrl+B', language === 'tr' ? 'İmleçten Böl (Split)' : 'Split at Playhead'],
    ['Q / W', language === 'tr' ? 'Başlangıcı / Bitişi İmlece Kes' : 'Trim Start / End to Playhead'],
    ['I / O (Alt+X)', language === 'tr' ? 'Giriş / Çıkış İşaretle (Alt+X: Temizle)' : 'Mark In / Out (Alt+X: Clear)'],
    ['Ctrl + C / V / Alt+V', language === 'tr' ? 'Klibi Kopyala / Yapıştır / Efekt Yapıştır' : 'Copy / Paste Clip / Paste Effects'],
    ['Delete / Shift+Del', language === 'tr' ? 'Sil / Kaydırarak Sil (Ripple Delete)' : 'Delete / Ripple Delete'],
    ['Ctrl + D', language === 'tr' ? 'Klibi Çoğalt' : 'Duplicate Clip'],
    ['Ctrl + Z / Ctrl + Y', language === 'tr' ? 'Geri Al / Yinele' : 'Undo / Redo'],
    ['N / Shift+Z', language === 'tr' ? 'Manyetik Hizalama / Çizelgeyi Sığdır' : 'Snap Toggle / Fit Timeline'],
    ['+ / - (Ctrl+Tekerlek)', language === 'tr' ? 'Zaman Çizelgesini Yakınlaştır / Uzaklaştır' : 'Zoom Timeline In / Out'],
    ['Ctrl + M / Ctrl + E', language === 'tr' ? 'Dışa Aktar Penceresini Aç' : 'Open Export Dialog'],
    ['Ctrl + S / Ctrl + I', language === 'tr' ? 'Projeyi Kaydet / Medya İçe Aktar' : 'Save Project / Import Media'],
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => setShortcutsModalOpen(false)}
    >
      <div
        className="w-full max-w-lg bg-[#1b1d22] border border-[#2f333c] rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-[#1f2126] border-b border-[#2f333c] flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#f1f3f5]">
            <Keyboard className="w-4 h-4 text-[#3478f6]" />
            <span>{language === 'tr' ? 'Klavye Kısayolları' : 'Keyboard Shortcuts'}</span>
          </div>
          <button
            onClick={() => setShortcutsModalOpen(false)}
            className="p-1 rounded hover:bg-[#262930] text-[#9197a3] hover:text-[#f1f3f5] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 max-h-[70vh] overflow-y-auto divide-y divide-[#2f333c]">
          {items.map(([key, desc]) => (
            <div key={key} className="py-2 flex items-center justify-between gap-4 text-xs">
              <span className="text-[#d1d5db]">{desc}</span>
              <kbd className="px-2 py-0.5 rounded bg-[#121316] border border-[#2f333c] font-mono text-[11px] text-[#f1f3f5] shrink-0">
                {key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
