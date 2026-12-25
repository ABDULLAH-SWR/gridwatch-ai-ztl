export type PiiType = "NAME" | "PHONE" | "NID" | "EMAIL" | "METER";
export interface PiiHit { token: string; type: PiiType }

const FAMILY = "Rahman|Hossain|Jahan|Alam|Islam|Ahmed|Khan|Akter|Begum|Chowdhury|Uddin|Karim|Haque|Sarkar|Das|Roy|Miah|Sultana|Khatun|Siddique|Mollah|Barua|Talukder|Kabir";
const RULES: [PiiType, RegExp][] = [
  ["EMAIL", /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g],
  ["METER", /\bMTR-?\d{5,}\b/gi],
  ["PHONE", /(?:\+?88[\s-]?)?\b01[3-9]\d{2}[\s-]?\d{6}\b|\+8801[3-9]\d{8}\b/g],
  ["NID", /\b(?:\d{17}|\d{13}|\d{10})\b/g],
  ["NAME", new RegExp(`(?:\\b(?:Engr|Mr|Mrs|Ms|Dr|Md)\\.?\\s+)?\\b[A-Z][a-z]+\\s+(?:[A-Z][a-z]+\\s+)?(?:${FAMILY})\\b`, "g")],
  ["NAME", /\b(?:Engr|Mr|Mrs|Ms|Dr|Md)\.\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?/g],
];

/** Replaces personal data with stable tokens. Asset IDs such as TX-MIR-02 are left alone. */
export function redact(text: string): { text: string; hits: PiiHit[] } {
  const seen = new Map<string, string>();
  const counts: Partial<Record<PiiType, number>> = {};
  const hits: PiiHit[] = [];
  let out = text;
  for (const [type, re] of RULES) {
    out = out.replace(re, (m) => {
      const key = `${type}:${m.toLowerCase().replace(/^(engr|mrs|mr|ms|dr|md)\.?\s+/, "")}`;
      let token = seen.get(key);
      if (!token) {
        counts[type] = (counts[type] ?? 0) + 1;
        token = `[${type}_${counts[type]}]`;
        seen.set(key, token);
        hits.push({ token, type });
      }
      return token;
    });
  }
  return { text: out, hits };
}
