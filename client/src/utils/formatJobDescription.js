const NAMED_ENTITIES = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  mdash: '—',
  ndash: '–',
  bull: '•',
  middot: '·',
  hellip: '...',
};

const KNOWN_SKILLS = [
  'Python',
  'JavaScript',
  'TypeScript',
  'React',
  'Next.js',
  'Vue.js',
  'Angular',
  'Node.js',
  'Express',
  'FastAPI',
  'Django',
  'Java',
  'Spring Boot',
  'C++',
  'C#',
  'Go',
  'Rust',
  'SQL',
  'PostgreSQL',
  'MySQL',
  'MongoDB',
  'Redis',
  'Tailwind',
  'HTML/CSS',
  'REST APIs',
  'GraphQL',
  'Docker',
  'Kubernetes',
  'AWS',
  'GCP',
  'Azure',
  'PyTorch',
  'TensorFlow',
  'LLMs / AI',
  'Git',
  'Linux',
  'Figma',
];

const SKILL_ALIASES = {
  'LLMs / AI': /\b(ai|llm|llms|genai|generative ai|frontier models|ai-assisted|ai coding)\b/i,
  'REST APIs': /\b(rest(?:ful)?\s*apis?|apis?)\b/i,
  'HTML/CSS': /\b(html|css)\b/i,
};

// Headings commonly used in LinkedIn / ATS job postings
const SECTION_HEADING_PATTERN =
  /(^|\n|\.\s+|\s{2,})(About the job|Quick Highlights|About The Internship|About (?:the )?(?:Role|Position|Team|Company|Us|[A-Z][A-Za-z0-9& .-]{1,25})|What We Offer|What You(?:'ll| Will) (?:Do|Bring|Learn|Get)|You(?:'re| Are) a Great Fit If You(?:\.\.\.|…)?|Why Join [A-Z][A-Za-z0-9& .-]{1,25}\??|(?:Key |Primary )?Responsibilities|(?:Basic |Minimum |Required |Preferred )?Qualifications|Requirements|Required Skills|Preferred Skills|Skills(?: & Experience)?|Benefits(?: & Perks)?|Compensation|Salary|Pay Range|Start Date|Duration|How to Apply|Additional Information)\s*:?/gi;

export function decodeHtmlEntities(input) {
  if (!input) return '';

  const decodePass = (text) =>
    text
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
        const code = parseInt(hex, 16);
        return code === 160 ? ' ' : String.fromCodePoint(code);
      })
      .replace(/&#(\d+);/g, (_, dec) => {
        const code = parseInt(dec, 10);
        return code === 160 ? ' ' : String.fromCodePoint(code);
      })
      .replace(/&([a-z]+);/gi, (full, name) => {
        const mapped = NAMED_ENTITIES[name.toLowerCase()];
        return mapped !== undefined ? mapped : full;
      });

  return decodePass(decodePass(input)).replace(/\u00a0/g, ' ');
}

