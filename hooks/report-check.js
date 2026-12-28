// Checks a report file for the rules the `report` skill names. A file is a
// report only if it carries the marker, so ordinary source and notes files are
// never judged.

const fs = require('fs');
const path = require('path');

const MAX_HEADING_WORDS = 6;
const MAX_FIRST_SECTION_WORDS = 60;
// Whole numbers up to here are section numbers, figure numbers and tallies the
// reader can count on the page. No source file holds them.
const MAX_UNSOURCED_COUNT = 12;

// An HTML build puts its doctype first, so the marker may follow it.
const MARKER = /^(?:\s|<!doctype[^>]*>)*<!--\s*report:\s*(results|status)\s*-->/i;
const SOURCES = /^\s*sources:\s*(.+?)\s*$/s;

const MONTH = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\b';
// Dates, times, versions and issue references name a thing; they measure nothing.
const NOT_QUANTITIES = new RegExp(
  [
    '\\b\\d{4}-\\d{2}-\\d{2}\\b',
    '\\b\\d{1,2}:\\d{2}(?::\\d{2})?\\b',
    '\\bv?\\d+(?:\\.\\d+){2,}\\b',
    '#\\d+',
    `\\b(?:\\d{1,2}\\s*(?:and|to|-|–)\\s*)?\\d{1,2}\\s+${MONTH}(?:\\s+\\d{4})?`,
    `\\b${MONTH}\\s+(?:\\d{4}|\\d{1,2}(?:,?\\s+\\d{4})?)\\b`,
  ].join('|'),
  'g'
);
// Digits glued to letters are a name (a1b2c3d, p95, 1920x1200) unless the letters
// are a unit. The lookahead capture stops "31.5x" from falling back to "31".
const NUMBER = /(?<![\w.])(?=(\d[\d,]*(?:\.\d+)?))\1(%|x|×|k|M|B|h|s|ms|µs|us|ns|min|kB|KB|MB|GB|TB|px|mm|cm|m|km|g|kg|°C)?(?![\p{L}\p{N}_])/gu;

const NOT_PROSE = new Set(['script', 'style', 'svg', 'head', 'nav']);
const ASIDES = new Set(['figure', 'table', 'blockquote']);
const BLOCKS = new Set(['address', 'article', 'aside', 'blockquote', 'br', 'caption', 'dd', 'div', 'dl', 'dt', 'figcaption', 'figure', 'footer', 'h1', 'h3', 'h4', 'h5', 'h6', 'header', 'li', 'main', 'ol', 'p', 'section', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul']);

const reportKind = text => {
  const match = text.match(MARKER);
  return match ? match[1].toLowerCase() : null;
};

const attribute = (node, name) => node.attrs?.find(a => a.name === name)?.value;
const isNote = node => attribute(node, 'class')?.split(/\s+/).includes('note');

function textOf(node) {
  if (node.nodeName === '#text') return node.value;
  if (NOT_PROSE.has(node.nodeName)) return '';
  const text = (node.childNodes || []).map(textOf).join('');
  return BLOCKS.has(node.nodeName) ? `\n${text}\n` : text;
}

const wordsIn = text => text.split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word)).length;
const labelOf = heading => heading.replace(/^\s*\d+(\.\d+)*[.)]?\s+/, '').trim();

// Floating point makes 47.31 / 100 differ from 0.4731 without the rounding.
const rounded = value => Number(value.toPrecision(12));
const numbersIn = text =>
  [...text.matchAll(NUMBER)].map(([, digits, unit = '']) => ({
    shown: digits.replace(/,+$/, '') + unit,
    value: rounded(Number(digits.replace(/,/g, ''))),
    unit,
  }));

// Walks the document once. A part is everything from one h2 to the next; the
// first part is what comes before any h2. `blocks` are its paragraphs and lists,
// `text` is all of its prose with inline markup joined.
function outline(document) {
  const found = { headings: [], parts: [{ heading: null, blocks: [], text: '' }], figures: [], comments: [] };

  function visit(node, isAside) {
    const name = node.nodeName;
    if (name === '#comment') found.comments.push(node.data);
    if (NOT_PROSE.has(name) && name !== 'head') return;
    const part = found.parts.at(-1);
    if (name === '#text') {
      part.text += node.value;
      return;
    }
    // Code holds paths, ids and commands, whose digits are not claims.
    if (name === 'code' || name === 'pre') {
      part.text += ' ';
      return;
    }
    if (/^h[2-4]$/.test(name)) {
      const heading = textOf(node).replace(/\s+/g, ' ').trim();
      found.headings.push(heading);
      if (name === 'h2') {
        found.parts.push({ heading, blocks: [], text: `${labelOf(heading)}\n` });
        return;
      }
    }
    if (name === 'figure') {
      const caption = node.childNodes.find(child => child.nodeName === 'figcaption');
      found.figures.push({ hasCaption: !!caption && !!textOf(caption).trim(), section: part.heading });
    }
    let aside = isAside || ASIDES.has(name) || isNote(node);
    if (!aside && ['p', 'ul', 'ol'].includes(name)) {
      part.blocks.push(textOf(node));
      aside = true;
    }
    if (BLOCKS.has(name)) part.text += '\n';
    for (const child of node.childNodes || []) visit(child, aside);
    if (BLOCKS.has(name)) found.parts.at(-1).text += '\n';
  }

  visit(document, false);
  return found;
}

