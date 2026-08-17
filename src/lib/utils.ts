import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPhone(phone: any) {
  if (!phone) return "";
  const strPhone = String(phone).trim();
  const cleaned = strPhone.replace(/\D/g, "");
  
  if (cleaned.length === 11) {
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7)}`;
  }
  if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 6)}-${cleaned.slice(6)}`;
  }
  
  return strPhone;
}

export function openWhatsApp(phone: string, text: string) {
  const cleanPhone = phone.replace(/\D/g, "");
  const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
  
  // We use window.location.href instead of window.open for several reasons:
  // 1. Mobile devices: Navigating the current tab reliably triggers the WhatsApp app/deep link.
  // 2. Async Contexts: window.open is often blocked as a popup if called after an 'await'.
  // 3. User Experience: Avoids the "black screen" or blank tabs that can occur on some browsers
  //    when a new tab is opened but the content is immediately intercepted by an external app.
  window.location.href = url;
}

export const flavorEmojis: Record<string, string> = {
  "watermelon": "🍉",
  "strawberry": "🍓",
  "mint": "🧊",
  "grape": "🍇",
  "blueberry": "🫐",
  "banana": "🍌",
  "pineapple": "🍍",
  "peach": "🍑",
  "mango": "🥭",
  "apple": "🍏",
  "kiwi": "🥝",
  "cherry": "🍒",
  "lemon": "🍋",
  "orange": "🍊",
  "melon": "🍈",
  "coconut": "🥥",
  "bubblegum": "🍬",
  "candy": "🍬",
  "ice": "🧊",
  "cotton candy": "🍭",
  "energy": "⚡",
  "coffee": "☕",
  "cola": "🥤",
  "vanilla": "🍦",
  "chocolate": "🍫",
  "tobacco": "🚬",
  "cigar": "🚬",
  "pina colada": "🍹",
  "guava": "🍐",
  "lychee": "🍒",
  "blackberry": "🫐",
  "raspberry": "🍓",
  "citrus": "🍋",
  "rainbow": "🌈",
  "miami": "🧊",
  "arctic": "🧊",
  "artic": "🧊",
  "dragon": "🐉",
  "churro": "🥖",
  "milkshake": "🥛",
  "splash": "💦",
  "jewel": "💎",
  "sakura": "🍬",
  "winter": "❄️",
  "tutti frutti": "🍬",
  "strazz": "🍓",
  "fanta": "🥤",
  "slushie": "🥤",
  "shortcake": "🍰",
  "gummy": "🧸",
  "passion": "🟡",
  "triple berry": "🫐",
  "bubbaloo": "🍬",
  "lush": "🍬",
  "frozen": "❄️",
  "mojito": "🍹"
};

export function getFlavorWithEmoji(flavorName: string): string {
  if (!flavorName) return "";
  
  // If it already has an emoji, return it in uppercase
  const hasEmoji = /\p{Extended_Pictographic}/u.test(flavorName);
  if (hasEmoji) return flavorName.toUpperCase();

  const lowerFlavor = flavorName.toLowerCase();
  
  // Collect matching emojis, prioritizing longer keywords to avoid partial matches (like 'apple' in 'pineapple')
  const matches: { emoji: string; index: number; length: number }[] = [];
  
  const sortedKeywords = Object.entries(flavorEmojis).sort((a, b) => b[0].length - a[0].length);

  sortedKeywords.forEach(([key, em]) => {
    let pos = lowerFlavor.indexOf(key);
    while (pos !== -1) {
      // Check if this occurrence overlaps with any existing longer match
      const isCovered = matches.some(m => 
        pos < m.index + m.length && m.index < pos + key.length
      );

      if (!isCovered) {
        matches.push({ emoji: em, index: pos, length: key.length });
      }
      pos = lowerFlavor.indexOf(key, pos + 1);
    }
  });

  // Sort by appearance in text to maintain correct order
  matches.sort((a, b) => a.index - b.index);

  // Filter out ice/cold emojis if there are other "fruit" emojis present
  const fruitEmojis = matches.filter(m => m.emoji !== "🧊" && m.emoji !== "❄️");
  const finalMatches = (fruitEmojis.length > 0) ? fruitEmojis : matches;
  
  const emojiStr = Array.from(new Set(finalMatches.map(m => m.emoji))).join('');

  if (emojiStr) {
    return `${emojiStr} ${flavorName.toUpperCase()}`;
  }
  return flavorName.toUpperCase();
}

export function normalizeFlavorName(flavorName: string): string {
  if (!flavorName) return "";
  
  // Strip emojis and trim
  let clean = flavorName.replace(/[\u{1F300}-\u{1FFFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, "").trim();
  const lower = clean.toLowerCase();

  // Map any variation of Babbalo/Bubbaloo
  if (lower.includes("bubbaloo") || lower.includes("babbalo") || lower.includes("babalo")) {
    if (lower.includes("tutti")) {
      return "Bubbaloo Tutti Frutti";
    }
    if (lower.includes("grape") || lower.includes("grape ice") || lower.includes("uva")) {
      return "Bubbaloo Grape";
    }
    // Default fallback
    return "Bubbaloo Tutti Frutti";
  }

  return clean;
}

