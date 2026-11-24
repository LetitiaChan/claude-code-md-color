import { expect, test } from 'claude-code/testing'

import { parseInline, splitBlocks } from '../hooks/parse'

const MSG = { plugin: 'md-color', component: 'AssistantMessage' } as const

const SAMPLE = [
  '**结论：能做。** 用 `plugin-authoring` 写。',
  '',
  '| a | b |',
  '|---|---|',
  '| **x** | `y` |',
  '',
  '- 第一项 **重点**',
  '- 第二项 `code`',
  '  续行',
  '',
  '```ts',
  'const a = `**not bold**`',
  '```',
  '',
  '普通段落，没有标记。',
].join('\n')

test('parseInline splits bold, code and bold code', async () => {
  expect(parseInline('a **b `c` d** `e` \\*\\*f')).toEqual([
    { text: 'a ', bold: false, code: false },
    { text: 'b ', bold: true, code: false },
    { text: 'c', bold: true, code: true },
    { text: ' d', bold: true, code: false },
    { text: ' ', bold: false, code: false },
    { text: 'e', bold: false, code: true },
    { text: ' **f', bold: false, code: false },
  ])
  expect(parseInline('unclosed **bold and `tick')).toEqual([
    { text: 'unclosed **bold and `tick', bold: false, code: false },
  ])
})

test('splitBlocks leaves tables, fences and plain prose to the engine', async () => {
  const kinds = splitBlocks(SAMPLE).map(b => b.kind)
  expect(kinds).toEqual(['para', 'md', 'list', 'md'])
  const md = splitBlocks(SAMPLE).filter(b => b.kind === 'md')
  expect(md[1]).toEqual({ kind: 'md', text: '```ts\nconst a = `**not bold**`\n```\n\n普通段落，没有标记。' })
})

test('terminal reply with marks is redrawn with colored runs', async $ => {
  const ui = await $.ui.mount({
    ...MSG,
    surface: 'terminal',
    props: { text: SAMPLE, isFirstOfReply: true },
  })
  const colored = await ui.findAll({ type: 'Text' })
  const pink = colored.filter(t => t.props.color === '#f38ba8').map(t => t.text)
  const green = colored.filter(t => t.props.color === '#a6e3a1').map(t => t.text)
  expect(pink).toEqual(['结论：能做。', '重点'])
  expect(green).toEqual(['plugin-authoring', 'code'])
  expect((await ui.findAll({ type: 'Markdown' })).length).toBe(2)
  expect(await ui.find({ type: 'Text', text: '●' })).toBeDefined()
  await ui.unmount()
})

test('reply without marks, and other surfaces, are left to the engine', async $ => {
  for (const [surface, text] of [
    ['terminal', '没有任何标记的回复'],
    ['desktop', SAMPLE],
  ] as const) {
    const ui = await $.ui.mount({ ...MSG, surface, props: { text, isFirstOfReply: true } })
    expect(await ui.find({ type: 'Text', text: '●' })).toBeUndefined()
    await ui.unmount()
  }
})