export function cleanRawDescription(rawText) {
  if (!rawText) return '';

  let text = decodeHtmlEntities(String(rawText));

  text = text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|section|article|h[1-6]|tr)>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  return text
    .replace(/\r\n/g, '\n')
    // Fix missing space after sentence/colon punctuation in scraped posts (e.g. `that".If`, `comments):Young`)
    .replace(/(\."|\?"|!"|[.:)])([A-Z])/g, '$1 $2')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function splitSentences(text) {
  return (text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [])
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitLongParagraph(paragraph) {
  if (paragraph.length <= 260) return [paragraph];
  const sentences = splitSentences(paragraph);
  if (sentences.length <= 2) return [paragraph];

  const chunks = [];
  for (let i = 0; i < sentences.length; i += 2) {
    chunks.push(sentences.slice(i, i + 2).join(' ').trim());
  }
  return chunks;
}

function parseBlockContent(rawBody) {
  const lines = rawBody
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const paragraphs = [];
  const bullets = [];

  for (const line of lines) {
    const bulletMatch = line.match(/^(?:[•\-*]|\d+[.)])\s+(.+)$/);
    if (bulletMatch) {
      bullets.push(bulletMatch[1].trim());
    } else {
      paragraphs.push(...splitLongParagraph(line));
    }
  }

  return { paragraphs, bullets };
}

export function extractJobHighlights(cleanText, jobMeta = {}) {
  const skills = cleanText
    ? KNOWN_SKILLS.filter((skill) => {
        if (SKILL_ALIASES[skill]) {
          return SKILL_ALIASES[skill].test(cleanText);
        }
        const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(?:^|[^a-zA-Z0-9])${escaped}(?=$|[^a-zA-Z0-9])`, 'i');
        return regex.test(cleanText);
      })
    : [];

  const startMatch = cleanText?.match(
    /(?:Start\s*Date|Joining)\s*:\s*([A-Za-z0-9 ,/-]{3,45}?)(?=[.\n]|Whether|Apply|$)/i
  );
  const compMatch = cleanText?.match(
    /(?:\$|₹|INR\s?|Rs\.?\s?)\s?\d{2,3}(?:,\d{2,3})*(?:\.\d{2})?(?:\s*[-–]\s*(?:\$|₹|INR\s?|Rs\.?\s?)?\s?\d{2,3}(?:,\d{2,3})*(?:\.\d{2})?)?\s*(?:\/\s*(?:hr|hour|mo|month|yr|year)|per\s+(?:hour|month|year)|k\/month|LPA)?/i
  );
  const durationMatch = cleanText?.match(
    /\b(\d{1,2}\s*[-–]?\s*(?:week|month)s?)\b/i
  );
  const ppoMatch = cleanText
    ? /\b(full[-\s]?time\s*(?:offer|role|conversion)|convert\s+to\s+(?:a\s+)?full[-\s]?time|ppo)\b/i.test(
        cleanText
      )
    : false;
  const immediateMatch = cleanText
    ? /\bimmediate\s+join(?:er|ers|ing)?\b/i.test(cleanText)
    : false;

  const locationParts = [jobMeta.workplaceType, jobMeta.location].filter(Boolean);

  return {
    role: jobMeta.title || 'Internship',
    location: locationParts.join(' • ') || 'Location not specified',
    skills: skills.slice(0, 12),
    startDate: startMatch ? startMatch[1].trim() : immediateMatch ? 'Immediate' : null,
    compensation: compMatch ? compMatch[0].trim() : null,
    duration: durationMatch ? durationMatch[1].trim() : null,
    conversionOffer: ppoMatch,
  };
}

/**
 * Fallback structurer for informal posts (no explicit headers) so students still
 * get clean "About the Role", "What You'll Do", and "How to Apply / What's Needed" cards.
 */
function structureUnheadedText(cleanText) {
  const sentences = splitSentences(cleanText);
  if (sentences.length < 3) {
    return [{ heading: 'About the Internship', ...parseBlockContent(cleanText) }];
  }

  const about = [];
  const responsibilities = [];
  const requirements = [];

  for (const sentence of sentences) {
    if (/\b(we are hiring|our focus|is focused on|about us)\b/i.test(sentence)) {
      about.push(sentence);
    } else if (
      /\b(send|apply|include your resume|github|portfolio|looking for|if you|you already|shortlist|must|required|fundamentals|comfortable with|reach out|verify that)\b/i.test(
        sentence
      )
    ) {
      requirements.push(sentence);
    } else if (
      /\b(you(?:'ll| will)|work alongside|take a feature|build|ship|investigate|collaborate)\b/i.test(
        sentence
      )
    ) {
      responsibilities.push(sentence);
    } else {
      about.push(sentence);
    }
  }

  const sections = [];
  if (about.length > 0) {
    sections.push({
      heading: 'About the Internship',
      paragraphs: splitLongParagraph(about.join(' ')),
      bullets: [],
    });
  }
  if (responsibilities.length > 0) {
    sections.push({
      heading: "What You'll Do",
      paragraphs: [],
      bullets: responsibilities,
    });
  }
  if (requirements.length > 0) {
    sections.push({
      heading: 'What Is Needed & How to Apply',
      paragraphs: [],
      bullets: requirements,
    });
  }

  return sections;
}

/**
 * Cleans Crustdata HTML entities/walls of text into Quick Highlights + structured sections.
 */
export function formatJobDescription(rawText, jobMeta = {}) {
  const cleanText = cleanRawDescription(rawText);
  const highlights = extractJobHighlights(cleanText, jobMeta);

  if (!cleanText) {
    return { highlights, sections: [] };
  }

  const withHeadingsSplit = cleanText.replace(
    SECTION_HEADING_PATTERN,
    (_, prefix, heading) =>
      `${prefix.trim().startsWith('.') ? '.' : ''}\n\n__HEADING__:${heading.trim()}\n`
  );

  const rawChunks = withHeadingsSplit
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  const hasExplicitHeadings = rawChunks.some((chunk) => chunk.startsWith('__HEADING__:'));
  if (!hasExplicitHeadings) {
    return {
      highlights,
      sections: structureUnheadedText(cleanText),
    };
  }

  const sections = [];
  for (const chunk of rawChunks) {
    if (chunk.startsWith('__HEADING__:')) {
      const firstNewline = chunk.indexOf('\n');
      const heading =
        firstNewline === -1
          ? chunk.slice('__HEADING__:'.length).trim()
          : chunk.slice('__HEADING__:'.length, firstNewline).trim();
      const body = firstNewline === -1 ? '' : chunk.slice(firstNewline + 1).trim();
      const { paragraphs, bullets } = parseBlockContent(body);

      if (paragraphs.length > 0 || bullets.length > 0) {
        sections.push({ heading, paragraphs, bullets });
      }
    } else {
      const { paragraphs, bullets } = parseBlockContent(chunk);
      if (paragraphs.length > 0 || bullets.length > 0) {
        const last = sections[sections.length - 1];
        if (last && !last.heading) {
          last.paragraphs.push(...paragraphs);
          last.bullets.push(...bullets);
        } else {
          sections.push({ heading: 'About the Internship', paragraphs, bullets });
        }
      }
    }
  }

  return { highlights, sections };
}