const problem = (rule, where, fix) => ({ rule, where, fix });

function headingProblems(headings) {
  return headings.flatMap(heading => {
    const label = labelOf(heading);
    // "Example: one task, one class" is a label with its list, so a comma or a
    // dash counts as a clause only with no colon before it.
    if (/^[^:]*(,|\s[—–])\s/.test(label)) {
      return [problem('heading-clause', `"${heading}"`, 'Cut the heading to a label and put the clause in a note block.')];
    }
    if (wordsIn(label) > MAX_HEADING_WORDS) {
      return [problem('heading-length', `"${heading}"`, `${wordsIn(label)} words; use a label of one to four.`)];
    }
    return [];
  });
}

function forYouProblems(sections, kind) {
  const index = sections.findIndex(s => /^for you\b/i.test(labelOf(s.heading)));
  const wanted = kind === 'status' ? 'second section' : 'last section';
  if (index === -1) {
    return [problem('for-you-missing', 'whole file', `Add a "For you" heading as the ${wanted}; write "nothing" under it if there is no decision.`)];
  }
  const expected = kind === 'status' ? 1 : sections.length - 1;
  if (index === expected) return [];
  return [problem('for-you-place', `"${sections[index].heading}"`, `Move it to be the ${wanted} of a ${kind} report.`)];
}

// A status report opens on the state, so everything up to the end of its first
// section counts. A results report opens on the question and may go on to define
// terms, so its opening and its first section's first paragraph count apart.
function firstSectionProblems([opening, first], kind) {
  const openings =
    kind === 'status'
      ? [[...opening.blocks, ...(first?.blocks ?? [])], 'the text up to the end of this section']
      : [first?.blocks.slice(0, 1) ?? [], 'its first paragraph'];
  const checks = [openings];
  if (kind === 'results') checks.push([opening.blocks, 'the text before the first section']);

  for (const [blocks, part] of checks) {
    const words = wordsIn(blocks.join('\n'));
    if (words <= MAX_FIRST_SECTION_WORDS) continue;
    const where = first ? `"${first.heading}"` : 'the opening';
    return [problem('first-section', where, `${words} words; cut ${part} to ${MAX_FIRST_SECTION_WORDS}.`)];
  }
  return [];
}

function captionProblems(figures) {
  return figures
    .filter(figure => !figure.hasCaption)
    .map(figure => problem('figure-caption', `figure under "${figure.section ?? 'the title'}"`, 'Add a one-line <figcaption>.'));
}

// Numbers are checked only against files the report names in a
// `<!-- sources: a.md, b.json -->` comment. With none named there is nothing to
// compare with.
function numberProblems({ comments, parts }, reportDir) {
  const named = comments.flatMap(c => c.match(SOURCES)?.[1].split(',') ?? []).map(s => s.trim()).filter(Boolean);
  if (!named.length) return [];

  const sourced = new Set();
  const missing = [];
  for (const name of named) {
    try {
      const source = fs.readFileSync(path.resolve(reportDir, name), 'utf8');
      for (const { value } of numbersIn(source)) sourced.add(value);
    } catch {
      missing.push(problem('source-missing', `"${name}"`, 'Name a source file that exists, relative to the report.'));
    }
  }
  // With a source unreadable, every number from it would be reported as well.
  if (missing.length) return missing;

  const reported = new Map();
  for (const { text, heading } of parts) {
    for (const { shown, value, unit } of numbersIn(text.replace(NOT_QUANTITIES, ' '))) {
      if (Number.isInteger(value) && value <= MAX_UNSOURCED_COUNT) continue;
      if (sourced.has(value) || reported.has(value)) continue;
      if (unit === '%' && sourced.has(rounded(value / 100))) continue;
      reported.set(value, problem('number-source', `${shown} under "${heading ?? 'the title'}"`, 'Copy the number from a named source, or name the file that holds it.'));
    }
  }
  return [...reported.values()];
}

// Returns null for a file without the marker.
function checkReport(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const kind = reportKind(text);
  if (!kind) return null;

  // Loaded here so that the hook costs nothing on files that are not reports.
  const { parse } = require('parse5');
  const MarkdownIt = require('markdown-it');
  const html = /\.html?$/i.test(file) ? text : new MarkdownIt({ html: true }).render(text);
  const found = outline(parse(html));
  const sections = found.parts.slice(1);
  return [
    ...headingProblems(found.headings),
    ...forYouProblems(sections, kind),
    ...firstSectionProblems(found.parts, kind),
    ...captionProblems(found.figures),
    ...numberProblems(found, path.dirname(file)),
  ];
}

const formatProblem = ({ rule, where, fix }) => `${rule}: ${where}: ${fix}`;

function main(files) {
  if (!files.length) {
    console.error('usage: node report-check.js <file.md|file.html>...');
    return 2;
  }
  let status = 0;
  for (const file of files) {
    let problems;
    try {
      problems = checkReport(file);
    } catch (error) {
      console.error(`${file}: ${error.message}`);
      return 2;
    }
    if (problems === null) {
      console.log(`${file}: skipped, no "<!-- report: results|status -->" first line`);
      continue;
    }
    if (!problems.length) console.log(`${file}: ok`);
    for (const found of problems) console.log(`${file}: ${formatProblem(found)}`);
    if (problems.length) status = 1;
  }
  return status;
}

module.exports = { checkReport, formatProblem, main };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
