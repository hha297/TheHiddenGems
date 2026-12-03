export type DocBlock =
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'callout'; tone?: 'info' | 'warn' | 'note'; title?: string; text: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'h3'; text: string };

export type DocSection = {
  id: string;
  /** Full heading shown in the article. */
  title: string;
  /** Optional shorter label for the table of contents. */
  tocTitle?: string;
  blocks: DocBlock[];
};

export type PublicDocContent = {
  slug: string;
  title: string;
  description: string;
  eyebrow: string;
  intro: string;
  updated?: string;
  version?: string;
  unresolvedNote?: string;
  sections: DocSection[];
  related?: Array<{ href: string; label: string }>;
};

export type FaqItem = {
  id: string;
  question: string;
  answer: string[];
};

export type FaqCategory = {
  id: string;
  title: string;
  items: FaqItem[];
};

export type FaqContent = {
  slug: 'help';
  title: string;
  description: string;
  eyebrow: string;
  intro: string;
  updated?: string;
  version?: string;
  searchPlaceholder: string;
  emptySearch: string;
  categories: FaqCategory[];
  related?: Array<{ href: string; label: string }>;
};
