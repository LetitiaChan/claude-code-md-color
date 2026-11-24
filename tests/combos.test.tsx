import { expect, test } from 'claude-code/testing'

import { needsNative, parseInline, splitBlocks } from '../hooks/parse'

const MSG = { plugin: 'md-color', component: 'AssistantMessage' } as const
const PINK = '#f38ba8'
const GREEN = '#a6e3a1'

async function draw($: any, text: string, columns = 60) {
  const ui = await $.ui.mount({
    ...MSG,
    surface: 'terminal',
    props: { text, isFirstOfReply: true },
    viewport: { columns, rows: 40 },
  })
  const texts = await ui.findAll({ type: 'Text' })
  const md = await ui.findAll({ type: 'Markdown' })
  await ui.unmount()

  return {
    pink: texts.filter((t: any) => t.props.color === PINK).map((t: any) => t.text),
    green: texts.filter((t: any) => t.props.color === GREEN).map((t: any) => t.text),
    boldGreen: texts.filter((t: any) => t.props.color === GREEN && t.props.weight === 'bold').map((t: any) => t.text),
    md: md.map((m: any) => m.props.text as string),
    all: texts.map((t: any) => t.text),
  }
}

test('bold wrapping code keeps both colors and bold on the code', async $ => {
  const r = await draw($, '前**粉 `绿` 粉**后')
  expect(r.pink).toEqual(['粉 ', ' 粉'])
  expect(r.green).toEqual(['绿'])
  expect(r.boldGreen).toEqual(['绿'])
})

test('nested lists keep indent, markers and continuation lines', async $ => {
  const text = ['- 一 **a**', '  - 二 `b`', '    - 三 **c `d`**', '  - 二b', '    续行 `e` **f**', '1. 序 **g**', '   1. 嵌 `h`'].join('\n')
  const blocks = splitBlocks(text)
  expect(blocks.length).toBe(1)
  const list = blocks[0] as any
  expect(list.items.map((i: any) => [i.indent, i.marker])).toEqual([
    [0, '-'], [2, '-'], [4, '-'], [2, '-'], [0, '1.'], [3, '1.'],
  ])
  expect(list.items[3].lines).toEqual(['二b', '续行 `e` **f**'])
  const r = await draw($, text)
  expect(r.pink).toEqual(['a', 'c ', 'f', 'g'])
  expect(r.green).toEqual(['b', 'd', 'e', 'h'])
})

test('a paragraph or list with a link goes to the native renderer whole', async $ => {
  const r = await draw($, '有链接 [x](https://a.b) 和 **粗** `码`\n\n- 列表 [y](https://c.d) **粗**')
  expect(r.pink).toEqual([])
  expect(r.green).toEqual([])
  expect(r.all).toEqual([]) // the plugin drew nothing: the engine draws the reply
})

test('long lines are one Text per source line (the terminal wraps them)', async $ => {
  const long = '很长'.repeat(60) + ' **粗粗粗** `' + 'x/'.repeat(40) + '`'
  const r = await draw($, long, 40)
  expect(r.pink).toEqual(['粗粗粗'])
  expect(r.green).toEqual(['x/'.repeat(40)])
})

test('other inline markup sends the block back to the engine', async () => {
  for (const l of ['*斜* **粗**', '_斜_ `码`', '~~删~~ **粗**', 'https://a.b **粗**', '&amp; `码`', '<b>x</b> **粗**']) {
    expect([l, needsNative(l)]).toEqual([l, true])
  }
  for (const l of ['my_var_name **粗**', '`*not italic*` **粗**', '3 * 4 = 12 **粗**', '\\*字面\\* `码`', '`https://in.code` **粗**', '**粗** 和 **粗**']) {
    expect([l, needsNative(l)]).toEqual([l, false])
  }
  const kinds = splitBlocks('段一 **粗** *斜*\n\n段二 **粗** `码`').map(b => b.kind)
  expect(kinds).toEqual(['md', 'para'])
})
