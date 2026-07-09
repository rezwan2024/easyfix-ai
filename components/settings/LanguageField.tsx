import React from 'react';

interface Props {
  value: string;
  onChange: (val: string) => void;
}

const LANGUAGES: { code: string; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'it', label: 'Italian' },
  { code: 'nl', label: 'Dutch' },
  { code: 'ru', label: 'Russian' },
  { code: 'zh-CN', label: 'Chinese (Simplified)' },
  { code: 'zh-TW', label: 'Chinese (Traditional)' },
  { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' },
  { code: 'ar', label: 'Arabic' },
  { code: 'hi', label: 'Hindi' },
  { code: 'bn', label: 'Bengali' },
  { code: 'tr', label: 'Turkish' },
  { code: 'pl', label: 'Polish' },
  { code: 'sv', label: 'Swedish' },
  { code: 'no', label: 'Norwegian' },
  { code: 'da', label: 'Danish' },
  { code: 'fi', label: 'Finnish' },
  { code: 'el', label: 'Greek' },
  { code: 'he', label: 'Hebrew' },
  { code: 'th', label: 'Thai' },
  { code: 'vi', label: 'Vietnamese' },
  { code: 'id', label: 'Indonesian' },
  { code: 'ms', label: 'Malay' },
  { code: 'fil', label: 'Filipino' },
  { code: 'sw', label: 'Swahili' },
  { code: 'ur', label: 'Urdu' },
];

export function LanguageField({ value, onChange }: Props) {
  // Storage holds the language name (e.g. "French"); the <select> needs a matching
  // option value (its ISO code) to display the right selection.
  const selected = LANGUAGES.find((l) => l.label === value) ?? LANGUAGES[0];

  return (
    <div style={{ marginBottom: 24 }}>
      <label
        style={{
          display: 'block',
          fontSize: 13,
          fontWeight: 500,
          color: '#0b0b0b',
          marginBottom: 6,
        }}
      >
        Default translate language
      </label>
      <select
        value={selected.code}
        onChange={(e) => {
          const lang = LANGUAGES.find((l) => l.code === e.target.value);
          if (lang) onChange(lang.label);
        }}
        style={{
          width: '100%',
          fontSize: 13,
          padding: '7px 10px',
          border: '0.5px solid rgba(11,11,11,0.10)',
          borderRadius: 8,
          background: 'white',
          color: '#0b0b0b',
          outline: 'none',
          fontFamily: 'inherit',
          cursor: 'pointer',
        }}
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
      <p style={{ fontSize: 12, color: '#898781', margin: '4px 0 0' }}>
        Used for the Translate tab in the popup.
      </p>
    </div>
  );
}
