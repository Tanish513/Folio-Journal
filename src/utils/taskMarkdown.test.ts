import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMarkdownFormat,
  isSafeMarkdownUrl,
  parseMarkdownInline,
  parseTaskMarkdown,
} from './taskMarkdown';

test('isSafeMarkdownUrl permits only http, https, and mailto protocols', () => {
  assert.equal(isSafeMarkdownUrl('https://example.com/docs?q=1'), true);
  assert.equal(isSafeMarkdownUrl('http://localhost:3000'), true);
  assert.equal(isSafeMarkdownUrl('mailto:team@example.com'), true);

  assert.equal(isSafeMarkdownUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMarkdownUrl('JAVASCRIPT:void(0)'), false);
  assert.equal(isSafeMarkdownUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeMarkdownUrl('vbscript:msgbox(1)'), false);
  assert.equal(isSafeMarkdownUrl('//evil.example.com'), false);
  assert.equal(isSafeMarkdownUrl(''), false);
});

test('parseMarkdownInline parses bold, italic, strike, code, safe links, and neutralizes unsafe links', () => {
  const tokens = parseMarkdownInline(
    'Ship **v2.4** with *focus*, ~~old~~, `npm test`, [Docs](https://example.com/path_(v2)) and [Bad](javascript:alert(1)) plus snake_case_var'
  );

  assert.ok(tokens.some((t) => t.type === 'bold' && t.text === 'v2.4'));
  assert.ok(tokens.some((t) => t.type === 'italic' && t.text === 'focus'));
  assert.ok(tokens.some((t) => t.type === 'strike' && t.text === 'old'));
  assert.ok(tokens.some((t) => t.type === 'code' && t.text === 'npm test'));
  assert.ok(
    tokens.some(
      (t) =>
        t.type === 'link' &&
        t.label === 'Docs' &&
        t.href === 'https://example.com/path_(v2)'
    )
  );
  // Unsafe javascript: link must NOT become a link token; label is preserved cleanly without stray ')'
  assert.equal(
    tokens.some((t) => t.type === 'link' && t.label === 'Bad'),
    false
  );
  const plainJoined = tokens
    .filter((t) => t.type === 'text')
    .map((t) => t.text)
    .join('');
  assert.ok(plainJoined.includes('Bad plus snake_case_var'));
  assert.equal(plainJoined.includes(')'), false);
});

test('parseTaskMarkdown parses headings, lists, checklists, blockquotes, code blocks, and hrs', () => {
  const md = [
    '## Launch checklist',
    '',
    'Confirm **metrics** before noon.',
    '',
    '- First bullet',
    '- Second bullet',
    '',
    '1. Step one',
    '2. Step two',
    '',
    '- [x] Unit tests pass',
    '- [ ] Notify stakeholders',
    '',
    '> Keep rollouts reversible.',
    '',
    '```ts',
    'const ok = true;',
    '```',
    '',
    '---',
  ].join('\n');

  const blocks = parseTaskMarkdown(md);
  assert.deepEqual(
    blocks.map((b) => b.type),
    ['heading', 'paragraph', 'ul', 'ol', 'checklist', 'blockquote', 'code', 'hr']
  );

  const heading = blocks[0];
  assert.equal(heading.type, 'heading');
  if (heading.type === 'heading') {
    assert.equal(heading.level, 2);
  }

  const checklist = blocks[4];
  assert.equal(checklist.type, 'checklist');
  if (checklist.type === 'checklist') {
    assert.equal(checklist.items.length, 2);
    assert.equal(checklist.items[0].done, true);
    assert.equal(checklist.items[1].done, false);
  }

  const code = blocks[6];
  assert.equal(code.type, 'code');
  if (code.type === 'code') {
    assert.equal(code.language, 'ts');
    assert.equal(code.code, 'const ok = true;');
  }
});

test('applyMarkdownFormat wraps selected text and respects maxLength', () => {
  const bolded = applyMarkdownFormat('Review metrics today', 7, 14, 'bold');
  assert.equal(bolded.value, 'Review **metrics** today');
  assert.equal(bolded.value.slice(bolded.selectionStart, bolded.selectionEnd), 'metrics');

  const headed = applyMarkdownFormat('Intro line', 10, 10, 'heading');
  assert.equal(headed.value, 'Intro line\n### Heading');

  const capped = applyMarkdownFormat('abc', 3, 3, 'bold', 8);
  assert.equal(capped.value.length, 8);
});
