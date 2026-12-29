// Web Speech API (ja-JP) helper with graceful fallback

let cachedJaVoice: SpeechSynthesisVoice | null = null;

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

function findJapaneseVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return cachedJaVoice;

  const preferred =
    voices.find((v) => v.lang.toLowerCase() === 'ja-jp' && /google|kyoko|otoya|nanami|haruka/i.test(v.name)) ||
    voices.find((v) => v.lang.toLowerCase() === 'ja-jp') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('ja'));

  cachedJaVoice = preferred || null;
  return cachedJaVoice;
}

if (isSpeechSupported()) {
  window.speechSynthesis.onvoiceschanged = () => {
    findJapaneseVoice();
  };
}

export function cleanTextForSpeech(text: string): string {
  return text
    .replace(/<rt>.*?<\/rt>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/（[^）]*）/g, '')
    .replace(/\((お|ご)\)/g, '$1')
    .replace(/\(㎡\)/g, '')
    .replace(/[～－●＊]/g, '')
    .replace(/／.*/g, '')
    .trim();
}

export function speakJapanese(rawText: string, rate = 0.92): boolean {
  if (!isSpeechSupported()) return false;
  const text = cleanTextForSpeech(rawText);
  if (!text) return false;

  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    utter.rate = Math.max(0.6, Math.min(1.25, rate));
    const voice = findJapaneseVoice();
    if (voice) utter.voice = voice;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}
